<?php

namespace App\Services;

use RuntimeException;

class ReonixException extends RuntimeException
{
    /**
     * @param  array<string, mixed>  $errors
     */
    public function __construct(
        public readonly string $error,
        public readonly int $status = 422,
        public readonly array $errors = [],
    ) {
        parent::__construct($error);
    }
}
