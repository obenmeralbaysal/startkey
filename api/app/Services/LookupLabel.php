<?php

namespace App\Services;


class LookupLabel
{
    public function __construct(private readonly ReonixSiteRecords $records) {}

    /**
     * Option label from the Reonix dropdown options (#3040). The seeded local
     * rows are read only while Reonix has no options for that group.
     */
    public function find(string $group, int $externalId, string $locale): ?string
    {
        $remote = $this->records->lookupLabel($group, (string) $externalId, $locale);
        return is_string($remote) && $remote !== '' ? $remote : null;
}
}
