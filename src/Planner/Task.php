<?php

declare(strict_types=1);

namespace App\Planner;

/** One task: it appears on the calendar, in the week planner, on the pinboard and in the focus timer. */
final readonly class Task
{
    public const COLORS = ['yellow', 'pink', 'green', 'blue'];
    public const PROJECTS = ['Studio', 'Harbor', 'Orchard', 'Personal'];

    private const DEFAULTS = [
        'title' => '',
        'details' => '',
        'date' => '',
        'time' => '09:00',
        'color' => 'yellow',
        'project' => 'Personal',
        'done' => false,
        'pinned' => false,
        'position' => 0,
    ];

    private function __construct(
        public string $id,
        public string $title,
        public string $details,
        public string $date,
        public string $time,
        public string $color,
        public string $project,
        public bool $done,
        public bool $pinned,
        public int $position,
    ) {
    }

    /** @param array<string, mixed> $input */
    public static function create(array $input): self
    {
        return self::build(bin2hex(random_bytes(6)), $input + self::DEFAULTS);
    }

    /**
     * Rebuilds a task from storage.
     *
     * @param array<string, mixed> $row
     */
    public static function fromArray(array $row): self
    {
        return self::build((string) $row['id'], $row + self::DEFAULTS);
    }

    /** @param array<string, mixed> $changes */
    public function with(array $changes): self
    {
        return self::build($this->id, array_intersect_key($changes, self::DEFAULTS) + $this->toArray());
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return get_object_vars($this);
    }

    /** @param array<string, mixed> $data */
    private static function build(string $id, array $data): self
    {
        $errors = [];

        $title = \is_string($data['title']) ? trim($data['title']) : '';
        if ('' === $title || mb_strlen($title) > 80) {
            $errors['title'] = 'Write a title of 1 to 80 characters.';
        }
        $details = \is_string($data['details']) ? trim($data['details']) : null;
        if (null === $details || mb_strlen($details) > 400) {
            $errors['details'] = 'Details can hold up to 400 characters.';
        }
        if (!\is_string($data['date']) || !self::isDate($data['date'])) {
            $errors['date'] = 'Use a real date written as YYYY-MM-DD.';
        }
        if (!\is_string($data['time']) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $data['time'])) {
            $errors['time'] = 'Use a time written as HH:MM.';
        }
        if (!\in_array($data['color'], self::COLORS, true)) {
            $errors['color'] = 'Pick one of the note colours.';
        }
        if (!\in_array($data['project'], self::PROJECTS, true)) {
            $errors['project'] = 'Pick one of the projects.';
        }
        foreach (['done', 'pinned'] as $flag) {
            if (!\is_bool($data[$flag])) {
                $errors[$flag] = \sprintf('"%s" must be true or false.', $flag);
            }
        }
        if (!\is_int($data['position'])) {
            $errors['position'] = 'Position must be a whole number.';
        }

        if ($errors) {
            throw new InvalidInput($errors);
        }

        return new self(
            $id, $title, $details, $data['date'], $data['time'], $data['color'],
            $data['project'], $data['done'], $data['pinned'], $data['position'],
        );
    }

    public static function isDate(string $value): bool
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return false !== $date && $date->format('Y-m-d') === $value;
    }
}
