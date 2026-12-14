<?php

namespace App\Support;

/**
 * The about-page photo caption stores a white overlay that is hidden
 * (`after:hidden`), so the label and heading sit on the photograph.
 * Reading the page rewrites that block into the caption class. The
 * visible layer is 75% white in CSS, including installs that already
 * stored the class. Fresh installs carry the same class in the seed.
 */
class AboutCaption
{
    public const MARKER = "after:[background-color:rgba(255,_255,_255,_0.86)] after:[z-index:-1] after:hidden";

    public static function present(string $html): string
    {
        if (! str_contains($html, self::MARKER)) {
            return $html;
        }

        return str_replace(
            self::MARKER,
            'sk-about-caption after:[background-color:rgba(255,_255,_255,_0.75)] after:[z-index:-1]',
            $html,
        );
    }
}
