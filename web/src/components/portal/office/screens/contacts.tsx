"use client";

import { canDeleteRecords, roleOf } from "@/components/portal/office/access";
import { officeCall, one } from "@/components/portal/office/api";
import { ContactCreateForm } from "@/components/portal/office/screens/customers/ContactCreateForm";
import { ContactLinks } from "@/components/portal/office/screens/customers/ContactLinks";
import { CustomerFacts } from "@/components/portal/office/screens/customers/CustomerFacts";
import { CustomerList } from "@/components/portal/office/screens/customers/CustomerList";
import { ConfirmButton, RecordView, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { FOREIGN_NATIONAL_HELP, contactSavedMessage } from "@/lib/foreign-national";

export function ContactList() {
  return <CustomerList />;
}

export function ContactForm() {
  return (
    <section className="glass-card">
      <h2>Yeni kişi</h2>
      <ContactCreateForm onSaved={(row) => { if (row.id) window.location.href = `/portal/office/contacts/${row.id}`; }} />
    </section>
  );
}

export function ContactDetail({ id }: { id: string }) {
  const { officeId, office, notice } = useOffice();
  const item = useData(`contacts/${id}`);
  const role = roleOf(office);
  const contact = one(item.data);
  const foreign = contact?.is_foreign_national === true || contact?.is_foreign_national === 1 || contact?.is_foreign_national === "1";
  return (
    <section className="glass-card">
      <h2>Kişi</h2>
      <RecordView value={item.data} omitKeys={["is_foreign_national"]} />
      <CustomerFacts record={one(item.data)} />
      {contact ? <ContactLinks id={id} /> : null}
      {contact ? (
        <form className="glass-form" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          officeCall(`contacts/${id}`, officeId, {
            method: "PUT",
            body: { is_foreign_national: form.get("is_foreign_national") === "1" },
          }).then((payload) => {
            const effect = (one(payload) as { publish_effect?: { reevaluated?: number; taken_down?: number } } | null)?.publish_effect;
            notice(contactSavedMessage(effect));
            item.reload();
          }).catch((error: Error) => notice(`Hata: ${error.message}`));
        }}>
          <ForeignNational key={foreign ? "1" : "0"} defaultChecked={foreign} />
          <button className="glass-btn" type="submit">Kaydet</button>
        </form>
      ) : null}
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

function ForeignNational({ defaultChecked = false }: { defaultChecked?: boolean }) {
  return (
    <>
      <label>
        <input name="is_foreign_national" type="checkbox" value="1" defaultChecked={defaultChecked} />
        Yabancı uyruklu
      </label>
      <p className="glass-muted">{FOREIGN_NATIONAL_HELP}</p>
    </>
  );
}
