"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { roleOf } from "@/components/portal/office/access";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { Choice, Section, Tabs, errorMessage, fieldStyle, stack, tap, wrap } from "@/components/portal/office/screens/p7/chrome";
import { ConfirmButton, EmptyState, PageFrame, useOffice } from "@/components/portal/office/ui";
import { ErrorNote } from "@/components/portal/common";
import { canSeeAllPortfolios, portfolioListPath } from "@/lib/portfolio-list";
import {
  COMPETITOR_SOURCES,
  CURRENCIES,
  MARKETING_CHANNELS,
  applyCreatedTitles,
  applyResultText,
  blockedEditorRows,
  canWritePortfolioExtras,
  competitorPayload,
  formatRpaSummary,
  idNameOptions,
  marketingPayload,
  readBlockedUsers,
  readCompetitors,
  readMarketing,
  readRpaSummary,
  readTemplateTasks,
  readTemplates,
  templatePayload,
  type CompetitorRow,
  type MarketingRow,
  type TaskTemplate,
} from "@/lib/portfolio-extras-p7";
import { withLang } from "@/lib/portal-ux";

const TABS = [
  { id: "portfolio", label: "Portföy" },
  { id: "templates", label: "Tanımlı Görevler" },
];

export function PortfolioTasksScreen() {
  const { officeId, office, isAdmin, locale, notice } = useOffice();
  const canWrite = canWritePortfolioExtras(roleOf(office), isAdmin);
  const search = useSearchParams();
  const linked = search.get("portfolio") ?? "";
  const [tab, setTab] = useState("portfolio");
  const [portfolioId, setPortfolioId] = useState(/^\d+$/.test(linked) ? linked : "");
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [created, setCreated] = useState<string[]>([]);
  const seeAll = canSeeAllPortfolios(roleOf(office), office);
  const portfolios = useOfficeList(`${portfolioListPath(seeAll ? "all" : "mine", 1)}&per_page=100`);
  const ready = /^\d+$/.test(portfolioId);
  const templateTasks = useOfficeList(ready ? `portfolio-extras/portfolios/${portfolioId}/template-tasks` : "");
  const plan = useOfficeList(ready ? `portfolio-extras/portfolios/${portfolioId}/marketing-plan` : "");
  const rivals = useOfficeList(ready ? `portfolio-extras/portfolios/${portfolioId}/competitor-analysis` : "");
  const blocked = useOfficeList(ready ? `portfolio-extras/portfolios/${portfolioId}/blocked-users` : "");
  const templates = useOfficeList("portfolio-extras/task-templates");
  const options = idNameOptions(portfolios.data);
  const picker = !portfolioId || options.some((item) => item.id === portfolioId) ? options : [{ id: portfolioId, label: `Portföy ${portfolioId}` }, ...options];

  useEffect(() => {
    if (/^\d+$/.test(linked)) setPortfolioId(linked);
  }, [linked]);

  useEffect(() => {
    setResult("");
    setCreated([]);
    setError("");
  }, [portfolioId]);

  async function apply() {
    if (!ready) return;
    setError("");
    try {
      const payload = await officeCall(`portfolio-extras/portfolios/${portfolioId}/apply-task-templates`, officeId, { method: "POST", body: {} });
      setResult(applyResultText(payload));
      setCreated(applyCreatedTitles(payload));
      notice("Standart görevler uygulandı.");
      templateTasks.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Standart görevler uygulanamadı. Bu portföyü düzenleme yetkinizi kontrol edin."));
    }
  }

  return (
    <PageFrame title="Portföy Görevleri" description="Standart görevler, pazarlama planı ve rakip analizi.">
      <div style={stack}>
        <Tabs tabs={TABS} current={tab} onChange={setTab} />
        {error ? <ErrorNote message={error} /> : null}
        {tab === "templates" ? (
          <Templates
            canWrite={canWrite}
            payload={templates.data}
            errorText={templates.error}
            loading={templates.loading}
            onRetry={templates.reload}
            onError={setError}
            onSaved={() => { notice("Görev tanımları güncellendi."); templates.reload(); }}
          />
        ) : (
          <>
            <div style={wrap}>
              <Choice label="Portföy" value={portfolioId} options={picker} emptyLabel="Seçin" onChange={setPortfolioId} />
              <label style={{ display: "grid", gap: 4, flex: "1 1 8rem" }}>
                <span>Portföy no</span>
                <input aria-label="Portföy no" inputMode="numeric" placeholder="Portföy no" style={fieldStyle} value={portfolioId} onChange={(event) => setPortfolioId(event.target.value.replace(/\D/g, ""))} />
              </label>
            </div>
            {ready ? <ConfirmButton label="Standart görevleri uygula" message="Aktif standart görevler bu portföye yazılır. Aynı açık görev varsa atlanır." onConfirm={() => void apply()} /> : <p className="glass-muted">Önce bir portföy seçin, sonra standart görevleri uygulayın.</p>}
            {result ? <p className="glass-notice">{result}</p> : null}
            {created.length > 0 ? <ul>{created.map((title, index) => <li key={`${index}-${title}`}>{title}</li>)}</ul> : null}
            {ready ? (
              <>
                <Section title="Şablon görevleri" action={<Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/tasks", locale)}>Görevler</Link>}>
                  {templateTasks.error ? <ErrorNote message={templateTasks.error} onRetry={templateTasks.reload} /> : null}
                  {templateTasks.loading ? <p className="glass-muted">Yükleniyor</p> : null}
                  {!templateTasks.loading && !templateTasks.error && readTemplateTasks(templateTasks.data).length === 0 ? <EmptyState message="Bu portföyde şablon görevi yok." hint="Standart görevleri uygula ile aktif tanımları yazın." /> : null}
                  {readTemplateTasks(templateTasks.data).length > 0 ? (
                    <P11Table
                      columns={["Görev", "Son tarih", "Gün", "Adet", "Zorunlu", "Durum"]}
                      rows={readTemplateTasks(templateTasks.data).map((row) => ({
                        id: row.id,
                        cells: [row.title, row.due || "—", row.days || "—", row.quantity, row.required ? <strong key={row.id} style={{ color: "var(--ux-red)" }}>Zorunlu</strong> : "—", row.status || "—"],
                      }))}
                    />
                  ) : null}
                </Section>
                <MarketingPlan portfolioId={portfolioId} payload={plan.data} errorText={plan.error} loading={plan.loading} onRetry={plan.reload} onError={setError} onSaved={() => { notice("Pazarlama planı güncellendi."); plan.reload(); }} />
                <CompetitorPlan portfolioId={portfolioId} payload={rivals.data} errorText={rivals.error} loading={rivals.loading} onRetry={rivals.reload} onError={setError} onSaved={() => { notice("Rakip analizi güncellendi."); rivals.reload(); }} />
                <BlockedUsers portfolioId={portfolioId} payload={blocked.data} errorText={blocked.error} loading={blocked.loading} onRetry={blocked.reload} onError={setError} onSaved={() => { notice("Engelli kullanıcılar kaydedildi."); blocked.reload(); }} />
              </>
            ) : null}
          </>
        )}
      </div>
    </PageFrame>
  );
}

function Templates({
  canWrite,
  payload,
  errorText,
  loading,
  onRetry,
  onError,
  onSaved,
}: {
  canWrite: boolean;
  payload: unknown;
  errorText: string;
  loading: boolean;
  onRetry: () => void;
  onError: (message: string) => void;
  onSaved: () => void;
}) {
  const { officeId } = useOffice();
  const rows = readTemplates(payload);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TaskTemplate | null>(null);

  async function save(input: { title: string; days: string; quantity: string; required: boolean; active: boolean }, id: string) {
    const body = templatePayload(input);
    if ("error" in body) {
      onError(body.error);
      return;
    }
    onError("");
    try {
      await officeCall(id ? `portfolio-extras/task-templates/${id}` : "portfolio-extras/task-templates", officeId, { method: id ? "PUT" : "POST", body: body.body });
      setOpen(false);
      setEditing(null);
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Görev tanımı kaydedilemedi. Alanları kontrol edin."));
    }
  }

  async function toggle(row: TaskTemplate) {
    const body = templatePayload({ title: row.title, days: row.days, quantity: row.quantity, required: row.required, active: !row.active });
    if ("error" in body) {
      onError(body.error);
      return;
    }
    onError("");
    try {
      await officeCall(`portfolio-extras/task-templates/${row.id}`, officeId, { method: "PUT", body: body.body });
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Görev tanımı güncellenemedi. Tekrar deneyin."));
    }
  }

  async function remove(id: string) {
    onError("");
    try {
      await officeCall(`portfolio-extras/task-templates/${id}`, officeId, { method: "DELETE" });
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Görev tanımı silinemedi. Tekrar deneyin."));
    }
  }

  return (
    <Section title="Tanımlı Görevler" action={canWrite ? <button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni görev</button> : null}>
      <p className="glass-muted">Aktif kayıtlar «Kullanacağınız Görevler» listesidir. Standart görevleri uygula yalnız bunları yazar.</p>
      {!canWrite ? <p className="glass-muted">Görev tanımı eklemek ve değiştirmek yöneticiye aittir.</p> : null}
      {errorText ? <ErrorNote message={errorText} onRetry={onRetry} /> : null}
      {open && canWrite ? <TemplateForm onSubmit={(input) => void save(input, "")} /> : null}
      {editing && canWrite ? <TemplateForm key={editing.id} initial={editing} onSubmit={(input) => void save(input, editing.id)} /> : null}
      {loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!loading && !errorText && rows.length === 0 ? <EmptyState message="Tanımlı görev yok." hint={canWrite ? "Yeni görev ile ekleyin. Ofiste tanım yoksa liste ilk okumada standart görevlerle dolar." : "Yönetici tanım eklediğinde burada görünür."} /> : null}
      {rows.length > 0 ? (
        <P11Table
          columns={["Görev", "Gün", "Adet", "Zorunlu", "Durum", "İşlem"]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              row.title,
              row.days,
              row.quantity,
              row.required ? "Zorunlu" : "—",
              row.active ? "Kullanacağınız Görevler" : "Pasif",
              canWrite ? (
                <span key={`${row.id}-actions`} style={wrap}>
                  <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                  <button className="glass-btn-lite" type="button" style={tap} onClick={() => void toggle(row)}>{row.active ? "Pasif Yap" : "Aktif Yap"}</button>
                  <ConfirmButton label="Sil" message="Görev tanımı silinir. Yazılmış portföy görevleri durur." onConfirm={() => void remove(row.id)} />
                </span>
              ) : "—",
            ],
          }))}
        />
      ) : null}
    </Section>
  );
}

