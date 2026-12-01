"use client";

import { SiteImageField } from "@/components/portal/desk/SiteImageField";
import type { OfficeTabScreenProps } from "@/components/portal/desk/office/types";

export function ImagesTab({ office, readOnly, onReload }: OfficeTabScreenProps) {
  return (
    <SiteImageField
      label="Ofis görseli"
      uploadUrl={`/api/v1/portal/offices/${office.id}/logo`}
      fieldName="logo"
      previewUrl={office.has_logo ? `/api/v1/catalogue/media/offices/${office.id}` : null}
      hasImage={Boolean(office.has_logo)}
      readOnly={readOnly}
      onChanged={onReload}
    />
  );
}
