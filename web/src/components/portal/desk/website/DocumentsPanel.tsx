"use client";

import { useEffect, useState } from "react";

import { usePersistentFilters } from "@/components/portal/common/FilterBar";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import { DOCUMENT_ROLES } from "@/lib/desk-website";

import { downloadP5, failureText, itemsOf, p5, p5Form, textOf } from "./api";

const DEFAULTS = { category: "", locale: "", web: "", q: "" };

export function DocumentsPanel({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const filters = usePersistentFilters("p5-gm-dosyalar", DEFAULTS);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [categories, setCategories] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (filters.values.category) params.set("category_id", filters.values.category);
    if (filters.values.locale) params.set("locale", filters.values.locale);
    if (filters.values.web) params.set("show_on_website", filters.values.web);
    if (filters.values.q) params.set("q", filters.values.q);
    const query = params.toString();
    void p5(`hq/site/documents${query ? `?${query}` : ""}`).then((response) => {
      if (cancelled) return;
      if (!response.ok) {
        setRows([]);
        setError(failureText(response.status, response.body));
        return;
      }
      setError("");
      setRows(itemsOf(response.body));
    });
    void p5("hq/site/document-categories").then((response) => {
      if (!cancelled && response.ok) setCategories(itemsOf(response.body));
    });
    return () => {
      cancelled = true;
    };
  }, [filters.values, reload]);

  return (
    <div>
      <section className="sk-filter" aria-label="Filtrele">
        <h2 className="sk-filter-title">Filtrele</h2>
        <div className="sk-filter-fields">
          <label>Kategori<select value={filters.values.category} onChange={(event) => filters.setValues({ ...filters.values, category: event.target.value })}><option value="">Tümü</option>{categories.map((category) => <option key={textOf(category, "id")} value={textOf(category, "id")}>{textOf(category, "name")}</option>)}</select></label>
          <label>Dil<select value={filters.values.locale} onChange={(event) => filters.setValues({ ...filters.values, locale: event.target.value })}><option value="">Tümü</option><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
          <label>Web&apos;de göster<select value={filters.values.web} onChange={(event) => filters.setValues({ ...filters.values, web: event.target.value })}><option value="">Tümü</option><option value="1">Evet</option><option value="0">Hayır</option></select></label>
          <label>Ara<input value={filters.values.q} onChange={(event) => filters.setValues({ ...filters.values, q: event.target.value })} /></label>
        </div>
      </section>
      <div className="web-row">
        <button className="glass-btn" type="button" onClick={() => setCreating(true)}>Yeni Dosya</button>
        <button className="glass-btn-lite" type="button" onClick={() => setCategoriesOpen(true)}>Kategoriler</button>
      </div>
      {rows === null ? <Skeleton label="Yükleniyor" /> : null}
      {error ? <p role="alert">{error}</p> : null}
      {rows && rows.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      <table className="ux-table">
        <tbody>
          {(rows ?? []).map((row) => (
            <tr key={textOf(row, "id")}>
              <td data-label="Başlık">{textOf(row, "title")}</td>
              <td data-label="Kategori">{textOf(row, "category_name")}</td>
              <td data-label="Tarih">{textOf(row, "document_date")}</td>
              <td data-label="Dil">{textOf(row, "locale")}</td>
              <td data-label="İndir"><button className="glass-btn-lite" type="button" onClick={() => void downloadP5(`hq/site/documents/${textOf(row, "id")}/download`, "dosya").then((message) => { if (message) setError(message); })}>İndir</button></td>
              <td data-label="Düzenle"><button className="glass-btn-lite" type="button" onClick={() => setEditing(row)}>Düzenle</button></td>
              <td data-label="Sil"><button className="glass-btn-lite" type="button" onClick={() => setPendingId(textOf(row, "id"))}>Sil</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {creating ? <FileForm categories={categories} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); setReload((value) => value + 1); }} /> : null}
      {editing ? <MetaForm row={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setReload((value) => value + 1); }} /> : null}
      {categoriesOpen ? (
        <CategoryDialog
          categories={categories}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setCategoriesOpen(false)}
          onChanged={() => setReload((value) => value + 1)}
        />
      ) : null}
      <ConfirmDialog
        open={pendingId !== null}
        title="Dosya silinsin mi?"
        message="Dosya silinsin mi?"
        confirmLabel="Sil"
        onCancel={() => setPendingId(null)}
        onConfirm={() => {
          const id = pendingId;
          setPendingId(null);
          if (id) void remove(id);
        }}
      />
    </div>
  );

  async function remove(id: string) {
    const response = await p5(`hq/site/documents/${id}`, { method: "DELETE" });
    if (!response.ok) setError(failureText(response.status, response.body));
    else setReload((value) => value + 1);
  }
}