function TemplateForm({ initial, onSubmit }: { initial?: TaskTemplate; onSubmit: (input: { title: string; days: string; quantity: string; required: boolean; active: boolean }) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [days, setDays] = useState(initial?.days ?? "1");
  const [quantity, setQuantity] = useState(initial?.quantity ?? "1");
  const [required, setRequired] = useState(initial?.required ?? false);
  const [active, setActive] = useState(initial?.active ?? true);
  return (
    <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); onSubmit({ title, days, quantity, required, active }); }}>
      <h3 style={{ margin: 0 }}>{initial ? "Görevi düzenle" : "Yeni görev"}</h3>
      <input aria-label="Görev" placeholder="Görev" required maxLength={120} style={fieldStyle} value={title} onChange={(event) => setTitle(event.target.value)} />
      <div style={wrap}>
        <input aria-label="Gün" placeholder="Gün" inputMode="numeric" required style={fieldStyle} value={days} onChange={(event) => setDays(event.target.value)} />
        <input aria-label="Adet" placeholder="Adet" inputMode="numeric" required style={fieldStyle} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </div>
      <label style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} /> Zorunlu</label>
      <label style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 8 }}><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Kullanacağınız Görevler</label>
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}

function MarketingPlan({
  portfolioId,
  payload,
  errorText,
  loading,
  onRetry,
  onError,
  onSaved,
}: {
  portfolioId: string;
  payload: unknown;
  errorText: string;
  loading: boolean;
  onRetry: () => void;
  onError: (message: string) => void;
  onSaved: () => void;
}) {
  const { officeId } = useOffice();
  const rows = readMarketing(payload);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingRow | null>(null);

  async function save(input: { action: string; channel: string; planned: string; done: string; budget: string; note: string }, id: string) {
    const body = marketingPayload(input);
    if ("error" in body) {
      onError(body.error);
      return;
    }
    onError("");
    try {
      await officeCall(id ? `portfolio-extras/portfolios/${portfolioId}/marketing-plan/${id}` : `portfolio-extras/portfolios/${portfolioId}/marketing-plan`, officeId, { method: id ? "PUT" : "POST", body: body.body });
      setOpen(false);
      setEditing(null);
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Pazarlama hareketi kaydedilemedi. Tekrar deneyin."));
    }
  }

  async function remove(id: string) {
    onError("");
    try {
      await officeCall(`portfolio-extras/portfolios/${portfolioId}/marketing-plan/${id}`, officeId, { method: "DELETE" });
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Pazarlama hareketi silinemedi. Tekrar deneyin."));
    }
  }

  return (
    <Section title="Pazarlama Hareket Planı" action={<button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni hareket</button>}>
      {errorText ? <ErrorNote message={errorText} onRetry={onRetry} /> : null}
      {open ? <MarketingForm onSubmit={(input) => void save(input, "")} /> : null}
      {editing ? <MarketingForm key={editing.id} initial={editing} onSubmit={(input) => void save(input, editing.id)} /> : null}
      {loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!loading && !errorText && rows.length === 0 ? <EmptyState message="Pazarlama hareketi yok." hint="Yeni hareket ile plan satırı ekleyin." /> : null}
      {rows.length > 0 ? (
        <P11Table
          columns={["Hareket", "Kanal", "Plan", "Bitti", "Bütçe", "Not", "Yazan", "İşlem"]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              row.action,
              row.channelLabel,
              row.planned || "—",
              row.done || "—",
              row.budget || "—",
              row.note || "—",
              row.author || "—",
              <span key={`${row.id}-actions`} style={wrap}>
                <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                <ConfirmButton label="Sil" message="Pazarlama hareketi silinir." onConfirm={() => void remove(row.id)} />
              </span>,
            ],
          }))}
        />
      ) : null}
    </Section>
  );
}

