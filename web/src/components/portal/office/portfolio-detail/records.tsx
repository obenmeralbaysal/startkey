"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button, Drawer, Modal, Textarea } from "@/components/portal/ui";
import { DETAIL_COPY } from "@/content/portfolio-detail-copy";

import { isManager, roleOf } from "@/components/portal/office/access";
import { officeCall, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import {
  activityText,
  amountOf,
  attributeLabels,
  complianceDocuments,
  contractDocuments,
  dateText,
  isRow,
  matchMeta,
  matchScore,
  matchTitle,
  moneyText,
  personName,
  rowList,
  str,
  yes,
  type DetailDocument,
  type DetailRow,
} from "@/lib/portfolio-detail";
import { isPortfolioCreator } from "@/lib/portfolio-permissions";
import { withLang } from "@/lib/portal-ux";

import styles from "./portfolio-detail.module.css";
import { Block, downloadDetailFile, RemoteState, useRemote } from "./shared";

type Props = { id: string; portfolio: OfficeRecord; onSaved: () => void };

const listOf = (payload: unknown): DetailRow[] => (isRow(payload) ? rowList(payload.data) : []);

export function DetailRecords({ id, portfolio, onSaved }: Props) {
  const { userId, isSuperAdmin } = useOffice();
  const own = isSuperAdmin || isPortfolioCreator(portfolio, userId) === true;
  return (
    <>
      <DetailDocuments id={id} portfolio={portfolio} />
      {own ? <DetailMatches id={id} /> : null}
      <DetailSeekers id={id} portfolio={portfolio} own={own} onSaved={onSaved} />
      <DetailVisits id={id} portfolio={portfolio} />
      <DetailTasks id={id} />
      {str(portfolio.status) === "closed" ? <DetailClosings id={id} portfolio={portfolio} /> : null}
      <DetailHistory id={id} portfolio={portfolio} />
    </>
  );
}

export function DetailDocuments({ id, portfolio }: { id: string; portfolio: OfficeRecord }) {
  const { officeId, notice } = useOffice();
  const [busy, setBusy] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const rent = str(portfolio.type) === "rent";
  const closing = ["closed", "pending_closing_approval"].includes(str(portfolio.status));
  const open = portfolio.is_contract_masked === false;
  const contracts = useRemote(open ? `portfolios/${id}/contracts` : "");
  const activation = useRemote(`portfolios/${id}/compliance-requirements?stage=activate`);
  const closure = useRemote(closing ? `portfolios/${id}/compliance-requirements?stage=${rent ? "close_rent" : "close_sale"}` : "");
  const documents = [...contractDocuments(contracts.data, id), ...complianceDocuments(activation.data, id), ...complianceDocuments(closure.data, id)];
  const failed = [contracts, activation, closure].find((remote) => remote.error !== "");
  const loading = contracts.loading || activation.loading || closure.loading;

  async function download(item: DetailDocument) {
    if (busy) return;
    setBusy(item.id);
    try {
      await downloadDetailFile(item.path, officeId, item.fileName);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Dosya indirilemedi."}`);
    } finally {
      setBusy("");
    }
  }

  return (
    <Block id="detay-evraklar" title="Evraklar" count={documents.length} action={open ? <button className="glass-btn-lite" type="button" data-detail="sozlesme-gecmisi-ac" onClick={() => setHistoryOpen(true)}>Yetki ve sözleşme geçmişi</button> : null}>
      {failed ? <RemoteState remote={failed} empty="" isEmpty={false} /> : loading ? <p className="glass-muted" role="status">Yükleniyor…</p> : null}
      {!open ? <p className="glass-muted">Yetki sözleşmesi gizli. Yalnız ilanın danışmanı ve yöneticiler görebilir.</p> : null}
      {documents.length > 0 ? (
        <ul className={styles.rows}>
          {documents.map((item) => (
            <li key={item.id}>
              <div><strong>{item.title}</strong><small>{[item.note, item.status].filter(Boolean).join(" · ")}</small></div>
              {item.path ? <button className="glass-btn-lite" type="button" aria-label={`${item.fileName} indir`} disabled={busy !== ""} onClick={() => { void download(item); }}>{busy === item.id ? "İndiriliyor" : "İndir"}</button> : null}
            </li>
          ))}
        </ul>
      ) : !loading && !failed ? <p className="glass-muted">Yüklenmiş evrak yok.</p> : null}
      {historyOpen ? <ContractHistory id={id} contracts={contracts} onClose={() => setHistoryOpen(false)} /> : null}
    </Block>
  );
}

type ContractVersion = { id: string; version: string; active: boolean; created: string; eidsEnd: string; uploader: string; files: { path: string; fileName: string; label: string }[] };

export function contractVersions(payload: unknown, portfolioId: string): ContractVersion[] {
  const list = isRow(payload) ? rowList(payload.data) : [];
  return list.map((row) => {
    const count = Math.max(Array.isArray(row.file_paths) ? row.file_paths.length : 0, amountOf(row.file_count) ?? 0, str(row.file_path) ? 1 : 0);
    const version = str(row.version) || "1";
    return {
      id: str(row.id),
      version,
      active: yes(row.is_active),
      created: dateText(row.created_at),
      eidsEnd: dateText(row.eids_expires_at),
      uploader: personName(row.uploader),
      files: Array.from({ length: count }, (_, index) => ({
        path: `portfolios/${portfolioId}/contracts/${str(row.id)}/download?index=${index}`,
        fileName: `Yetki sözleşmesi v${version}${count > 1 ? `-${index + 1}` : ""}`,
        label: count > 1 ? `Dosya ${index + 1}` : `İndir (V${version})`,
      })),
    };
  });
}

function ContractHistory({ id, contracts, onClose }: { id: string; contracts: ReturnType<typeof useRemote>; onClose: () => void }) {
  const { officeId, notice } = useOffice();
  const [busy, setBusy] = useState("");
  const versions = contractVersions(contracts.data, id);

  async function download(file: { path: string; fileName: string }) {
    if (busy) return;
    setBusy(file.path);
    try {
      await downloadDetailFile(file.path, officeId, file.fileName);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Dosya indirilemedi."}`);
    } finally {
      setBusy("");
    }
  }

  return (
    <Drawer open onClose={onClose} title="Yetki ve sözleşme geçmişi">
      <div className={styles.contractHistory} data-detail="sozlesme-gecmisi">
        <p className="glass-muted">Denetim için tüm yetki sözleşmesi sürümleri saklanır. Eski dosyalar silinmez.</p>
        <RemoteState remote={contracts} isEmpty={versions.length === 0} empty="Kayıtlı sözleşme sürümü yok." />
        <ul className={styles.contractList}>
          {versions.map((item) => (
            <li key={item.id} data-active={item.active || undefined}>
              <div className={styles.contractHead}>
                <strong>V{item.version}</strong>
                <span className={styles.badge}>{item.active ? "Aktif yetki" : "Arşiv"}</span>
                {item.files.length > 1 ? <small>{item.files.length} dosya</small> : null}
              </div>
              {item.created ? <small>Yükleme: {item.created}</small> : null}
              {item.eidsEnd ? <small>EİDS bitiş: {item.eidsEnd}</small> : null}
              {item.uploader ? <small>Yükleyen: {item.uploader}</small> : null}
              <div className={styles.contractFiles}>
                {item.files.length === 0 ? <button className="glass-btn-lite" type="button" disabled>Dosya yok</button> : item.files.map((file) => (
                  <button key={file.path} className="glass-btn-lite" type="button" aria-label={`${file.fileName} indir`} disabled={busy !== ""} onClick={() => { void download(file); }}>{busy === file.path ? "İndiriliyor…" : file.label}</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Drawer>
  );
}

export function DetailMatches({ id }: { id: string }) {
  const { locale } = useOffice();
  const remote = useRemote(`portfolios/${id}/matches`);
  const [all, setAll] = useState(false);
  const items = listOf(remote.data);
  return (
    <Block id="detay-eslesmeler" title="Eşleşen talepler" count={items.length}>
      <RemoteState remote={remote} isEmpty={items.length === 0} empty="Bu portföye uyan talep yok." />
      <ul className={styles.rows}>
        {(all ? items : items.slice(0, 5)).map((row) => (
          <li key={str(row.id)}>
            <div><strong>{matchTitle(row)}</strong><small>{matchMeta(row)}</small></div>
            {matchScore(row) ? <span className={styles.badge}>{matchScore(row)} uyum</span> : null}
            {yes(row.is_masked) ? null : <Link className="glass-btn-lite" href={withLang(`/portal/office/demands/${str(row.id)}`, locale)}>Aç</Link>}
          </li>
        ))}
      </ul>
      {items.length > 5 ? <button className="glass-btn-lite" type="button" onClick={() => setAll(!all)}>{all ? "Daha az göster" : `Tümünü göster (${items.length})`}</button> : null}
    </Block>
  );
}

export function DetailSeekers({ id, portfolio, own, onSaved, adding: addingProp, onAddingChange, onAppointment }: Props & { own: boolean; adding?: boolean; onAddingChange?: (open: boolean) => void; onAppointment?: (contact: { id: string; name: string } | null) => void }) {
  const { officeId, office, notice, locale } = useOffice();
  const copy = DETAIL_COPY[locale];
  const [addingState, setAddingState] = useState(false);
  const adding = addingProp ?? addingState;
  const setAdding = (open: boolean) => { setAddingState(open); onAddingChange?.(open); };
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [noteFor, setNoteFor] = useState<DetailRow | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [called, setCalled] = useState<DetailRow | null>(null);
  const items = rowList(portfolio.seekers);
  const mayAdd = own || isManager(roleOf(office));

  async function send(key: string, path: string, method: "POST" | "PATCH", body: Record<string, unknown>, done: string) {
    if (busy) return false;
    setBusy(key);
    try {
      await officeCall(path, officeId, { method, body });
      notice(done);
      onSaved();
      return true;
    } catch (caught) {
      notice("Hata: " + (caught instanceof Error ? caught.message : "İşlem tamamlanamadı."));
      return false;
    } finally {
      setBusy("");
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const missing = [["first_name", "Ad"], ["last_name", "Soyad"], ["phone", "Telefon"]].filter(([name]) => read(name) === "");
    if (missing.length > 0) {
      setError(missingFieldsMessage(missing.map(([, label]) => label)));
      revealMissingFieldSoon(form, '[name="' + missing[0][0] + '"]');
      return;
    }
    setError("");
    const saved = await send("add", "portfolios/" + id + "/quick-lead", "POST", { first_name: read("first_name"), last_name: read("last_name"), phone: read("phone"), ...(read("notes") ? { notes: read("notes") } : {}) }, "Arayan kişi eklendi.");
    if (saved) setAdding(false);
  }

  async function markContacted(row: DetailRow, contactNote: string) {
    const ok = await send("seeker-" + str(row.id), "portfolios/" + id + "/seekers/" + str(row.id) + "/contacted", "PATCH", contactNote ? { contact_note: contactNote } : {}, copy.contactedSaved);
    if (ok) { setNoteFor(null); setNote(""); setCalled(null); }
  }

  function askContacted(row: DetailRow) {
    // Telefonda Reonix gibi doğrudan işaretlenir; masaüstünde görüşme notu sorulur.
    if (window.matchMedia("(max-width: 720px)").matches) { void markContacted(row, ""); return; }
    setNote("");
    setNoteError("");
    setNoteFor(row);
  }

  async function createDemand(row: DetailRow) {
    if (busy) return;
    setBusy("demand-" + str(row.id));
    try {
      const payload = await officeCall("portfolios/" + id + "/seekers/" + str(row.id) + "/demand", officeId, { method: "POST", body: {} });
      const data = isRow(payload) && isRow(payload.data) ? payload.data : isRow(payload) ? payload : {};
      const demand = isRow(data.demand) ? str(data.demand.id) : "";
      notice(copy.demandCreated);
      onSaved();
      if (demand) window.location.href = withLang("/portal/office/demands/" + demand, locale);
    } catch (caught) {
      notice("Hata: " + (caught instanceof Error ? caught.message : "İşlem tamamlanamadı."));
    } finally {
      setBusy("");
    }
  }

  const calledName = called ? personName(isRow(called.contact) ? called.contact : null) : "";

  return (
    <Block id="detay-arayanlar" title="Arayanlar" count={items.length} action={mayAdd && !adding ? <button className="glass-btn-lite" type="button" onClick={() => setAdding(true)}>Arayan ekle</button> : null}>
      {called ? (
        <div className={styles.callOutcome} role="status" data-detail="call-outcome">
          <div><strong>{copy.callOpened}{calledName ? ": " + calledName : ""}</strong><small>{copy.callHint}</small></div>
          <div className={styles.actions}>
            <button className="glass-btn-lite" type="button" onClick={() => setCalled(null)}>{copy.busy}</button>
            <button className="glass-btn" type="button" disabled={busy !== ""} onClick={() => askContacted(called)}>{copy.contacted}</button>
          </div>
        </div>
      ) : null}
      {adding ? (
        <form className={styles.formGrid} noValidate onSubmit={(event) => { void add(event); }}>
          <label><span>Ad *</span><input name="first_name" autoComplete="off" /></label>
          <label><span>Soyad *</span><input name="last_name" autoComplete="off" /></label>
          <label><span>Telefon *</span><input name="phone" type="tel" inputMode="tel" autoComplete="off" /></label>
          <label><span>Not</span><input name="notes" maxLength={1000} /></label>
          {error ? <p className={"glass-notice " + styles.wide} data-tone="error" role="alert">{error}</p> : null}
          <div className={styles.actions}>
            <button className="glass-btn-lite" type="button" onClick={() => { setAdding(false); setError(""); }}>Vazgeç</button>
            <button className="glass-btn-lite" type="submit" disabled={busy !== ""}>{busy === "add" ? "Kaydediliyor" : "Kaydet"}</button>
          </div>
        </form>
      ) : null}
      {items.length === 0 ? <p className="glass-muted">Bu portföy için arayan kaydı yok.</p> : (
        <ul className={styles.rows}>
          {items.map((row) => {
            const contact = isRow(row.contact) ? row.contact : null;
            const masked = contact !== null && yes(contact.is_masked);
            const phone = contact && own && !masked ? str(contact.phone) : "";
            const contacted = dateText(row.contacted_at, true);
            const key = "seeker-" + str(row.id);
            const demandId = str(row.demand_id);
            const contactId = str(row.contact_id) || (contact ? str(contact.id) : "");
            return (
              <li key={str(row.id)} className={styles.seeker}>
                <div>
                  <strong>{personName(contact) || "Kişi"}</strong>
                  <small>{[dateText(row.created_at, true), contacted ? copy.contacted + ": " + contacted : copy.notContacted, str(row.contact_note), str(row.notes)].filter(Boolean).join(" · ")}</small>
                  {demandId ? <Link className={styles.demandLink} href={withLang("/portal/office/demands/" + demandId, locale)}>{copy.demandNo} #{demandId}</Link> : null}
                </div>
                <div className={styles.rowActions}>
                  {phone ? <a className="glass-btn-lite" href={"tel:" + phone.replace(/[^\d+]/g, "")} onClick={() => { if (own && !contacted) setCalled(row); }}>{phone}</a> : null}
                  {own && !masked && contactId && onAppointment ? <button className="glass-btn-lite" type="button" onClick={() => onAppointment({ id: contactId, name: personName(contact) })}>{copy.addMeeting}</button> : null}
                  {own && !contacted ? <button className="glass-btn-lite" type="button" disabled={busy !== ""} onClick={() => askContacted(row)}>{busy === key ? copy.saving : copy.contacted}</button> : null}
                  {own && !demandId ? <button className="glass-btn-lite" type="button" disabled={busy !== ""} onClick={() => { void createDemand(row); }}>{busy === "demand-" + str(row.id) ? copy.saving : copy.createDemand}</button> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Modal open={noteFor !== null} onClose={() => setNoteFor(null)} title={copy.contacted} subtitle={noteFor ? personName(isRow(noteFor.contact) ? noteFor.contact : null) : undefined}
        footer={<>
          <Button variant="ghost" onClick={() => setNoteFor(null)}>{copy.cancel}</Button>
          <Button loading={busy !== ""} onClick={() => {
            if (!noteFor) return;
            if (note.trim() === "") { setNoteError(missingFieldsMessage([copy.contactNoteMissing])); return; }
            void markContacted(noteFor, note.trim());
          }}>{copy.save}</Button>
        </>}>
        <Textarea label={copy.contactNote + " *"} value={note} maxLength={2000} rows={5} error={noteError || undefined} onChange={(event) => { setNote(event.target.value); setNoteError(""); }} />
      </Modal>
    </Block>
  );
}

const APPOINTMENT_STATUS: Record<string, string> = { completed: "Tamamlandı", done: "Tamamlandı", cancelled: "İptal", canceled: "İptal" };

/** Başkasının randevusu gizli olabilir; yalnız kullanıcının kendi randevuları istenir. */
export function DetailVisits({ id, portfolio }: { id: string; portfolio: OfficeRecord }) {
  const { userId } = useOffice();
  const remote = useRemote(userId ? `appointments?portfolio_id=${id}&user_id=${userId}` : "");
  const appointments = listOf(remote.data).reverse();
  const visits = rowList(portfolio.visits);
  return (
    <Block id="detay-randevular" title="Randevular ve ziyaretler" count={appointments.length + visits.length}>
      <RemoteState remote={remote} isEmpty={appointments.length + visits.length === 0} empty="Randevu veya ziyaret kaydı yok." />
      <ul className={styles.rows}>
        {appointments.map((row) => (
          <li key={`a-${str(row.id)}`}>
            <div><strong>{str(row.title) || "Randevu"}</strong><small>{[dateText(row.starts_at, true), personName(row.contact), APPOINTMENT_STATUS[str(row.status)]].filter(Boolean).join(" · ")}</small></div>
            <span className={styles.badge}>Randevum</span>
          </li>
        ))}
        {visits.map((row) => (
          <li key={`v-${str(row.id)}`}>
            <div><strong>{personName(row.user) || "Ziyaret"}</strong><small>{[dateText(row.visit_at, true), str(row.note)].filter(Boolean).join(" · ")}</small></div>
            <span className={styles.badge}>Ziyaret</span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

const TASK_STATUS: Record<string, string> = { open: "Açık", done: "Tamamlandı", cancelled: "İptal" };

export function DetailTasks({ id }: { id: string }) {
  const { locale } = useOffice();
  const remote = useRemote(`tasks?portfolio_id=${id}`);
  const items = listOf(remote.data);
  return (
    <Block id="detay-gorevler" title="Görevler" count={items.length} action={<Link className="glass-btn-lite" href={withLang(`/portal/office/portfolio-tasks?portfolio=${id}`, locale)}>Görevlere git</Link>}>
      <RemoteState remote={remote} isEmpty={items.length === 0} empty="Bu portföye bağlı görev yok." />
      <ul className={styles.rows}>
        {items.map((row) => (
          <li key={str(row.id)}>
            <div><strong>{str(row.title) || "Görev"}</strong><small>{dateText(row.due_at, true)}</small></div>
            {TASK_STATUS[str(row.status)] ? <span className={styles.badge}>{TASK_STATUS[str(row.status)]}</span> : null}
          </li>
        ))}
      </ul>
    </Block>
  );
}

export function DetailClosings({ id, portfolio }: { id: string; portfolio: OfficeRecord }) {
  const remote = useRemote(`portfolios/${id}/closings`);
  const items = listOf(remote.data);
  return (
    <Block id="detay-kapanis" title="Kapanış kayıtları" count={items.length}>
      <RemoteState remote={remote} isEmpty={items.length === 0} empty="Kapanış kaydı yok." />
      <ul className={styles.rows}>
        {items.map((row) => (
          <li key={str(row.id)}>
            <div>
              <strong>{moneyText(row.closing_price, row.rent_currency || portfolio.currency) || "Kapanış"}</strong>
              <small>{[dateText(row.closed_at), personName(row.closed_by_user)].filter(Boolean).join(" · ")}</small>
            </div>
          </li>
        ))}
      </ul>
    </Block>
  );
}

const HISTORY_FILTERS = [
  ["", "Tümü"],
  ["price_change", "Fiyat Değişimleri"],
  ["status_change", "Durum"],
  ["attribute_mutation", "İmar / Tapu"],
  ["ownership_transfer", "Sahiplik Devri"],
] as const;

export function DetailHistory({ id, portfolio }: { id: string; portfolio: OfficeRecord }) {
  const { officeId, notice } = useOffice();
  const [kind, setKind] = useState("");
  const [scope, setScope] = useState<"self" | "lineage">("self");
  const path = `portfolios/${id}/activities?limit=15&scope=${scope}${kind ? `&event_type=${kind}` : ""}`;
  const remote = useRemote(path);
  const [more, setMore] = useState<{ first: unknown; items: DetailRow[]; cursor: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const labels = attributeLabels(portfolio.attributes);
  const page = pageOf(remote.data);
  // Ek sayfalar yalnız geldikleri ilk sayfaya aittir; süzgeç veya yenileme onları düşürür.
  const extra = more && more.first === remote.data ? more : null;
  const items = [...page.items, ...(extra?.items ?? [])];
  const cursor = extra ? extra.cursor : page.cursor;

  async function loadMore() {
    if (busy || cursor === "") return;
    setBusy(true);
    try {
      const next = pageOf(await officeCall(`${path}&cursor=${encodeURIComponent(cursor)}`, officeId));
      setMore({ first: remote.data, items: [...(extra?.items ?? []), ...next.items], cursor: next.cursor });
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Geçmiş alınamadı."}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Block id="detay-gecmis" title="Geçmiş">
      <div className={styles.scopeToggle} role="group" aria-label="Geçmiş kapsamı" data-detail="gecmis-kapsam">
        <button type="button" aria-pressed={scope === "self"} onClick={() => setScope("self")}>Sadece Bu İlan</button>
        <button type="button" aria-pressed={scope === "lineage"} onClick={() => setScope("lineage")}>Tüm Soy Ağacı (360°)</button>
      </div>
      <div className={styles.chips} role="group" aria-label="Geçmiş süzgeci">
        {HISTORY_FILTERS.map(([value, label]) => <button key={label} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</button>)}
      </div>
      <RemoteState remote={remote} isEmpty={items.length === 0} empty="Kayıtlı değişiklik yok." />
      <ol className={styles.rows}>
        {items.map((row, index) => (
          <li key={str(row.id) || String(index)}>
            <div><strong>{activityText(row, portfolio.currency, labels)}</strong><small>{[dateText(row.occurred_at, true), personName(row.actor), scope === "lineage" && str(row.portfolio_id) ? `#${str(row.portfolio_id)}` : ""].filter(Boolean).join(" · ")}</small></div>
          </li>
        ))}
      </ol>
      {cursor ? <button className="glass-btn-lite" type="button" disabled={busy} onClick={() => { void loadMore(); }}>{busy ? "Yükleniyor…" : "Daha eski kayıtlar"}</button> : null}
    </Block>
  );
}

function pageOf(payload: unknown): { items: DetailRow[]; cursor: string } {
  const data = isRow(payload) && isRow(payload.data) ? payload.data : {};
  return { items: rowList(data.items), cursor: yes(data.has_more) ? str(data.next_cursor) : "" };
}
