<?php

declare(strict_types=1);

namespace App\Planner;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Keeps each workspace in its own JSON file. Every access holds a file lock,
 * so two quick requests from the same visitor cannot overwrite each other.
 */
final class WorkspaceStore
{
    public function __construct(
        #[Autowire('%kernel.project_dir%/var/workspaces/%kernel.environment%')]
        private readonly string $directory,
    ) {
    }

    /**
     * Opens the workspace (creating the demo one on first use), lets $work use it, then saves changes.
     *
     * @template T
     *
     * @param callable(Workspace): T $work
     *
     * @return T
     */
    public function with(string $id, \DateTimeImmutable $today, callable $work): mixed
    {
        if (!preg_match('/^[a-f0-9]{32}$/D', $id)) {
            throw new \InvalidArgumentException('Malformed workspace id.');
        }
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0o775, true) && !is_dir($this->directory)) {
            throw new \RuntimeException('The workspace directory cannot be created.');
        }

        $file = fopen($this->directory.'/'.$id.'.json', 'c+');
        if (false === $file || !flock($file, \LOCK_EX)) {
            throw new \RuntimeException('The workspace cannot be opened.');
        }

        try {
            $before = stream_get_contents($file) ?: '';
            $workspace = '' === $before
                ? new Workspace(DemoWorkspace::tasks($today))
                : Workspace::fromArray(json_decode($before, true, 32, \JSON_THROW_ON_ERROR));

            $result = $work($workspace);

            $after = json_encode($workspace->toArray(), \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE);
            if ($after !== $before) {
                rewind($file);
                ftruncate($file, 0);
                fwrite($file, $after);
                fflush($file);
            }

            return $result;
        } finally {
            flock($file, \LOCK_UN);
            fclose($file);
        }
    }
}