function MarketingForm({ initial, onSubmit }: { initial?: MarketingRow; onSubmit: (input: { action: string; channel: string; planned: string; done: string; budget: string; note: string }) => void }) {
  const [action, setAction] = useState(initial?.action ?? "");
  const [channel, setChannel] = useState(initial?.channel || "portal");
  const [planned, setPlanned] = useState(initial?.planned ?? "");
  const [done, setDone] = useState(initial?.done ?? "");
  const [budget, setBudget] = useState(initial?.budget ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  return (
    <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); onSubmit({ action, channel, planned, done, budget, note }); }}>
      <input aria-label="Hareket" placeholder="Hareket" required style={fieldStyle} value={action} onChange={(event) => setAction(event.target.value)} />
      <Choice label="Kanal" value={channel} options={MARKETING_CHANNELS} allowEmpty={false} onChange={setChannel} />
      <div style={wrap}>
        <input aria-label="Plan tarihi" type="date" required style={fieldStyle} value={planned} onChange={(event) => setPlanned(event.target.value)} />
        <input aria-label="Bitiş tarihi" type="date" style={fieldStyle} value={done} onChange={(event) => setDone(event.target.value)} />
        <input aria-label="Bütçe" placeholder="Bütçe" inputMode="decimal" style={fieldStyle} value={budget} onChange={(event) => setBudget(event.target.value)} />
      </div>
      <textarea aria-label="Not" placeholder="Not" value={note} onChange={(event) => setNote(event.target.value)} />
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}

