"use client";

import { DuesOfficePanel } from "@/components/portal/dues/DuesOfficePanel";
import type { OfficeTabScreenProps } from "@/components/portal/desk/office/types";
import { useToast } from "@/components/portal/shell";

export function DuesTab({ office, readOnly }: OfficeTabScreenProps) {
  const toast = useToast();
  return (
    <div className="glass-section" data-screen="office-aidat">
      <DuesOfficePanel
        officeId={office.id}
        canWrite={!readOnly}
        onNotice={(message) => toast(message, message.startsWith("Hata:") ? "error" : "info")}
        currency={office.currency}
      />
    </div>
  );
}
