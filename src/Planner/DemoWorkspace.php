<?php

declare(strict_types=1);

namespace App\Planner;

/** The tasks a first-time visitor finds, laid out around their own "today". */
final class DemoWorkspace
{
    /** [day offset, time, title, details, colour, project, done, pinned] */
    private const ROWS = [
        [-33, '10:00', 'Harbor walk', 'Photograph the boats before the light goes.', 'blue', 'Harbor', true, true],
        [-26, '14:00', 'Order paper', '', 'green', 'Studio', true, true],
        [-19, '09:30', 'Studio day', 'Phones off until lunch.', 'yellow', 'Studio', true, true],
        [-12, '11:00', 'Send brief', '', 'pink', 'Orchard', true, true],
        [-6, '15:00', 'Test prints', '', 'yellow', 'Studio', true, false],
        [-4, '10:30', 'Pick the palette', '', 'green', 'Orchard', true, false],
        [-2, '10:30', 'Prepare mockups', '', 'green', 'Orchard', true, false],
        [-1, '10:00', 'Book the studio', '', 'pink', 'Harbor', true, false],
        [-1, '13:30', 'Logo review', 'Three routes, one decision.', 'green', 'Orchard', true, true],
        [0, '08:30', 'Morning sketches', '', 'yellow', 'Studio', true, false],
        [0, '10:00', 'Team check-in', '', 'green', 'Studio', true, false],
        [0, '11:30', 'Packaging review', 'Bring the kraft samples.', 'pink', 'Orchard', false, false],
        [0, '14:00', 'Plan the shoot', '', 'green', 'Harbor', false, false],
        [0, '17:00', 'Send final proofs', '', 'yellow', 'Orchard', false, false],
        [1, '10:00', 'Brunch with Lina', '', 'yellow', 'Personal', false, false],
        [2, '09:00', 'Photo shoot', 'Pack the 35 mm lens and spare film.', 'yellow', 'Harbor', false, true],
        [2, '16:30', 'Confirm the cast', '', 'green', 'Harbor', false, false],
        [4, '10:30', 'Export assets', '', 'blue', 'Orchard', false, false],
        [6, '09:00', 'Day off!', 'Take the quiet trail above town.', 'blue', 'Personal', false, true],
        [9, '11:00', 'Print approval', '', 'pink', 'Orchard', false, false],
        [13, '15:00', 'Invoice Harbor', '', 'green', 'Harbor', false, false],
        [20, '10:00', 'New season plan', 'Twelve months on one sheet.', 'pink', 'Studio', false, true],
        [27, '18:00', 'Dinner at the port', '', 'blue', 'Personal', false, false],
    ];

    /** @return list<Task> */
    public static function tasks(\DateTimeImmutable $today): array
    {
        $tasks = [];
        foreach (self::ROWS as $i => [$offset, $time, $title, $details, $color, $project, $done, $pinned]) {
            $date = $today->modify(\sprintf('%+d days', $offset))->format('Y-m-d');
            $position = $i;
            $tasks[] = Task::create(compact('title', 'details', 'date', 'time', 'color', 'project', 'done', 'pinned', 'position'));
        }

        return $tasks;
    }
}