function CompetitorPlan({
  portfolioId,
  payload,
  errorText,
  loading,
  onRetry,
  onError,
  onSaved,
}: {
  portfolioId: string;
  payload: unknown;
  errorText: string;
  loading: boolean;
  onRetry: () => void;
  onError: (message: string) => void;
  onSaved: () => void;
}) {
  const { officeId } = useOffice();
  const rows = readCompetitors(payload);
  const summary = formatRpaSummary(readRpaSummary(payload));
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CompetitorRow | null>(null);

  async function save(input: { title: string; source: string; url: string; price: string; currency: string; area: string; rooms: string; distance: string; note: string }, id: string) {
    const body = competitorPayload(input);
    if ("error" in body) {
      onError(body.error);
      return;
    }
    onError("");
    try {
      await officeCall(id ? `portfolio-extras/portfolios/${portfolioId}/competitor-analysis/${id}` : `portfolio-extras/portfolios/${portfolioId}/competitor-analysis`, officeId, { method: id ? "PUT" : "POST", body: body.body });
      setOpen(false);
      setEditing(null);
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Rakip kaydı kaydedilemedi. Adres ve fiyatı kontrol edin."));
    }
  }

  async function remove(id: string) {
    onError("");
    try {
      await officeCall(`portfolio-extras/portfolios/${portfolioId}/competitor-analysis/${id}`, officeId, { method: "DELETE" });
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Rakip kaydı silinemedi. Tekrar deneyin."));
    }
  }

  return (
    <Section title="Rakip Piyasa Analizi" action={<button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni rakip</button>}>
      {!loading && !errorText ? <p className="glass-notice">{summary}</p> : null}
      {errorText ? <ErrorNote message={errorText} onRetry={onRetry} /> : null}
      {open ? <CompetitorForm onSubmit={(input) => void save(input, "")} /> : null}
      {editing ? <CompetitorForm key={editing.id} initial={editing} onSubmit={(input) => void save(input, editing.id)} /> : null}
      {loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!loading && !errorText && rows.length === 0 ? <EmptyState message="Rakip kaydı yok." hint="Yeni rakip ile ilan ekleyin. Özet ortalama, en düşük ve en yüksek fiyatı kendi fiyatla karşılaştırır." /> : null}
      {rows.length > 0 ? (
        <P11Table
          columns={["İlan", "Kaynak", "Fiyat", "M2", "Oda", "Mesafe", "İşlem"]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              /^https?:\/\//i.test(row.url) ? <a key={row.id} href={row.url} target="_blank" rel="noreferrer">{row.title}</a> : row.title,
              row.sourceLabel,
              row.price || "—",
              row.area || "—",
              row.rooms || "—",
              row.distance || "—",
              <span key={`${row.id}-actions`} style={wrap}>
                <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                <ConfirmButton label="Sil" message="Rakip kaydı silinir." onConfirm={() => void remove(row.id)} />
              </span>,
            ],
          }))}
        />
      ) : null}
    </Section>
  );
}

