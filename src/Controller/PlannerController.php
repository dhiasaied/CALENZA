<?php

declare(strict_types=1);

namespace App\Controller;

use App\Planner\Task;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/** One page, four stops: each URL opens the studio at a different object. */
final class PlannerController extends AbstractController
{
    #[Route('/', name: 'planner', defaults: ['view' => 'calendar'], methods: ['GET'])]
    #[Route('/{view}', name: 'planner_view', requirements: ['view' => 'week|pinboard|focus'], methods: ['GET'])]
    public function __invoke(string $view): Response
    {
        return $this->render('planner/index.html.twig', [
            'view' => $view,
            'colors' => Task::COLORS,
            'projects' => Task::PROJECTS,
        ]);
    }
}
