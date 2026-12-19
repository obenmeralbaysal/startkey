"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar } from "@/components/portal/common";
import { useDeskOffices } from "@/components/portal/desk/hq-pages";
import { deskAdvisorField, useDeskAdvisors } from "@/components/portal/desk/education/advisors";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, Notice, Pager } from "@/components/portal/desk/education/ui";
import { AdvisorSelect } from "@/components/portal/office/advisors";
import styles from "@/components/portal/desk/education/education.module.css";
import { listQuery, localeText, participantExportPath, participantStatusLabel, sourceLabel } from "@/lib/education";

const FILTERS = { status: "", q: "" };

export function Participants({
  training,
  canWrite,
  notice,
  onBack,
}: {
  training: EducationRow;
  canWrite: boolean;
  notice: (message: string) => void;
  onBack: () => void;
}) {
  const id = Number(training.id);
  return (
    <section className={`glass-card ${styles.screen}`}>
      <div className={styles.actions}>
        <button className="glass-btn-lite" type="button" onClick={onBack}>Listeye dön</button>
        <h2>Katılımcılar · {localeText(training.title)}</h2>
      </div>
      <FilterBar filterKey={`egitim-katilimci-${id}`} defaults={FILTERS}>
        {({ values, setValues }) => <ParticipantList id={id} filters={values} setValues={setValues} canWrite={canWrite} notice={notice} />}
      </FilterBar>
    </section>
  );
}

function ParticipantList({
  id,
  filters,
  setValues,
  canWrite,
  notice,
}: {
  id: number;
  filters: typeof FILTERS;
  setValues: (next: typeof FILTERS) => void;
  canWrite: boolean;
  notice: (message: string) => void;
}) {
  const [page, setPage] = useState(1);
  const list = useEducationList(`trainings/${id}/participants?${listQuery(filters, page)}`);
  const { offices } = useDeskOffices();
  const [officeId, setOfficeId] = useState("");
  const [userId, setUserId] = useState("");
  const advisors = useDeskAdvisors(Number(officeId) || 0);
  const advisorField = deskAdvisorField(officeId, advisors);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const first = String(data.get("first_name") ?? "").trim();
    const last = String(data.get("last_name") ?? "").trim();
    if (!first || !last) {
      tell("Ad ve soyad gerekli.", true);
      return;
    }
    setBusy(true);
    try {
      await educationCall(`trainings/${id}/participants`, {
        method: "POST",
        body: {
          first_name: first,
          last_name: last,
          email: String(data.get("email") ?? "").trim(),
          phone: String(data.get("phone") ?? "").trim(),
          office_id: officeId.trim(),
          user_id: userId.trim(),
          notes: String(data.get("notes") ?? "").trim(),
          source: "hq",
        },
      });
      setOfficeId("");
      setUserId("");
      form.reset();
      tell("Katılımcı eklendi.");
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(row: EducationRow, status: string) {
    try {
      await educationCall(`trainings/${id}/participants/${row.id}`, { method: "PUT", body: { status } });
      tell("Katılımcı güncellendi.");
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    }
  }

  return (
    <>
      <div className={styles.fields}>
        <label className={styles.stack}>Durum
          <select value={filters.status} onChange={(event) => { setValues({ ...filters, status: event.target.value }); setPage(1); }}>
            <option value="">Tümü</option>
            <option value="applied">Başvurdu</option>
            <option value="approved">Onaylandı</option>
            <option value="attended">Katıldı</option>
            <option value="rejected">Reddedildi</option>
            <option value="cancelled">İptal</option>
          </select>
        </label>
        <label className={styles.stack}>Ara
          <input value={filters.q} onChange={(event) => { setValues({ ...filters, q: event.target.value }); setPage(1); }} />
        </label>
      </div>
      <ExportButton href={participantExportPath(id, filters)} report="katilimcilar" />
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Web başvuruları bu listeye henüz otomatik düşmeyebilir" /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Soyad</th>
                <th>E-posta</th>
                <th>Telefon</th>
                <th>Durum</th>
                <th>Kaynak</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((row) => (
                <tr key={String(row.id)}>
                  <td data-label="Ad">{text(row.first_name)}</td>
                  <td data-label="Soyad">{text(row.last_name)}</td>
                  <td data-label="E-posta">{text(row.email) || "—"}</td>
                  <td data-label="Telefon">{text(row.phone) || "—"}</td>
                  <td data-label="Durum">
                    {canWrite ? (
                      <select value={text(row.status)} onChange={(event) => void updateStatus(row, event.target.value)}>
                        {["applied", "approved", "attended", "rejected", "cancelled"].map((status) => (
                          <option key={status} value={status}>{participantStatusLabel(status)}</option>
                        ))}
                      </select>
                    ) : participantStatusLabel(row.status)}
                  </td>
                  <td data-label="Kaynak">{sourceLabel(row.source)}</td>
                  <td data-label="İşlem">
                    {canWrite ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(row)}>Sil</button> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      {canWrite ? (
        <form className="glass-form" onSubmit={(event) => void add(event)}>
          <h3>Katılımcı ekle</h3>
          <div className={styles.fields}>
            <label className={styles.stack}>Ad<input name="first_name" /></label>
            <label className={styles.stack}>Soyad<input name="last_name" /></label>
            <label className={styles.stack}>E-posta<input name="email" type="email" /></label>
            <label className={styles.stack}>Telefon<input name="phone" /></label>
            <label className={styles.stack}>Ofis
              <select
                name="office_id"
                value={officeId}
                onChange={(event) => {
                  setOfficeId(event.target.value);
                  setUserId("");
                }}
              >
                <option value="">Ofis seçin</option>
                {offices.map((office) => (
                  <option key={office.id} value={String(office.id)}>{office.name}</option>
                ))}
              </select>
            </label>
            <AdvisorSelect
              className={styles.stack}
              label="Danışman"
              value={userId}
              placeholder={advisorField.placeholder}
              advisors={advisorField.advisors}
              empty={advisorField.empty}
              onChange={setUserId}
            />
            <label className={styles.stack}>Not<input name="notes" /></label>
          </div>
          <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Ekle"}</button>
        </form>
      ) : null}
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Katılımcı silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`trainings/${id}/participants/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Katılımcı silindi.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
