"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { officeCall } from "@/components/portal/office/api";
import { roleOf } from "@/components/portal/office/access";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { Choice, Pager, QueryInput, Section, SiteLink, Tabs, errorMessage, fieldStyle, stack, tap, wrap } from "@/components/portal/office/screens/p7/chrome";
import { ConfirmButton, EmptyState, PageFrame, useOffice } from "@/components/portal/office/ui";
import { ErrorNote, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { canSeeAllPortfolios, portfolioListPath } from "@/lib/portfolio-list";
import {
  CURRENCIES,
  PROJECT_FILTER_DEFAULTS,
  PROJECT_STAGES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  canWritePortfolioExtras,
  canWriteProject,
  httpUrlOrEmpty,
  idNameOptions,
  projectPayload,
  projectsPath,
  readAgencies,
  readCompanies,
  readLinkedPortfolios,
  readPageMeta,
  readProjectCard,
  readProjectForm,
  readProjects,
  type AgencyRow,
  type CompanyRow,
  type ProjectCard,
  type ProjectInput,
} from "@/lib/portfolio-extras-p7";
import { withLang } from "@/lib/portal-ux";

const TABS = [
  { id: "projects", label: "Projeler" },
  { id: "pool", label: "Proje Havuzu" },
  { id: "companies", label: "Firma Bilgileri" },
  { id: "agencies", label: "Acenteler" },
] as const;

const TAB_DEFAULTS = { tab: "projects" };
const TEXT_DEFAULTS = { q: "" };

const BLANK_PROJECT: ProjectInput = {
  name: "",
  subtitle: "",
  type: "konut",
  stage: "proje",
  minPrice: "",
  currency: "TRY",
  downPayment: "",
  months: "",
  cityId: "",
  districtId: "",
  address: "",
  companyId: "",
  agencyId: "",
  consultantId: "",
  description: "",
  inPool: false,
};

export function ProjectsScreen({ parts }: { parts: string[] }) {
  const id = parts[1] && /^\d+$/.test(parts[1]) ? parts[1] : "";
  if (id) return <ProjectDetail id={id} />;
  return <ProjectHome />;
}

function ProjectHome() {
  const { officeId, office, isAdmin, locale, notice } = useOffice();
  const canWrite = canWritePortfolioExtras(roleOf(office), isAdmin);
  const tabs = usePersistentFilters("office-p7-project-tab", TAB_DEFAULTS);
  const tab = TABS.some((item) => item.id === tabs.values.tab) ? tabs.values.tab : "projects";
  const filters = usePersistentFilters("office-p7-projects", PROJECT_FILTER_DEFAULTS);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");
  const signature = `${tab}:${JSON.stringify(filters.values)}`;
  useEffect(() => { setPage(1); }, [signature]);
  const pool = tab === "pool";
  const list = useOfficeList(tab === "projects" || tab === "pool" ? projectsPath(pool, filters.values, page) : "");
  const projects = readProjects(list.data);
  const meta = readPageMeta(list.data);
  const companies = useOfficeList(tab === "projects" || tab === "pool" ? "portfolio-extras/companies?per_page=100" : "");
  const cities = useOfficeList(tab === "projects" || tab === "pool" ? "locations/cities" : "");
  const districts = useOfficeList(filters.values.city_id ? `locations/districts?city_id=${filters.values.city_id}` : "");
  const editing = useOfficeList(editingId ? `portfolio-extras/projects/${editingId}` : "");
  const editForm = editingId ? readProjectForm(editing.data) : null;

  async function setStatus(id: string, status: "passive" | "archived") {
    setError("");
    try {
      await officeCall(`portfolio-extras/projects/${id}/status`, officeId, { method: "POST", body: { status } });
      notice(status === "passive" ? "Proje pasif yapıldı." : "Proje arşive eklendi.");
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Proje durumu güncellenemedi. Tekrar deneyin."));
    }
  }

  async function saveProject(input: ProjectInput, id: string) {
    const payload = projectPayload(input, id ? "update" : "create");
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setError("");
    try {
      await officeCall(id ? `portfolio-extras/projects/${id}` : "portfolio-extras/projects", officeId, { method: id ? "PUT" : "POST", body: payload.body });
      notice(id ? "Proje güncellendi." : "Proje kaydedildi.");
      setForm(false);
      setEditingId("");
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Proje kaydedilemedi. Alanları kontrol edip tekrar deneyin."));
    }
  }

  return (
    <PageFrame
      title="Projeler"
      description={canWrite ? "Ofis projeleri, havuz, firmalar ve acenteler." : "Projeleri görüntüleyebilirsiniz. Ekleme ve düzenleme yöneticiye aittir."}
      action={canWrite && tab === "projects" ? <button className="glass-btn" type="button" style={tap} onClick={() => { setEditingId(""); setForm((value) => !value); }}>Yeni Proje</button> : null}
    >
      <div style={stack}>
        <Tabs tabs={[...TABS]} current={tab} onChange={(next) => tabs.setValues({ tab: next })} />
        {error ? <ErrorNote message={error} /> : null}
        {tab === "projects" || tab === "pool" ? (
          <>
            <FilterBar filterKey="office-p7-projects" defaults={PROJECT_FILTER_DEFAULTS}>
              {() => (
                <div style={wrap}>
                  <QueryInput label="Ara" value={filters.values.q} onCommit={(q) => filters.setValues({ ...filters.values, q })} />
                  <Choice label="Tür" value={filters.values.type} options={PROJECT_TYPES} onChange={(type) => filters.setValues({ ...filters.values, type })} />
                  <Choice label="Aşama" value={filters.values.stage} options={PROJECT_STAGES} onChange={(stage) => filters.setValues({ ...filters.values, stage })} />
                  <Choice label="Durum" value={filters.values.status} options={PROJECT_STATUSES} allowEmpty={false} onChange={(status) => filters.setValues({ ...filters.values, status })} />
                  <Choice label="Firma" value={filters.values.company_id} options={idNameOptions(companies.data)} onChange={(company_id) => filters.setValues({ ...filters.values, company_id })} />
                  <Choice label="İl" value={filters.values.city_id} options={idNameOptions(cities.data)} onChange={(city_id) => filters.setValues({ ...filters.values, city_id, district_id: "" })} />
                  <Choice label="İlçe" value={filters.values.district_id} options={idNameOptions(districts.data)} onChange={(district_id) => filters.setValues({ ...filters.values, district_id })} />
                </div>
              )}
            </FilterBar>
            {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
            {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
            {!list.loading && !list.error && projects.length === 0 ? (
              <EmptyState message="Bu filtrede proje yok." hint={canWrite && tab === "projects" ? "Filtreleri temizleyin veya Yeni Proje ile ekleyin." : "Filtreleri temizleyip tekrar deneyin."} />
            ) : null}
            {canWrite && form && tab === "projects" ? <ProjectForm initial={BLANK_PROJECT} submitLabel="Kaydet" onCancel={() => setForm(false)} onSubmit={(input) => void saveProject(input, "")} /> : null}
            {editingId && editing.loading ? <p className="glass-muted">Proje formu yükleniyor</p> : null}
            {editingId && editing.error ? <ErrorNote message={editing.error} onRetry={editing.reload} /> : null}
            {editForm ? <ProjectForm initial={editForm} submitLabel="Kaydet" onCancel={() => setEditingId("")} onSubmit={(input) => void saveProject(input, editingId)} /> : null}
            <div style={stack}>
              {projects.map((project) => (
                <ProjectCardView
                  key={project.id}
                  project={project}
                  locale={locale}
                  writable={canWriteProject(roleOf(office), isAdmin, project.officeId, officeId, pool)}
                  onEdit={() => { setForm(false); setEditingId(project.id); }}
                  onPassive={() => void setStatus(project.id, "passive")}
                  onArchive={() => void setStatus(project.id, "archived")}
                />
              ))}
            </div>
            <Pager page={page} last={meta.last} total={meta.total} onPage={setPage} />
          </>
        ) : null}
        {tab === "companies" ? <Companies canWrite={canWrite} /> : null}
        {tab === "agencies" ? <Agencies canWrite={canWrite} /> : null}
      </div>
    </PageFrame>
  );
}

function ProjectCardView({
  project,
  locale,
  writable,
  onEdit,
  onPassive,
  onArchive,
}: {
  project: ProjectCard;
  locale: "tr" | "en" | "de";
  writable: boolean;
  onEdit: () => void;
  onPassive: () => void;
  onArchive: () => void;
}) {
  return (
    <article className="glass-card" style={stack}>
      <div style={wrap}>
        <h3 style={{ margin: 0 }}>{project.name}</h3>
        <span className="glass-muted">#{project.id}</span>
        {project.inPool ? <span className="glass-muted">Proje Havuzu</span> : null}
        <span className="glass-muted">{project.statusLabel}</span>
      </div>
      {project.subtitle ? <p style={{ margin: 0 }}>{project.subtitle}</p> : null}
      <p className="glass-muted" style={{ margin: 0 }}>
        {[project.typeLabel, project.stageLabel, project.minPrice ? `Min. Fiyat ${project.minPrice}` : "", project.place, project.company, project.consultant, project.payment].filter(Boolean).join(" · ")}
      </p>
      <div style={wrap}>
        <Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang(`/portal/office/projects/${project.id}`, locale)}>İncele</Link>
        {writable ? <button className="glass-btn-lite" type="button" style={tap} onClick={onEdit}>Düzenle</button> : null}
        {writable && project.status === "active" ? <button className="glass-btn-lite" type="button" style={tap} onClick={onPassive}>Pasif Yap</button> : null}
        {writable && project.status !== "archived" ? <ConfirmButton label="Arşive Ekle" message="Proje arşive alınır ve aktif listeden çıkar." onConfirm={onArchive} /> : null}
      </div>
    </article>
  );
}

function ProjectForm({ initial, submitLabel, onSubmit, onCancel }: { initial: ProjectInput; submitLabel: string; onSubmit: (input: ProjectInput) => void; onCancel: () => void }) {
  const [input, setInput] = useState(initial);
  const cities = useOfficeList("locations/cities");
  const districts = useOfficeList(/^\d+$/.test(input.cityId) ? `locations/districts?city_id=${input.cityId}` : "");
  const companies = useOfficeList("portfolio-extras/companies?per_page=100");
  const agencies = useOfficeList("portfolio-extras/agencies?per_page=100");
  const team = useOfficeList("team");
  function set<K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) {
    setInput((current) => ({ ...current, [key]: value }));
  }
  return (
    <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); onSubmit(input); }}>
      <h3 style={{ margin: 0 }}>{initial.name ? "Projeyi düzenle" : "Yeni Proje"}</h3>
      <input aria-label="Proje adı" placeholder="Proje adı" required style={fieldStyle} value={input.name} onChange={(event) => set("name", event.target.value)} />
      <input aria-label="Alt başlık" placeholder="Alt başlık" style={fieldStyle} value={input.subtitle} onChange={(event) => set("subtitle", event.target.value)} />
      <div style={wrap}>
        <Choice label="Tür" value={input.type} options={PROJECT_TYPES} allowEmpty={false} onChange={(type) => set("type", type)} />
        <Choice label="Aşama" value={input.stage} options={PROJECT_STAGES} allowEmpty={false} onChange={(stage) => set("stage", stage)} />
        <Choice label="Para birimi" value={input.currency} options={CURRENCIES} allowEmpty={false} onChange={(currency) => set("currency", currency)} />
      </div>
      <div style={wrap}>
        <input aria-label="Min. Fiyat" placeholder="Min. Fiyat" inputMode="decimal" style={fieldStyle} value={input.minPrice} onChange={(event) => set("minPrice", event.target.value)} />
        <input aria-label="Peşinat %" placeholder="Peşinat %" inputMode="decimal" style={fieldStyle} value={input.downPayment} onChange={(event) => set("downPayment", event.target.value)} />
        <input aria-label="Vade ay" placeholder="Vade ay" inputMode="numeric" style={fieldStyle} value={input.months} onChange={(event) => set("months", event.target.value)} />
      </div>
      <div style={wrap}>
        <Choice label="İl" value={input.cityId} options={idNameOptions(cities.data)} emptyLabel="Seçin" onChange={(cityId) => setInput((current) => ({ ...current, cityId, districtId: "" }))} />
        <Choice label="İlçe" value={input.districtId} options={idNameOptions(districts.data)} emptyLabel="Seçin" onChange={(districtId) => set("districtId", districtId)} />
      </div>
      <input aria-label="Adres notu" placeholder="Adres notu" style={fieldStyle} value={input.address} onChange={(event) => set("address", event.target.value)} />
      <div style={wrap}>
        <Choice label="Firma" value={input.companyId} options={idNameOptions(companies.data)} emptyLabel="Seçin" onChange={(companyId) => set("companyId", companyId)} />
        <Choice label="Acente" value={input.agencyId} options={idNameOptions(agencies.data)} emptyLabel="Seçin" onChange={(agencyId) => set("agencyId", agencyId)} />
        <Choice label="Danışman" value={input.consultantId} options={idNameOptions(team.data)} emptyLabel="Seçin" onChange={(consultantId) => set("consultantId", consultantId)} />
      </div>
      <textarea aria-label="Açıklama" placeholder="Açıklama" value={input.description} onChange={(event) => set("description", event.target.value)} />
      <label style={{ ...tap, display: "inline-flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" checked={input.inPool} onChange={(event) => set("inPool", event.target.checked)} />
        Proje Havuzu’nda yayınla
      </label>
      <div style={wrap}>
        <button className="glass-btn" type="submit" style={tap}>{submitLabel}</button>
        <button className="glass-btn-lite" type="button" style={tap} onClick={onCancel}>Vazgeç</button>
      </div>
    </form>
  );
}

