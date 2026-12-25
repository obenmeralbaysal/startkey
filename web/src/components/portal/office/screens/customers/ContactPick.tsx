"use client";

import { ContactCreateForm } from "@/components/portal/office/screens/customers/ContactCreateForm";
import { Sheet } from "@/components/portal/shell";
import type { ContactOption } from "@/lib/manual-listing";
import type { PersonSheet, VoicePerson } from "@/lib/voice-contact";

import styles from "./customers.module.css";

/** The "which contact?" question and the full new contact form, both over the page. */
export function ContactPick({ person, sheet, onSheet, onPick }: {
  person: VoicePerson;
  sheet: PersonSheet;
  onSheet: (next: PersonSheet) => void;
  onPick: (row: ContactOption) => void;
}) {
  const close = () => onSheet(null);
  const pick = (row: ContactOption) => {
    onPick(row);
    close();
  };
  return (
    <>
      <Sheet open={sheet === "choose"} title="Kişiyi seçin" onClose={close}>
        <p>{person.question}</p>
        <ul className={styles.candidates} data-list="contact-candidates">
          {person.candidates.map((row) => (
            <li key={row.id}><button type="button" onClick={() => pick(row)}>{row.label}</button></li>
          ))}
        </ul>
        <div className="glass-actions">
          <button className="glass-btn-lite" type="button" onClick={close}>Şimdi seçme</button>
          <button className="glass-btn" type="button" onClick={() => onSheet("new")}>Yeni kişi oluştur</button>
        </div>
      </Sheet>
      <Sheet open={sheet === "new"} title="Yeni kişi oluştur" onClose={close} className={styles.sheet}>
        <ContactCreateForm seed={person.seed} onSaved={pick} onExisting={pick} onCancel={close} />
      </Sheet>
    </>
  );
}
