<?php

declare(strict_types=1);

namespace App\Planner;

/** Thrown when a client sends data the planner cannot accept. */
final class InvalidInput extends \DomainException
{
    /** @param array<string, string> $errors field name => message */
    public function __construct(public readonly array $errors)
    {
        parent::__construct(implode(' ', $errors));
    }
}