function FileForm({ categories, onClose, onSaved }: { categories: Record<string, unknown>[]; onClose: () => void; onSaved: () => void }) {
  const [roles, setRoles] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("roles", JSON.stringify(roles));
    form.set("show_on_website", form.get("show_on_website") ? "1" : "0");
    const response = await p5Form("hq/site/documents", form);
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }

  return (
    <form className="web-sheet" onSubmit={(event) => void save(event)}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-grid">
        <label>Dosya<input name="file" type="file" required /></label>
        <label>Başlık<input name="title" required /></label>
        <label>Kategori<select name="category_id" defaultValue=""><option value="">Seçiniz</option>{categories.map((category) => <option key={textOf(category, "id")} value={textOf(category, "id")}>{textOf(category, "name")}</option>)}</select></label>
        <label>Tarih<input name="document_date" type="date" /></label>
        <label>Dil<select name="locale" defaultValue="tr"><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
        <RoleFields roles={roles} setRoles={setRoles} />
        <label>Web&apos;de göster<input name="show_on_website" type="checkbox" /></label>
      </div>
      <div className="web-row">
        <button className="glass-btn" type="submit">Kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}

function MetaForm({
  row,
  categories,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  categories: Record<string, unknown>[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const initial = Array.isArray(row.roles) ? row.roles.filter((role): role is string => typeof role === "string") : [];
  const [roles, setRoles] = useState<string[]>(initial);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await p5(`hq/site/documents/${textOf(row, "id")}`, {
      method: "PUT",
      body: {
        title: String(form.get("title") ?? ""),
        category_id: form.get("category_id") ? Number(form.get("category_id")) : null,
        document_date: String(form.get("document_date") ?? "") || null,
        locale: String(form.get("locale") ?? "tr"),
        show_on_website: form.get("show_on_website") === "on",
        roles,
      },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    onSaved();
  }

  return (
    <form className="web-sheet" onSubmit={(event) => void save(event)}>
      {error ? <p role="alert">{error}</p> : null}
      <div className="web-grid">
        <label>Başlık<input name="title" defaultValue={textOf(row, "title")} required /></label>
        <label>Kategori<select name="category_id" defaultValue={textOf(row, "category_id")}><option value="">Seçiniz</option>{categories.map((category) => <option key={textOf(category, "id")} value={textOf(category, "id")}>{textOf(category, "name")}</option>)}</select></label>
        <label>Tarih<input name="document_date" type="date" defaultValue={textOf(row, "document_date")} /></label>
        <label>Dil<select name="locale" defaultValue={textOf(row, "locale") || "tr"}><option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option></select></label>
        <RoleFields roles={roles} setRoles={setRoles} />
        <label>Web&apos;de göster<input name="show_on_website" type="checkbox" defaultChecked={row.show_on_website === true || row.show_on_website === 1} /></label>
      </div>
      <div className="web-row">
        <button className="glass-btn" type="submit">Kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
      </div>
    </form>
  );
}

function RoleFields({ roles, setRoles }: { roles: string[]; setRoles: (roles: string[]) => void }) {
  return (
    <fieldset>
      <legend>Roller</legend>
      {DOCUMENT_ROLES.map(([value, label]) => (
        <label key={value}>
          <input
            type="checkbox"
            checked={roles.includes(value)}
            onChange={(event) => setRoles(event.target.checked ? [...roles, value] : roles.filter((role) => role !== value))}
          />
          {label}
        </label>
      ))}
      <p>Hiçbiri seçilmezse tüm kullanıcılar görür.</p>
      <button className="glass-btn-lite" type="button" onClick={() => setRoles(DOCUMENT_ROLES.map(([value]) => value))}>Tümünü seç</button>
    </fieldset>
  );
}

function CategoryDialog({
  categories,
  isSuperAdmin,
  onClose,
  onChanged,
}: {
  categories: Record<string, unknown>[];
  isSuperAdmin: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  async function add() {
    const response = await p5("hq/site/document-categories", { method: "POST", body: { name, global: false } });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    setName("");
    onChanged();
  }

  return (
    <div className="web-sheet" role="dialog" aria-modal="true" aria-labelledby="gm-cat-title">
      <h3 id="gm-cat-title">Kategoriler</h3>
      {error ? <p role="alert">{error}</p> : null}
      <ul>
        {categories.map((category) => <li key={textOf(category, "id")}>{textOf(category, "name")}</li>)}
      </ul>
      {isSuperAdmin ? (
        <div className="web-row">
          <input aria-label="Kategori" value={name} onChange={(event) => setName(event.target.value)} />
          <button className="glass-btn" type="button" onClick={() => void add()}>Kaydet</button>
        </div>
      ) : (
        <p>Kategoriler salt okunur.</p>
      )}
      <button className="glass-btn-lite" type="button" onClick={onClose}>Kapat</button>
    </div>
  );
}
