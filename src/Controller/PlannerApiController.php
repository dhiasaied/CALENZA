<?php

declare(strict_types=1);

namespace App\Controller;

use App\Planner\InvalidInput;
use App\Planner\Task;
use App\Planner\Workspace;
use App\Planner\WorkspaceStore;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * JSON API behind the 3D planner. A visitor is recognised by a random, HTTP-only cookie.
 * Writes must be sent as JSON, which cross-site forms cannot do; the cookie is SameSite=Lax too.
 */
#[Route('/api', name: 'api_', format: 'json')]
final class PlannerApiController
{
    private const COOKIE = 'calenza_ws';

    public function __construct(private readonly WorkspaceStore $store)
    {
    }

    #[Route('/workspace', name: 'workspace', methods: ['GET'])]
    public function workspace(Request $request): JsonResponse
    {
        return $this->handle($request, static fn (Workspace $w) => new JsonResponse($w->toArray()));
    }

    #[Route('/tasks', name: 'task_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        return $this->handle($request, static fn (Workspace $w, array $body) => new JsonResponse($w->add($body)->toArray(), 201));
    }

    #[Route('/tasks/{id}', name: 'task_update', requirements: ['id' => '[a-f0-9]{12}'], methods: ['PATCH'])]
    public function update(Request $request, string $id): JsonResponse
    {
        return $this->handle($request, static function (Workspace $w, array $body) use ($id) {
            $task = $w->change($id, $body);

            return $task ? new JsonResponse($task->toArray()) : self::notFound();
        });
    }

    #[Route('/tasks/{id}', name: 'task_delete', requirements: ['id' => '[a-f0-9]{12}'], methods: ['DELETE'])]
    public function delete(Request $request, string $id): JsonResponse
    {
        return $this->handle($request, static fn (Workspace $w) => $w->remove($id) ? new JsonResponse(null, 204) : self::notFound());
    }

    #[Route('/board', name: 'board_order', methods: ['PUT'])]
    public function board(Request $request): JsonResponse
    {
        return $this->handle($request, static function (Workspace $w, array $body) {
            $w->reorder(array_values((array) ($body['ids'] ?? [])));

            return new JsonResponse(null, 204);
        });
    }

    #[Route('/sessions', name: 'session_log', methods: ['POST'])]
    public function session(Request $request): JsonResponse
    {
        return $this->handle($request, static fn (Workspace $w, array $body) => new JsonResponse(
            $w->logSession($body['minutes'] ?? null, $body['taskId'] ?? null, new \DateTimeImmutable('now', new \DateTimeZone('UTC'))),
            201,
        ));
    }

    /** @param callable(Workspace, array<string, mixed>): JsonResponse $action */
    private function handle(Request $request, callable $action): JsonResponse
    {
        $body = [];
        if (!\in_array($request->getMethod(), ['GET', 'DELETE'], true)) {
            if ('json' !== $request->getContentTypeFormat()) {
                return new JsonResponse(['errors' => ['body' => 'Send the request as JSON.']], 415);
            }
            $body = json_decode($request->getContent(), true);
            if (!\is_array($body)) {
                return new JsonResponse(['errors' => ['body' => 'The JSON could not be read.']], 400);
            }
        }

        $id = $request->cookies->getString(self::COOKIE);
        if (!preg_match('/^[a-f0-9]{32}$/D', $id)) {
            $id = bin2hex(random_bytes(16));
        }
        // The browser sends its own calendar day: the server may sit in another time zone.
        $today = $request->query->getString('today');
        $today = new \DateTimeImmutable(Task::isDate($today) ? $today : 'today');

        try {
            $response = $this->store->with($id, $today, static fn (Workspace $w) => $action($w, $body));
        } catch (InvalidInput $e) {
            $response = new JsonResponse(['errors' => $e->errors], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $response->headers->set('Cache-Control', 'no-store');
        $response->headers->setCookie(Cookie::create(self::COOKIE, $id, new \DateTimeImmutable('+1 year'))
            ->withHttpOnly(true)->withSameSite(Cookie::SAMESITE_LAX)->withSecure($request->isSecure()));

        return $response;
    }

    private static function notFound(): JsonResponse
    {
        return new JsonResponse(['errors' => ['task' => 'This task no longer exists.']], 404);
    }
}
