"use client";

import { useState } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { Participants } from "@/components/portal/desk/education/Participants";
import { TrainingForm } from "@/components/portal/desk/education/TrainingForm";
import { DeleteConfirm, Notice, Pager } from "@/components/portal/desk/education/ui";
import styles from "@/components/portal/desk/education/education.module.css";
import {
  TRAINING_FILTERS,
  applicationOpenLabel,
  listQuery,
  localeText,
  locationText,
  exportFailureMessage,
  participantExportPath,
  scheduleText,
  statusLabel,
} from "@/lib/education";
import { exportFileName } from "@/lib/xlsx";

const SEMINAR_KINDS = [["seminer", "Seminer"]] as const;
const ACTIVITY_KINDS = [["egitim", "Eğitim"], ["aktivite", "Aktivite"]] as const;
const TRAINING_DEFAULTS: Record<string, string> = { ...TRAINING_FILTERS };

export function TrainingsPanel({
  mode,
  canWrite,
  notice,
}: {
  mode: "seminar" | "activity";
  canWrite: boolean;
  notice: (message: string) => void;
}) {
  const [kind, setKind] = useState(mode === "seminar" ? "seminer" : "egitim");
  const [participants, setParticipants] = useState<EducationRow | null>(null);
  if (participants) {
    return <Participants training={participants} canWrite={canWrite} notice={notice} onBack={() => setParticipants(null)} />;
  }
  return (
    <section className={styles.screen}>
      {mode === "activity" ? (
        <label className={styles.stack}>Tür
          <select value={kind} onChange={(event) => setKind(event.target.value)}>
            {ACTIVITY_KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      ) : null}
      <FilterBar filterKey={mode === "seminar" ? "egitim-seminer" : "egitim-aktivite"} defaults={TRAINING_DEFAULTS}>
        {({ values, setValues }) => (
          <TrainingList
            key={kind}
            kind={kind}
            filters={values}
            setValues={setValues}
            canWrite={canWrite}
            notice={notice}
            kinds={mode === "seminar" ? SEMINAR_KINDS : ACTIVITY_KINDS}
            newLabel={mode === "seminar" ? "Yeni seminer" : "Yeni eğitim"}
            onParticipants={setParticipants}
          />
        )}
      </FilterBar>
    </section>
  );
}

function TrainingList({
  kind,
  filters,
  setValues,
  canWrite,
  notice,
  kinds,
  newLabel,
  onParticipants,
}: {
  kind: string;
  filters: Record<string, string>;
  setValues: (next: Record<string, string>) => void;
  canWrite: boolean;
  notice: (message: string) => void;
  kinds: ReadonlyArray<readonly [string, string]>;
  newLabel: string;
  onParticipants: (row: EducationRow) => void;
}) {
  const [page, setPage] = useState(1);
  const list = useEducationList(`trainings?${listQuery(filters, page, { kind })}`);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [editing, setEditing] = useState<EducationRow | "new" | null>(null);
  const [detail, setDetail] = useState<EducationRow | null>(null);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  function setFilter(key: keyof typeof TRAINING_FILTERS, value: string) {
    setValues({ ...filters, [key]: value });
    setPage(1);
  }

  return (
    <>
      <div className={styles.fields}>
        <label className={styles.stack}>Ülke<input value={filters.country} onChange={(event) => setFilter("country", event.target.value)} /></label>
        <label className={styles.stack}>İl<input value={filters.city} onChange={(event) => setFilter("city", event.target.value)} /></label>
        <label className={styles.stack}>İlçe<input value={filters.district} onChange={(event) => setFilter("district", event.target.value)} /></label>
        <label className={styles.stack}>Durum
          <select value={filters.status} onChange={(event) => setFilter("status", event.target.value)}>
            <option value="">Tümü</option>
            <option value="active">Aktif</option>
            <option value="completed">Tamamlandı</option>
            <option value="cancelled">İptal</option>
          </select>
        </label>
        <label className={styles.stack}>Başlangıç<input type="date" value={filters.date_from} onChange={(event) => setFilter("date_from", event.target.value)} /></label>
        <label className={styles.stack}>Bitiş<input type="date" value={filters.date_to} onChange={(event) => setFilter("date_to", event.target.value)} /></label>
        <label className={styles.stack}>Ara<input value={filters.q} onChange={(event) => setFilter("q", event.target.value)} /></label>
      </div>
      <div className={styles.actions}>
        {canWrite ? <button className="glass-btn" type="button" onClick={() => setEditing("new")}>{newLabel}</button> : null}
      </div>
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Kayıt yok." hint={canWrite ? "Filtreyi temizleyin veya yeni kayıt ekleyin." : "Filtreyi temizleyin."} /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Başlık</th>
                <th>Konum</th>
                <th>Adres</th>
                <th>Durum</th>
                <th>Tarihler</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((row) => (
                <tr key={String(row.id)}>
                  <td data-label="Foto"><Cover value={row.cover_path} /></td>
                  <td data-label="Başlık">{localeText(row.title)}</td>
                  <td data-label="Konum">{locationText(row) || "—"}</td>
                  <td data-label="Adres">{text(row.address) || "—"}</td>
                  <td data-label="Durum">{statusLabel(row.status, row.status_label)} {applicationOpenLabel(row.application_open)}</td>
                  <td data-label="Tarihler">{scheduleText(row) || "—"}</td>
                  <td data-label="İşlem">
                    <div className={styles.actions}>
                      <button className="glass-btn-lite" type="button" onClick={() => setDetail(row)}>Detay</button>
                      {canWrite ? <button className="glass-btn-lite" type="button" onClick={() => setEditing(row)}>Düzenle</button> : null}
                      <button className="glass-btn-lite" type="button" onClick={() => onParticipants(row)}>Katılımcılar</button>
                      <ParticipantReportButton href={participantExportPath(Number(row.id))} />
                      {canWrite ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(row)}>Sil</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {detail ? <Detail row={detail} onClose={() => setDetail(null)} /> : null}
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      <TrainingForm
        open={editing !== null}
        kind={kind}
        kinds={kinds}
        row={editing && editing !== "new" ? editing : null}
        notice={notice}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setBanner({ message: "Eğitim kaydedildi.", error: false });
          list.reload();
        }}
      />
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Bu eğitim silinecek."
        onCancel={() => {
          setRemove(null);
          tell("Silme iptal edildi.");
        }}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`trainings/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Eğitim silindi.");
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

function Detail({ row, onClose }: { row: EducationRow; onClose: () => void }) {
  return (
    <section className="glass-card">
      <h3>{localeText(row.title)}</h3>
      <p>{localeText(row.description) || "Açıklama yok."}</p>
      <p className="glass-muted">{locationText(row)} {text(row.address)}</p>
      <p className="glass-muted">{scheduleText(row)} · {statusLabel(row.status, row.status_label)} · {applicationOpenLabel(row.application_open)}</p>
      <p className="glass-muted">Katılımcı: {text(row.participant_count) || "0"}{row.is_online ? " · Çevrimiçi" : ""}</p>
      <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
    </section>
  );
}

function ParticipantReportButton({ href }: { href: string }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  async function run() {
    setBusy(true);
    setFailure("");
    try {
      const response = await fetch(href, {
        credentials: "include",
        headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
      });
      if (!response.ok) {
        setFailure(exportFailureMessage(response.status, await response.text()));
        return;
      }
      const blob = await response.blob();
      downloadBlob(blob, fileNameFromDisposition(response.headers.get("Content-Disposition"), exportFileName("katilimcilar")));
    } catch {
      setFailure("Excel dosyası hazırlanamadı. Tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sk-export">
      <button className="glass-btn sk-export-btn" type="button" disabled={busy} aria-busy={busy} onClick={() => void run()}>
        {busy ? "Hazırlanıyor…" : "Katılımcı Excel Raporu"}
      </button>
      {failure ? <ErrorNote message={failure} onRetry={() => void run()} /> : null}
    </div>
  );
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function fileNameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return fallback;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1] || fallback;
}

function Cover({ value }: { value: unknown }) {
  if (typeof value === "string" && (value.startsWith("/") || value.startsWith("https://"))) {
    return <img className={styles.photo} alt="" src={value} />;
  }
  return <span className="glass-muted">—</span>;
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
