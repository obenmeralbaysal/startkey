"use client";

import { Calendar } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { officeCall, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { turkishDateTime, type Row } from "@/lib/contacts-screen";

import styles from "./contacts.module.css";

export const APPOINTMENT_TYPE_LABELS: Record<string, string> = {
  appointment: "Alıcı sunumu",
  lease_renewal: "Kira yenileme",
  owner_visit: "Mülk sahibi ziyareti",
  owner_authorization: "Yetki görüşmesi",
  owner_shoot: "Çekim",
};

export function appointmentTypeLabel(type: unknown): string {
  return typeof type === "string" && APPOINTMENT_TYPE_LABELS[type] ? APPOINTMENT_TYPE_LABELS[type] : APPOINTMENT_TYPE_LABELS.appointment;
}

/** GG.AA.YYYY SS:DD */
export function appointmentWhen(value: unknown): string {
  return turkishDateTime(value);
}

export function OwnerAppointments({ contactId, refreshKey = 0, onCreate }: { contactId: number; refreshKey?: number; onCreate: () => void }) {
  const { officeId } = useOffice();
  const [items, setItems] = useState<Row[] | null>(null);
  const load = useCallback(async () => {
    try {
      const payload = await officeCall("appointments?contact_id=" + contactId, officeId);
      setItems(rows(payload));
    } catch {
      setItems([]);
    }
  }, [contactId, officeId]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  return (
    <div className={styles.appts} onClick={(event) => event.stopPropagation()}>
      <div className={styles.apptsHead}>
        <p className={styles.apptsTitle}>Randevular</p>
        <button type="button" className={styles.action + " " + styles.actionAppt} onClick={onCreate}>
          <Calendar size={14} aria-hidden="true" />
          <span>Randevu</span>
        </button>
      </div>
      {items === null ? <p className={styles.muted}>Yükleniyor…</p> : items.length === 0 ? (
        <p className={styles.muted}>Bu kişi için randevu yok.</p>
      ) : (
        <ul className={styles.apptList}>
          {items.map((apt) => (
            <li key={String(apt.id)} className={styles.apptItem}>
              <div className={styles.apptRow}>
                <strong>{String(apt.title ?? "")}</strong>
                <span className={styles.muted}>{appointmentWhen(apt.starts_at)}</span>
              </div>
              <div className={styles.apptType}>
                {appointmentTypeLabel(apt.type)}
                {apt.status === "completed" ? " · Tamamlandı" : apt.status === "cancelled" ? " · İptal" : ""}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
