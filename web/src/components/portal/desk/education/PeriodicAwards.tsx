"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { useDeskOffices } from "@/components/portal/desk/hq-pages";
import { educationCall, failureText, useEducationList, type EducationRow } from "@/components/portal/desk/education/api";
import { AwardWizard } from "@/components/portal/desk/education/AwardWizard";
import { DeleteConfirm, Notice, Pager, TabBar } from "@/components/portal/desk/education/ui";
import { AdvisorSelect, useOfficeAdvisors } from "@/components/portal/office/advisors";
import styles from "@/components/portal/desk/education/education.module.css";
import { AWARD_TABS, awardGrants, canUnlockPeriod, isManualAward, isPeriodLocked, listQuery, localeText, periodClosedMessage, type AwardGrantView } from "@/lib/education";

export function PeriodicAwards({
  canWrite,
  isAdmin,
  notice,
  onOpenCategories,
}: {
  canWrite: boolean;
  isAdmin: boolean;
  notice: (message: string) => void;
  onOpenCategories: () => void;
}) {
  const [tab, setTab] = useState<string>(AWARD_TABS[0].id);
  const [page, setPage] = useState(1);
  const list = useEducationList(`awards?${listQuery({}, page, { tab })}`);
  const categories = useEducationList("award-categories?per_page=100");
  const [wizard, setWizard] = useState(false);
  const [remove, setRemove] = useState<EducationRow | null>(null);
  const [grantFor, setGrantFor] = useState<EducationRow | null>(null);
  const [grantRemove, setGrantRemove] = useState("");
  const [grantTick, setGrantTick] = useState(0);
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
                const closed = periodClosedMessage(row);
                return (
                  <tr key={String(row.id)}>
                    <td data-label="Başlık">{localeText(row.title_i18n) || localeText(row.title)}</td>
                    <td data-label="Dönem">{text(row.period_start)} – {text(row.period_end)}</td>
                    <td data-label="Web">{row.show_on_web === true || row.show_on_web === 1 ? "Evet" : "Hayır"}</td>
                    <td data-label="İşlem">
                      {closed ? <p className={styles.lock}>{closed}</p> : locked ? <p className={styles.lock}>Geçmiş dönem kilitli</p> : null}
                      <div className={styles.actions}>
                        {canWrite && !locked ? (
                          <WebToggle row={row} onDone={(message, error) => { tell(message, error); if (!error) list.reload(); }} />
                        ) : null}
                        {canWrite && !locked && isManualAward(row, categories.rows) ? (
                          <button className="glass-btn-lite" type="button" onClick={() => setGrantFor(row)}>Hakediş</button>
                        ) : null}
                        {canWrite && !locked ? <button className="glass-btn-danger" type="button" onClick={() => setRemove(row)}>Sil</button> : null}
                        {canUnlockPeriod(row) && isAdmin ? (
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
        <AwardWizard
          open={wizard}
          categories={categories.rows}
          categoriesLoading={categories.loading}
          notice={notice}
          onClose={() => setWizard(false)}
          onOpenCategories={onOpenCategories}
          onSaved={() => { setBanner({ message: "Ödül kaydedildi.", error: false }); list.reload(); }}
        />
      ) : null}
      {grantFor ? (
        <GrantForm
          key={String(grantFor.id)}
          row={grantFor}
          categories={categories.rows}
          busy={busy}
          tick={grantTick}
          onClose={() => setGrantFor(null)}
          onSubmit={(body) => {
            setBusy(true);
            educationCall(`awards/${grantFor.id}/grants`, { method: "POST", body })
              .then(() => {
                tell("Hakediş eklendi.");
                setGrantFor(null);
                setGrantTick((value) => value + 1);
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
              setGrantTick((value) => value + 1);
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
  categories,
  busy,
  tick,
  onClose,
  onSubmit,
  onDelete,
}: {
  row: EducationRow;
  categories: EducationRow[];
  busy: boolean;
  tick: number;
  onClose: () => void;
  onSubmit: (body: { office_id?: string; user_id?: string }) => void;
  onDelete: (grantId: string) => void;
}) {
  const { offices } = useDeskOffices();
  const [officeId, setOfficeId] = useState("");
  const [userId, setUserId] = useState("");
  const advisors = useOfficeAdvisors(Number(officeId) || 0);
  const listed = awardGrants(row);
  const [grants, setGrants] = useState<AwardGrantView[]>(listed.present ? listed.grants : []);
  const [phase, setPhase] = useState<"load" | "list" | "missing">(listed.present ? "list" : "load");
  const awardType = awardKind(row, categories);

  useEffect(() => {
    let cancelled = false;
    const onRow = awardGrants(row);
    if (onRow.present) {
      setGrants(onRow.grants);
      setPhase("list");
    }
    educationCall(`awards/${row.id}`)
      .then((payload) => {
        if (cancelled) return;
        const next = awardGrants(payload);
        if (next.present) {
          setGrants(next.grants);
          setPhase("list");
          return;
        }
        if (!onRow.present) setPhase("missing");
      })
      .catch(() => {
        if (cancelled || onRow.present) return;
        setPhase("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [row, tick]);

  function add() {
    if (awardType === "office" && !officeId.trim()) return;
    if (awardType === "agent" && !userId.trim()) return;
    onSubmit({ office_id: officeId.trim(), user_id: userId.trim() });
  }

  return (
    <section className="glass-card">
      <h3>Manuel hakediş · {localeText(row.title_i18n) || localeText(row.title)}</h3>
      {phase === "load" ? <p>Yükleniyor…</p> : null}
      {phase === "missing" ? <p className="glass-muted">Hakediş listesi ödül yanıtında yok.</p> : null}
      {phase === "list" && grants.length === 0 ? <p className="glass-muted">Hakediş yok.</p> : null}
      {grants.map((grant) => (
        <article key={grant.id} className="glass-item">
          <p>{grant.office} · {grant.advisor}</p>
          <p className="glass-muted">{grant.period || "—"} · {grant.note || "—"}</p>
          <button className="glass-btn-danger" type="button" onClick={() => onDelete(grant.id)}>Sil</button>
        </article>
      ))}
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
          placeholder="Danışman seçin"
          advisors={advisors.advisors}
          empty={advisors.empty}
          onChange={setUserId}
        />
      </div>
      {awardType === "office" && !officeId.trim() ? <p className="glass-muted">Ofis seçin.</p> : null}
      {awardType === "agent" && !userId.trim() ? <p className="glass-muted">Danışman seçin.</p> : null}
      <div className={styles.actions}>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Vazgeç</button>
        <button className="glass-btn" type="button" disabled={busy || (awardType === "office" && !officeId.trim()) || (awardType === "agent" && !userId.trim())} onClick={add}>
          {busy ? "Kaydediliyor…" : "Ekle"}
        </button>
      </div>
    </section>
  );
}

function awardKind(row: EducationRow, categories: readonly EducationRow[]): string {
  if (row.award_type === "office" || row.award_type === "agent") return row.award_type;
  const category = categories.find((item) => String(item.id) === String(row.category_id));
  if (category?.award_type === "office" || category?.award_type === "agent") return String(category.award_type);
  return "";
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
