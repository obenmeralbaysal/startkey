<?php

namespace App\Services;

use App\Models\LookupItem;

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
        if ($remote !== null) {
            return $remote !== '' ? $remote : null;
        }

        $item = LookupItem::query()
            ->where('group', $group)
            ->where('external_id', (string) $externalId)
            ->with(['translations' => fn ($query) => $query->where('locale', $locale)])
            ->first();

        $label = $item?->translations->first()?->label;

        return is_string($label) && $label !== '' ? $label : null;
    }
}
