"use client";

import { canDeleteRecords, roleOf } from "@/components/portal/office/access";
import { officeCall, one } from "@/components/portal/office/api";
import { CustomerFacts } from "@/components/portal/office/screens/customers/CustomerFacts";
import { CustomerFormFields } from "@/components/portal/office/screens/customers/CustomerFields";
import { CustomerList } from "@/components/portal/office/screens/customers/CustomerList";
import { ConfirmButton, RecordView, useOffice } from "@/components/portal/office/ui";
import { Form, useData } from "@/components/portal/office/work-shared";
import { contactBody } from "@/lib/customers";

export function ContactList() {
  return <CustomerList />;
}

export function ContactForm() {
  const { officeId, notice } = useOffice();
  return (
    <Form
      title="Yeni kişi"
      onSubmit={async (form) => {
        const payload = await officeCall("contacts", officeId, { method: "POST", body: contactBody(form) });
        notice("Kişi kaydedildi.");
        const id = one(payload)?.id;
        if (id) window.location.href = `/portal/office/contacts/${id}`;
      }}
    >
      <input name="first_name" placeholder="Ad" required />
      <input name="last_name" placeholder="Soyad" required />
      <input name="phone" placeholder="Telefon" required />
      <input name="email" type="email" placeholder="E-posta" />
      <CustomerFormFields />
    </Form>
  );
}

export function ContactDetail({ id }: { id: string }) {
  const { officeId, office, notice } = useOffice();
  const item = useData(`contacts/${id}`);
  const role = roleOf(office);
  return (
    <section className="glass-card">
      <h2>Kişi</h2>
      <RecordView value={item.data} />
      <CustomerFacts record={one(item.data)} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => officeCall(`contacts/${id}/generate-intake-link`, officeId, { method: "POST", body: {} }).then((payload) => notice(String(one(payload)?.public_url ?? "Toplama bağlantısı hazır."))).catch((error: Error) => notice(`Hata: ${error.message}`))}>
          İlan toplama bağlantısı
        </button>
        {canDeleteRecords(role) ? (
          <ConfirmButton label="Sil" message="Kişi kalıcı olarak silinir." onConfirm={() => officeCall(`contacts/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/contacts"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} />
        ) : null}
      </div>
    </section>
  );
}