function ProjectDetail({ id }: { id: string }) {
  const { officeId, office, isAdmin, locale, notice } = useOffice();
  const canWrite = canWritePortfolioExtras(roleOf(office), isAdmin);
  const project = useOfficeList(`portfolio-extras/projects/${id}`);
  const links = useOfficeList(`portfolio-extras/projects/${id}/portfolios`);
  const portfolios = useOfficeList(canWrite ? `${portfolioListPath(canSeeAllPortfolios(roleOf(office), office) ? "all" : "mine", 1)}&per_page=100` : "");
  const card = readProjectCard(project.data);
  const writable = card != null && canWrite && (card.officeId === "" || card.officeId === String(officeId));
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState("");
  const [portfolioId, setPortfolioId] = useState("");
  const [stage, setStage] = useState("");
  const [block, setBlock] = useState("");
  const [unit, setUnit] = useState("");
  const form = readProjectForm(project.data);
  const linked = readLinkedPortfolios(links.data);

  async function save(input: ProjectInput) {
    const payload = projectPayload(input, "update");
    if ("error" in payload) {
      setError(payload.error);
      return;
    }
    setError("");
    try {
      await officeCall(`portfolio-extras/projects/${id}`, officeId, { method: "PUT", body: payload.body });
      notice("Proje güncellendi.");
      setEdit(false);
      project.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Proje kaydedilemedi. Alanları kontrol edip tekrar deneyin."));
    }
  }

  async function setStatus(status: "passive" | "archived") {
    setError("");
    try {
      await officeCall(`portfolio-extras/projects/${id}/status`, officeId, { method: "POST", body: { status } });
      notice(status === "passive" ? "Proje pasif yapıldı." : "Proje arşive eklendi.");
      project.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Proje durumu güncellenemedi. Tekrar deneyin."));
    }
  }

  async function linkPortfolio() {
    if (!/^\d+$/.test(portfolioId)) {
      setError("Bağlanacak portföyü seçin.");
      return;
    }
    setError("");
    try {
      await officeCall(`portfolio-extras/projects/${id}/portfolios`, officeId, {
        method: "POST",
        body: { portfolio_id: Number(portfolioId), stage_label: stage.trim() || undefined, block: block.trim() || undefined, unit_no: unit.trim() || undefined },
      });
      notice("Portföy bağlandı.");
      setPortfolioId("");
      setStage("");
      setBlock("");
      setUnit("");
      links.reload();
      project.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Portföy bağlanamadı. Portföy bu ofiste mi kontrol edin."));
    }
  }

  async function unlink(portfolio: string) {
    setError("");
    try {
      await officeCall(`portfolio-extras/projects/${id}/portfolios/${portfolio}`, officeId, { method: "DELETE" });
      notice("Portföy bağlantısı kaldırıldı.");
      links.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Bağlantı kaldırılamadı. Tekrar deneyin."));
    }
  }

  return (
    <PageFrame
      title={card?.name || "Proje"}
      crumb={["Projeler", card?.name || `#${id}`]}
      action={<Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/projects", locale)}>Projelere dön</Link>}
    >
      <div style={stack}>
        {project.error ? <ErrorNote message={project.error} onRetry={project.reload} /> : null}
        {project.loading ? <p className="glass-muted">Yükleniyor</p> : null}
        {error ? <ErrorNote message={error} /> : null}
        {card ? (
          <p className="glass-muted" style={{ margin: 0 }}>
            #{card.id} · {card.typeLabel} · {card.stageLabel} · {card.statusLabel}
            {card.minPrice ? ` · Min. Fiyat ${card.minPrice}` : ""}
            {card.place ? ` · ${card.place}` : ""}
            {card.company ? ` · ${card.company}` : ""}
            {card.consultant ? ` · ${card.consultant}` : ""}
            {card.payment ? ` · ${card.payment}` : ""}
          </p>
        ) : null}
        {writable && card ? (
          <div style={wrap}>
            <button className="glass-btn-lite" type="button" style={tap} onClick={() => setEdit((value) => !value)}>Düzenle</button>
            {card.status === "active" ? <button className="glass-btn-lite" type="button" style={tap} onClick={() => void setStatus("passive")}>Pasif Yap</button> : null}
            {card.status !== "archived" ? <ConfirmButton label="Arşive Ekle" message="Proje arşive alınır ve aktif listeden çıkar." onConfirm={() => void setStatus("archived")} /> : null}
          </div>
        ) : null}
        {edit && form ? <ProjectForm initial={form} submitLabel="Kaydet" onCancel={() => setEdit(false)} onSubmit={(input) => void save(input)} /> : null}
        <Section title="Bağlı portföyler">
          {links.error ? <ErrorNote message={links.error} onRetry={links.reload} /> : null}
          {!links.loading && !links.error && linked.length === 0 ? <EmptyState message="Bu projeye bağlı portföy yok." hint={writable ? "Portföy Bağla ile etap, blok ve bölüm no ekleyin." : "Bağlantı eklemek yöneticiye aittir."} /> : null}
          {linked.length > 0 ? (
            <P11Table
              columns={["Portföy", "Etap", "Blok", "Bölüm no", "Fiyat", "Durum", "İşlem"]}
              rows={linked.map((row) => ({
                id: row.id,
                cells: [
                  row.title,
                  row.stage || "—",
                  row.block || "—",
                  row.unit || "—",
                  row.price || "—",
                  row.status || "—",
                  writable ? <ConfirmButton key={row.id} label="Kaldır" message="Portföy bu projeden ayrılır." onConfirm={() => void unlink(row.id)} /> : "—",
                ],
              }))}
            />
          ) : null}
          {writable ? (
            <form className="glass-form" style={stack} onSubmit={(event) => { event.preventDefault(); void linkPortfolio(); }}>
              <h3 style={{ margin: 0 }}>Portföy Bağla</h3>
              <Choice label="Portföy" value={portfolioId} options={idNameOptions(portfolios.data)} emptyLabel="Seçin" onChange={setPortfolioId} />
              <div style={wrap}>
                <input aria-label="Etap" placeholder="Etap" style={fieldStyle} value={stage} onChange={(event) => setStage(event.target.value)} />
                <input aria-label="Blok" placeholder="Blok" style={fieldStyle} value={block} onChange={(event) => setBlock(event.target.value)} />
                <input aria-label="Bölüm no" placeholder="Bölüm no" style={fieldStyle} value={unit} onChange={(event) => setUnit(event.target.value)} />
              </div>
              <button className="glass-btn" type="submit" style={tap}>Portföy Bağla</button>
            </form>
          ) : null}
        </Section>
      </div>
    </PageFrame>
  );
}

function Companies({ canWrite }: { canWrite: boolean }) {
  const { officeId, notice } = useOffice();
  const filters = usePersistentFilters("office-p7-companies", TEXT_DEFAULTS);
  const q = filters.values.q.trim();
  const list = useOfficeList(`portfolio-extras/companies?per_page=100${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const rows = readCompanies(list.data);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyRow | null>(null);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) return;
    const website = httpUrlOrEmpty(String(form.get("website") ?? ""));
    if (website == null) {
      setError("Website http veya https ile başlamalı.");
      return;
    }
    const body = { name, office_phone: String(form.get("office_phone") ?? "").trim(), website, email: String(form.get("email") ?? "").trim(), note: String(form.get("note") ?? "").trim() };
    setError("");
    try {
      await officeCall(id ? `portfolio-extras/companies/${id}` : "portfolio-extras/companies", officeId, { method: id ? "PUT" : "POST", body });
      notice(id ? "Firma güncellendi." : "Firma kaydedildi.");
      setOpen(false);
      setEditing(null);
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Firma kaydedilemedi. Tekrar deneyin."));
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await officeCall(`portfolio-extras/companies/${id}`, officeId, { method: "DELETE" });
      notice("Firma silindi.");
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Firma silinemedi. Bağlı proje varsa önce projeyi güncelleyin."));
    }
  }

  return (
    <div style={stack}>
      {canWrite ? <button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni Firma</button> : <p className="glass-muted">Firma eklemek ve düzenlemek yöneticiye aittir.</p>}
      <FilterBar filterKey="office-p7-companies" defaults={TEXT_DEFAULTS}>
        {() => <QueryInput label="Ara" value={filters.values.q} onCommit={(value) => filters.setValues({ q: value })} />}
      </FilterBar>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {open && canWrite ? <PartyForm title="Yeni Firma" onSubmit={(event) => void save(event, "")} /> : null}
      {editing && canWrite ? <PartyForm key={editing.id} title="Firmayı düzenle" company={editing} onSubmit={(event) => void save(event, editing.id)} /> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && !list.error && rows.length === 0 ? <EmptyState message="Firma yok." hint={canWrite ? "Yeni Firma ile ekleyin." : "Kayıt eklendiğinde burada görünür."} /> : null}
      {rows.length > 0 ? (
        <P11Table
          columns={["Foto", "Firma", "Ofis Telefonu", "Website", "İşlem"]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              row.logo ? <img key={row.id} alt="" src={row.logo} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: "var(--r-sm)" }} /> : "Foto yok",
              row.name,
              row.phone || "—",
              <SiteLink key={`${row.id}-site`} url={row.website} />,
              canWrite ? (
                <span key={`${row.id}-actions`} style={wrap}>
                  <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                  <ConfirmButton label="Sil" message="Firma silinir. Bağlı proje varsa işlem yapılmaz." onConfirm={() => void remove(row.id)} />
                </span>
              ) : "—",
            ],
          }))}
        />
      ) : null}
    </div>
  );
}

function Agencies({ canWrite }: { canWrite: boolean }) {
  const { officeId, notice } = useOffice();
  const filters = usePersistentFilters("office-p7-agencies", TEXT_DEFAULTS);
  const q = filters.values.q.trim();
  const list = useOfficeList(`portfolio-extras/agencies?per_page=100${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const rows = readAgencies(list.data);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AgencyRow | null>(null);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) return;
    const website = httpUrlOrEmpty(String(form.get("website") ?? ""));
    if (website == null) {
      setError("Website http veya https ile başlamalı.");
      return;
    }
    const body = {
      name,
      contact_person: String(form.get("contact_person") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      website,
      note: String(form.get("note") ?? "").trim(),
    };
    setError("");
    try {
      await officeCall(id ? `portfolio-extras/agencies/${id}` : "portfolio-extras/agencies", officeId, { method: id ? "PUT" : "POST", body });
      notice(id ? "Acente güncellendi." : "Acente kaydedildi.");
      setOpen(false);
      setEditing(null);
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Acente kaydedilemedi. Tekrar deneyin."));
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await officeCall(`portfolio-extras/agencies/${id}`, officeId, { method: "DELETE" });
      notice("Acente silindi.");
      list.reload();
    } catch (caught) {
      setError(errorMessage(caught, "Acente silinemedi. Bağlı proje varsa önce projeyi güncelleyin."));
    }
  }

  return (
    <div style={stack}>
      {canWrite ? <button className="glass-btn" type="button" style={tap} onClick={() => { setEditing(null); setOpen((value) => !value); }}>Yeni Acente</button> : <p className="glass-muted">Acente eklemek ve düzenlemek yöneticiye aittir.</p>}
      <FilterBar filterKey="office-p7-agencies" defaults={TEXT_DEFAULTS}>
        {() => <QueryInput label="Ara" value={filters.values.q} onCommit={(value) => filters.setValues({ q: value })} />}
      </FilterBar>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {open && canWrite ? <AgencyForm title="Yeni Acente" onSubmit={(event) => void save(event, "")} /> : null}
      {editing && canWrite ? <AgencyForm key={editing.id} title="Acenteyi düzenle" agency={editing} onSubmit={(event) => void save(event, editing.id)} /> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && !list.error && rows.length === 0 ? <EmptyState message="Acente yok." hint={canWrite ? "Yeni Acente ile ekleyin." : "Kayıt eklendiğinde burada görünür."} /> : null}
      {rows.length > 0 ? (
        <P11Table
          columns={["Firma", "Yetkili", "Telefon", "Email", "Website", "İşlem"]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              row.name,
              row.contact || "—",
              row.phone || "—",
              row.email || "—",
              <SiteLink key={`${row.id}-site`} url={row.website} />,
              canWrite ? (
                <span key={`${row.id}-actions`} style={wrap}>
                  <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setOpen(false); setEditing(row); }}>Düzenle</button>
                  <ConfirmButton label="Sil" message="Acente silinir. Bağlı proje varsa işlem yapılmaz." onConfirm={() => void remove(row.id)} />
                </span>
              ) : "—",
            ],
          }))}
        />
      ) : null}
    </div>
  );
}

