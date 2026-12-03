"use client";

import { useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { AwardWizard } from "@/components/portal/desk/education/AwardWizard";
import { DeleteConfirm, Notice, Pager, TabBar } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import { AWARD_TABS, isManualAward, isPeriodLocked, listQuery, localeText } from "@/lib/education";

export function PeriodicAwards({
  canWrite,
  isAdmin,
  notice,
}: {
  canWrite: boolean;
  isAdmin: boolean;
  notice: (message: string) => void;
}) {
  const [tab, setTab] = useState<string>(AWARD_TABS[0].id);
  const [page, setPage] = useState(1);
  const list = useEducationList(`awards?${listQuery({}, page, { tab })}`);
  const categories = useEducationList("award-categories?per_page=100");
  const [wizard, setWizard] = useState(false);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [grantFor, setGrantFor] = useState<EducationRow | null>(null);
  const [grantRemove, setGrantRemove] = useState("");
  const [banner, setBanner] = useState({ message: "", error: false });
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  return (
    <section className={styles.screen}>
      <TabBar
        tabs={AWARD_TABS.map((item) => [item.id, item.label] as const)}
        current={tab}
        onChange={(id) => { setTab(id); setPage(1); }}
      />
      {canWrite ? <button className="glass-btn" type="button" onClick={() => setWizard(true)}>Yeni ödül</button> : null}
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Bu dönemde ödül yok." /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Başlık</th><th>Dönem</th><th>Web</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((row) => {
                const locked = isPeriodLocked(row);
                return (
                  <tr key={String(row.id)}>
                    <td data-label="Başlık">{localeText(row.title_i18n) || localeText(row.title)}</td>
                    <td data-label="Dönem">{text(row.period_start)} – {text(row.period_end)}</td>
                    <td data-label="Web">{row.show_on_web === true || row.show_on_web === 1 ? "Evet" : "Hayır"}</td>
                    <td data-label="İşlem">
                      {locked ? <p className={styles.lock}>Geçmiş dönem kilitli</p> : null}
                      <div className={styles.actions}>
                        {canWrite && !locked ? (
                          <WebToggle row={row} onDone={(message, error) => { tell(message, error); if (!error) list.reload(); }} />
                        ) : null}
                        {canWrite && !locked && isManualAward(row, categories.rows) ? (
                          <button className="glass-btn-lite" type="button" onClick={() => setGrantFor(row)}>Hakediş</button>
                        ) : null}
                        {canWrite && !locked ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(row)}>Sil</button> : null}
                        {locked && isAdmin ? (
                          <button className="glass-btn-lite" type="button" onClick={() => void unlock(row)}>Kilidi aç</button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      {canWrite ? (
        <AwardWizard open={wizard} categories={categories.rows} notice={notice} onClose={() => setWizard(false)} onSaved={() => { setBanner({ message: "Ödül kaydedildi.", error: false }); list.reload(); }} />
      ) : null}
      {grantFor ? (
        <GrantForm
          row={grantFor}
          busy={busy}
          onClose={() => setGrantFor(null)}
          onSubmit={(body) => {
            setBusy(true);
            educationCall(`awards/${grantFor.id}/grants`, { method: "POST", body })
              .then(() => {
                tell("Hakediş eklendi.");
                setGrantFor(null);
              })
              .catch((reason) => tell(failureText(reason), true))
              .finally(() => setBusy(false));
          }}
          onDelete={(grantId) => setGrantRemove(grantId)}
        />
      ) : null}
      <DeleteConfirm
        open={grantRemove !== "" && grantFor !== null}
        busy={busy}
        message="Hakediş silinecek."
        onCancel={() => setGrantRemove("")}
        onConfirm={() => {
          if (!grantFor || grantRemove === "" || busy) return;
          setBusy(true);
          educationCall(`awards/${grantFor.id}/grants/${grantRemove}`, { method: "DELETE" })
            .then(() => {
              tell("Hakediş silindi.");
              setGrantRemove("");
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Ödül silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`awards/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Ödül silindi.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </section>
  );

  async function unlock(row: EducationRow) {
    try {
      await educationCall(`awards/${row.id}`, { method: "PUT", body: { period_locked: false, title: localeText(row.title_i18n) || localeText(row.title) } });
      tell("Kilit açıldı.");
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    }
  }
}

function WebToggle({ row, onDone }: { row: EducationRow; onDone: (message: string, error?: boolean) => void }) {
  const next = !(row.show_on_web === true || row.show_on_web === 1);
  return (
    <button
      className="glass-btn-lite"
      type="button"
      onClick={() => {
        educationCall(`awards/${row.id}`, {
          method: "PUT",
          body: { show_on_web: next },
        })
          .then(() => onDone(next ? "Web'de göster açıldı." : "Web'de göster kapatıldı."))
          .catch((reason) => onDone(failureText(reason), true));
      }}
    >
      {"Web'de göster"}
    </button>
  );
}

function GrantForm({
  row,
  busy,
  onClose,
  onSubmit,
  onDelete,
}: {
  row: EducationRow;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: { office_id?: string; user_id?: string }) => void;
  onDelete: (grantId: string) => void;
}) {
  const [officeId, setOfficeId] = useState("");
  const [userId, setUserId] = useState("");
  const [grantId, setGrantId] = useState("");
  return (
    <section className="glass-card">
      <h3>Manuel hakediş · {localeText(row.title_i18n) || localeText(row.title)}</h3>
      <div className={styles.fields}>
        <label className={styles.stack}>Ofis no<input value={officeId} inputMode="numeric" onChange={(event) => setOfficeId(event.target.value)} /></label>
        <label className={styles.stack}>Danışman no<input value={userId} inputMode="numeric" onChange={(event) => setUserId(event.target.value)} /></label>
        <label className={styles.stack}>Silinecek hakediş no<input value={grantId} inputMode="numeric" onChange={(event) => setGrantId(event.target.value)} /></label>
      </div>
      <div className={styles.actions}>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Vazgeç</button>
        <button className="glass-btn" type="button" disabled={busy} onClick={() => onSubmit({ office_id: officeId.trim(), user_id: userId.trim() })}>
          {busy ? "Kaydediliyor…" : "Ekle"}
        </button>
        <button className="glass-btn-danger" type="button" disabled={grantId.trim() === ""} onClick={() => onDelete(grantId.trim())}>Hakedişi sil</button>
      </div>
    </section>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
