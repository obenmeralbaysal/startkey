"use client";

import { useState, type FormEvent } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { useDeskOffices } from "@/components/portal/desk/hq-pages";
import { deskAdvisorField, useDeskAdvisors } from "@/components/portal/desk/education/advisors";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { DeleteConfirm, FormSheet, Notice, Pager } from "@/components/portal/desk/education/ui";
import { AdvisorSelect } from "@/components/portal/office/advisors";
import styles from "@/components/portal/desk/education/education.module.css";
import { flattenFields, listQuery, localeText, memberParty } from "@/lib/education";

const FILTERS = { q: "", show_on_web: "" };

export function ClubsPanel({ canWrite, notice }: { canWrite: boolean; notice: (message: string) => void }) {
  return (
    <FilterBar filterKey="kulupler" defaults={FILTERS}>
      {({ values, setValues }) => <ClubList filters={values} setValues={setValues} canWrite={canWrite} notice={notice} />}
    </FilterBar>
  );
}

function ClubList({
  filters,
  setValues,
  canWrite,
  notice,
}: {
  filters: typeof FILTERS;
  setValues: (next: typeof FILTERS) => void;
  canWrite: boolean;
  notice: (message: string) => void;
}) {
  const [page, setPage] = useState(1);
  const list = useEducationList(`clubs?${listQuery(filters, page)}`);
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<EducationRow | null>(null);
  const [membersOf, setMembersOf] = useState<EducationRow | null>(null);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const kind = String(form.get("kind") || "unlimited");
    const periodStart = String(form.get("period_start") ?? "");
    const periodEnd = String(form.get("period_end") ?? "");
    if (!name) {
      tell("Kulüp adı (TR) gerekli.", true);
      return;
    }
    if (kind === "periodic" && (!periodStart || !periodEnd)) {
      tell("Dönemli kulüp için başlangıç ve bitiş gerekli.", true);
      return;
    }
    const fields = {
      name: {
        ...(row?.name && typeof row.name === "object" && !Array.isArray(row.name) ? row.name as Record<string, string> : {}),
        tr: name,
      },
      description: {
        ...(row?.description && typeof row.description === "object" && !Array.isArray(row.description) ? row.description as Record<string, string> : {}),
        tr: String(form.get("description") ?? "").trim(),
      },
      kind,
      period_start: periodStart,
      period_end: periodEnd,
      show_on_web: form.get("show_on_web") === "1",
      is_active: form.get("is_active") === "1",
    };
    const file = form.get("logo");
    const logo = file instanceof File && file.size > 0 ? file : null;
    if (logo && !["image/png", "image/jpeg", "image/webp"].includes(logo.type)) {
      tell("Logo png, jpg veya webp olmalı.", true);
      return;
    }
    if (logo && logo.size > 2_000_000) {
      tell("Logo 2 MB sınırını aşıyor.", true);
      return;
    }
    setBusy(true);
    try {
      const path = row ? `clubs/${row.id}` : "clubs";
      const method = row ? "PUT" : "POST";
      if (logo) {
        const body = new FormData();
        for (const [key, value] of flattenFields(fields)) body.append(key, value);
        body.append("logo", logo);
        await educationCall(path, { method, form: body });
      } else {
        await educationCall(path, { method, body: fields });
      }
      tell("Kulüp kaydedildi.");
      setOpen(false);
      list.reload();
    } catch (reason) {
      tell(failureText(reason), true);
    } finally {
      setBusy(false);
    }
  }

  if (membersOf) {
    return <Members club={membersOf} canWrite={canWrite} notice={notice} onBack={() => setMembersOf(null)} />;
  }

  return (
    <>
      <div className={styles.fields}>
        <label className={styles.stack}>Ara<input value={filters.q} onChange={(event) => { setValues({ ...filters, q: event.target.value }); setPage(1); }} /></label>
        <label className={styles.stack}>Web
          <select value={filters.show_on_web} onChange={(event) => { setValues({ ...filters, show_on_web: event.target.value }); setPage(1); }}>
            <option value="">Tümü</option>
            <option value="1">Gösterilen</option>
            <option value="0">Gizli</option>
          </select>
        </label>
      </div>
      {canWrite ? <button className="glass-btn" type="button" onClick={() => { setRow(null); setOpen(true); }}>Yeni kulüp</button> : null}
      <Notice message={banner.message} error={banner.error} />
      {list.loading ? <p>Yükleniyor…</p> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Kulüp yok." /> : null}
      {list.rows.length > 0 ? (
        <div className="ux-table-wrap">
          <table className="ux-table">
            <thead><tr><th>Ad</th><th>Tür</th><th>Web</th><th>İşlem</th></tr></thead>
            <tbody>
              {list.rows.map((item) => (
                <tr key={String(item.id)}>
                  <td data-label="Ad">{localeText(item.name)}</td>
                  <td data-label="Tür">{item.kind === "periodic" ? "Dönemsel" : "Süresiz"}</td>
                  <td data-label="Web">{item.show_on_web === true || item.show_on_web === 1 ? "Evet" : "Hayır"}</td>
                  <td data-label="İşlem">
                    <div className={styles.actions}>
                      <button className="glass-btn-lite" type="button" onClick={() => setMembersOf(item)}>Üyeler</button>
                      {canWrite ? <button className="glass-btn-lite" type="button" onClick={() => { setRow(item); setOpen(true); }}>Düzenle</button> : null}
                      {canWrite ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(item)}>Sil</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager page={page} total={list.meta.total} perPage={list.meta.perPage} onPage={setPage} />
      <FormSheet open={open} title={row ? "Kulübü düzenle" : "Yeni kulüp"} onClose={() => setOpen(false)}>
        <form className="glass-form" onSubmit={(event) => void save(event)}>
          <div className={styles.fields}>
            <label className={styles.stack}>Ad (TR)<input name="name" defaultValue={localeText(row?.name)} /></label>
            <label className={styles.stack}>Tür
              <select name="kind" defaultValue={text(row?.kind) || "unlimited"}>
                <option value="unlimited">Süresiz</option>
                <option value="periodic">Dönemsel</option>
              </select>
            </label>
            <label className={styles.stack}>Dönem başlangıcı<input name="period_start" type="date" defaultValue={text(row?.period_start).slice(0, 10)} /></label>
            <label className={styles.stack}>Dönem bitişi<input name="period_end" type="date" defaultValue={text(row?.period_end).slice(0, 10)} /></label>
            <label className={styles.stack}>{"Web'de göster"}
              <select name="show_on_web" defaultValue={row?.show_on_web === true || row?.show_on_web === 1 ? "1" : "0"}>
                <option value="0">Hayır</option>
                <option value="1">Evet</option>
              </select>
            </label>
            <label className={styles.stack}>Durum
              <select name="is_active" defaultValue={row?.is_active === false ? "0" : "1"}>
                <option value="1">Aktif</option>
                <option value="0">Pasif</option>
              </select>
            </label>
            <label className={styles.stack}>Logo
              <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" />
            </label>
          </div>
          <label className={styles.stack}>Açıklama (TR)<textarea name="description" rows={3} defaultValue={localeText(row?.description)} /></label>
          <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </form>
      </FormSheet>
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Kulüp silinecek."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`clubs/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Kulüp silindi.");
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

function Members({
  club,
  canWrite,
  notice,
  onBack,
}: {
  club: EducationRow;
  canWrite: boolean;
  notice: (message: string) => void;
  onBack: () => void;
}) {
  const list = useEducationList(`clubs/${club.id}/members?per_page=100`);
  const { offices } = useDeskOffices();
  const [officeId, setOfficeId] = useState("");
  const [userId, setUserId] = useState("");
  const advisors = useDeskAdvisors(Number(officeId) || 0);
  const advisorField = deskAdvisorField(officeId, advisors);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [banner, setBanner] = useState({ message: "", error: false });
  const [busy, setBusy] = useState(false);

  function tell(message: string, error = false) {
    setBanner({ message, error });
    notice(message);
  }

  return (
    <section className={styles.screen}>
      <button className="glass-btn-lite" type="button" onClick={onBack}>Kulüplere dön</button>
      <h2>Üyeler · {localeText(club.name)}</h2>
      <Notice message={banner.message} error={banner.error} />
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <EmptyState message="Üye yok." /> : null}
      {list.rows.map((item) => {
        const party = memberParty(item);
        return (
        <article key={String(item.id)} className="glass-item">
          <p>{party.office} · {party.user} · {text(item.joined_at) || ""}</p>
          {item.left_at ? <p className="glass-muted">Ayrıldı: {text(item.left_at)}</p> : null}
          {canWrite && !item.left_at ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(item)}>Üyeliği kapat</button> : null}
        </article>
        );
      })}
      {canWrite ? (
        <form
          className="glass-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!officeId.trim() && !userId.trim()) {
              tell("Ofis veya danışman seçin.", true);
              return;
            }
            setBusy(true);
            educationCall(`clubs/${club.id}/members`, { method: "POST", body: { office_id: officeId.trim(), user_id: userId.trim() } })
              .then(() => {
                tell("Üye eklendi.");
                setOfficeId("");
                setUserId("");
                list.reload();
              })
              .catch((reason) => tell(failureText(reason), true))
              .finally(() => setBusy(false));
          }}
        >
          <div className={styles.fields}>
            <label className={styles.stack}>Ofis
              <select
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
          </div>
          <button className="glass-btn" type="submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Üye ekle"}</button>
        </form>
      ) : null}
      <DeleteConfirm
        open={remove !== null}
        busy={busy}
        message="Üyelik kapatılacak."
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          if (!remove || busy) return;
          setBusy(true);
          educationCall(`clubs/${club.id}/members/${remove.id}`, { method: "DELETE" })
            .then(() => {
              tell("Üyelik kapatıldı.");
              setRemove(null);
              list.reload();
            })
            .catch((reason) => tell(failureText(reason), true))
            .finally(() => setBusy(false));
        }}
      />
    </section>
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