function CompetitorForm({ initial, onSubmit }: { initial?: CompetitorRow; onSubmit: (input: { title: string; source: string; url: string; price: string; currency: string; area: string; rooms: string; distance: string; note: string }) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [source, setSource] = useState(initial?.source || "sahibinden");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [price, setPrice] = useState(initial?.rawPrice ?? "");
  const [currency, setCurrency] = useState(initial?.currency || "TRY");
  const [area, setArea] = useState(initial?.area ?? "");
  const [rooms, setRooms] = useState(initial?.rooms ?? "");
  const [distance, setDistance] = useState(initial?.distance ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  return (
    <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); onSubmit({ title, source, url, price, currency, area, rooms, distance, note }); }}>
      <input aria-label="Başlık" placeholder="Başlık" required style={fieldStyle} value={title} onChange={(event) => setTitle(event.target.value)} />
      <div style={wrap}>
        <Choice label="Kaynak" value={source} options={COMPETITOR_SOURCES} allowEmpty={false} onChange={setSource} />
        <Choice label="Para birimi" value={currency} options={CURRENCIES} allowEmpty={false} onChange={setCurrency} />
      </div>
      <input aria-label="Adres" placeholder="https://example.com" style={fieldStyle} value={url} onChange={(event) => setUrl(event.target.value)} />
      <div style={wrap}>
        <input aria-label="Fiyat" placeholder="Fiyat" inputMode="decimal" required style={fieldStyle} value={price} onChange={(event) => setPrice(event.target.value)} />
        <input aria-label="M2" placeholder="M2" inputMode="decimal" style={fieldStyle} value={area} onChange={(event) => setArea(event.target.value)} />
        <input aria-label="Oda" placeholder="Oda" inputMode="numeric" style={fieldStyle} value={rooms} onChange={(event) => setRooms(event.target.value)} />
        <input aria-label="Mesafe m" placeholder="Mesafe m" inputMode="numeric" style={fieldStyle} value={distance} onChange={(event) => setDistance(event.target.value)} />
      </div>
      <textarea aria-label="Not" placeholder="Not" value={note} onChange={(event) => setNote(event.target.value)} />
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}