function PartyForm({ title, company, onSubmit }: { title: string; company?: CompanyRow; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <form className="glass-form" style={stack} onSubmit={onSubmit}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      <input name="name" aria-label="Firma" placeholder="Firma" required defaultValue={company?.name} style={fieldStyle} />
      <input name="office_phone" aria-label="Ofis Telefonu" placeholder="Ofis Telefonu" defaultValue={company?.phone} style={fieldStyle} />
      <input name="website" aria-label="Website" placeholder="Website" defaultValue={company?.website} style={fieldStyle} />
      <input name="email" aria-label="E-posta" placeholder="E-posta" defaultValue={company?.email} style={fieldStyle} />
      <textarea name="note" aria-label="Not" placeholder="Not" defaultValue={company?.note} />
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}

function AgencyForm({ title, agency, onSubmit }: { title: string; agency?: AgencyRow; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <form className="glass-form" style={stack} onSubmit={onSubmit}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      <input name="name" aria-label="Firma" placeholder="Firma" required defaultValue={agency?.name} style={fieldStyle} />
      <input name="contact_person" aria-label="Yetkili" placeholder="Yetkili" defaultValue={agency?.contact} style={fieldStyle} />
      <input name="phone" aria-label="Telefon" placeholder="Telefon" defaultValue={agency?.phone} style={fieldStyle} />
      <input name="email" aria-label="Email" placeholder="Email" defaultValue={agency?.email} style={fieldStyle} />
      <input name="website" aria-label="Website" placeholder="Website" defaultValue={agency?.website} style={fieldStyle} />
      <textarea name="note" aria-label="Not" placeholder="Not" defaultValue={agency?.note} />
      <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
    </form>
  );
}
