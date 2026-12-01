"use client";

import { officeCall, rows } from "@/components/portal/office/api";
import { PageFrame, RecordTable, useOffice } from "@/components/portal/office/ui";
import { Form, useData } from "@/components/portal/office/work-shared";
import { PORTAL_UX_COPY } from "@/content/portal-ux";

export function Calendar() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const list = useData("appointments");
  return (
    <PageFrame title={copy.calendar}>
      <RecordTable rows={rows(list.data)} loading={list.data === undefined} empty={copy.noAppointments} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />
      <Form
        title="Randevu"
        onSubmit={async (form) => {
          await officeCall("appointments", officeId, { method: "POST", body: { title: form.get("title"), starts_at: form.get("starts_at") } });
          notice("Randevu kaydedildi.");
          list.reload();
        }}
      >
        <input name="title" placeholder="Başlık" required />
        <input name="starts_at" type="datetime-local" required />
      </Form>
    </PageFrame>
  );
}