function BlockedUsers({
  portfolioId,
  payload,
  errorText,
  loading,
  onRetry,
  onError,
  onSaved,
}: {
  portfolioId: string;
  payload: unknown;
  errorText: string;
  loading: boolean;
  onRetry: () => void;
  onError: (message: string) => void;
  onSaved: () => void;
}) {
  const { officeId } = useOffice();
  const data = readBlockedUsers(payload);
  const people = blockedEditorRows(data.blocked, data.candidates);
  const blockedKey = data.blocked.map((person) => person.id).join(",");
  const [chosen, setChosen] = useState<string[]>([]);

  useEffect(() => {
    setChosen(blockedKey ? blockedKey.split(",") : []);
  }, [blockedKey, portfolioId]);

  async function save() {
    onError("");
    try {
      await officeCall(`portfolio-extras/portfolios/${portfolioId}/blocked-users`, officeId, {
        method: "PUT",
        body: { user_ids: chosen.flatMap((id) => (/^\d+$/.test(id) ? [Number(id)] : [])) },
      });
      onSaved();
    } catch (caught) {
      onError(errorMessage(caught, "Engelli kullanıcılar kaydedilemedi. Yetkinizi kontrol edin."));
    }
  }

  return (
    <Section title="Portföyü Görmesi Engellenen Kullanıcılar">
      {errorText ? <ErrorNote message={errorText} onRetry={onRetry} /> : null}
      {loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!loading && !errorText && people.length === 0 ? <EmptyState message="Engellenebilecek ofis kullanıcısı yok." hint="Portföy sahibi ve siz bu listede yer almazsınız." /> : null}
      {people.length > 0 ? (
        <div style={stack}>
          {people.map((person) => (
            <label key={person.id} style={{ ...tap, display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={chosen.includes(person.id)}
                onChange={() => setChosen((current) => current.includes(person.id) ? current.filter((id) => id !== person.id) : [...current, person.id])}
              />
              {person.name}
            </label>
          ))}
          <button className="glass-btn" type="button" style={tap} onClick={() => void save()}>Kaydet</button>
        </div>
      ) : null}
    </Section>
  );
}
