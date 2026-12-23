<?php

declare(strict_types=1);

namespace App\Planner;

/** Everything one visitor owns. Pure state: WorkspaceStore takes care of loading and saving it. */
final class Workspace
{
    private const MAX_TASKS = 500;
    private const MAX_SESSIONS = 40;

    /** @var array<string, Task> */
    private array $tasks = [];

    /**
     * @param iterable<Task>                                             $tasks
     * @param list<array{minutes: int, task: string, finishedAt: string}> $sessions newest first
     */
    public function __construct(iterable $tasks = [], private array $sessions = [])
    {
        foreach ($tasks as $task) {
            $this->tasks[$task->id] = $task;
        }
    }

    /** @param array<string, mixed> $data */
    public static function fromArray(array $data): self
    {
        return new self(array_map(Task::fromArray(...), $data['tasks'] ?? []), $data['sessions'] ?? []);
    }

    /** @return array{tasks: list<array<string, mixed>>, sessions: list<array<string, mixed>>} */
    public function toArray(): array
    {
        return [
            'tasks' => array_map(static fn (Task $t) => $t->toArray(), array_values($this->tasks)),
            'sessions' => $this->sessions,
        ];
    }

    /** @param array<string, mixed> $input */
    public function add(array $input): Task
    {
        if (\count($this->tasks) >= self::MAX_TASKS) {
            throw new InvalidInput(['tasks' => 'This planner is full. Delete a few tasks first.']);
        }
        // New notes go to the front of the pinboard.
        $first = $this->tasks ? min(array_map(static fn (Task $t) => $t->position, $this->tasks)) : 0;
        $input['position'] = $first - 1;

        $task = Task::create($input);

        return $this->tasks[$task->id] = $task;
    }

    /** @param array<string, mixed> $changes */
    public function change(string $id, array $changes): ?Task
    {
        if (!isset($this->tasks[$id])) {
            return null;
        }

        return $this->tasks[$id] = $this->tasks[$id]->with($changes);
    }

    public function remove(string $id): bool
    {
        $known = isset($this->tasks[$id]);
        unset($this->tasks[$id]);

        return $known;
    }

    /**
     * Applies a new pinboard order. The listed notes share out the positions they already
     * had, so notes that were filtered out of view keep their place.
     *
     * @param list<mixed> $ids
     */
    public function reorder(array $ids): void
    {
        $known = array_values(array_unique(array_filter($ids, fn (mixed $id) => \is_string($id) && isset($this->tasks[$id]))));
        $positions = array_map(fn (string $id) => $this->tasks[$id]->position, $known);
        sort($positions);
        foreach ($known as $i => $id) {
            $this->tasks[$id] = $this->tasks[$id]->with(['position' => $positions[$i]]);
        }
    }

    /** @return array{minutes: int, task: string, finishedAt: string} */
    public function logSession(mixed $minutes, mixed $taskId, \DateTimeImmutable $now): array
    {
        if (!\is_int($minutes) || $minutes < 1 || $minutes > 60) {
            throw new InvalidInput(['minutes' => 'A focus session lasts 1 to 60 minutes.']);
        }
        $task = \is_string($taskId) ? ($this->tasks[$taskId]->title ?? '') : '';
        $session = ['minutes' => $minutes, 'task' => $task ?: 'Open session', 'finishedAt' => $now->format(\DATE_ATOM)];
        $this->sessions = \array_slice([$session, ...$this->sessions], 0, self::MAX_SESSIONS);

        return $session;
    }
}
