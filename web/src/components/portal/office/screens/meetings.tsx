"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { ConfirmButton, PageFrame, useOffice } from "@/components/portal/office/ui";
import { EmptyState, ErrorNote, ExportButton, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import {
  channelLabel,
  formatStamp,
  localInputToApi,
  lookupLabel,
  mapMeetingImport,
  rowName,
  meetingImportTemplate,
  meetingListPath,
  namedOptions,
  nowLocalInput,
  recordList,
  type ImportPreview,
} from "@/lib/calendar-p11";
import { withLang } from "@/lib/portal-ux";
import { buildXlsx } from "@/lib/xlsx";

const DEFAULTS = { from: "", to: "", channel: "", user_id: "", q: "", contact_id: "", portfolio_id: "" };
const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)" } as const;
const COLUMNS = ["Başlık", "İlişkili Kişi", "İlişkili Portföy", "Görüşme Şekli", "Görüşme Detayı", "Görüşme Notları", "Görüşme Tarihi", "Kim Görüştü?", "İşlemler"] as const;

export function Meetings() {
  const { officeId, notice, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const search = useSearchParams();
  const filters = usePersistentFilters("office-meetings", DEFAULTS);
  const [open, setOpen] = useState(search.get("new") === "1");
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const contacts = useOfficeList(open ? "contacts?limit=100" : "");
  const portfolios = useOfficeList(open ? "portfolios?limit=100" : "");
  const team = useOfficeList("team");
  const people = namedOptions(contacts.data);
  const homes = namedOptions(portfolios.data);
  const staff = namedOptions(team.data, ["user_id", "id"]);
  const presetContact = filters.values.contact_id || search.get("contact_id") || "";
  const presetPortfolio = filters.values.portfolio_id || search.get("portfolio_id") || "";
  const list = useOfficeList(meetingListPath({ ...filters.values, contact_id: presetContact, portfolio_id: presetPortfolio }));
  const meetings = recordList(list.data);

  useEffect(() => {
    if (search.get("new") === "1") setOpen(true);
  }, [search]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await officeCall("meetings", officeId, {
        method: "POST",
        body: {
          title: form.get("title"),
          channel: form.get("channel") || "phone",
          detail: text(form.get("detail")),
          notes: text(form.get("notes")),
          met_at: form.get("met_at") ? localInputToApi(String(form.get("met_at"))) : undefined,
          contact_id: numberOr(form.get("contact_id")),
          portfolio_id: numberOr(form.get("portfolio_id")),
          user_id: numberOr(form.get("user_id")),
          visibility: "private",
        },
      });
      notice("Görüşme kaydı oluşturuldu.");
      setOpen(false);
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görüşme kaydedilemedi. Başlık ve şekli kontrol edip tekrar deneyin.");
    }
  }

  async function upload(dryRun: boolean) {
    if (!file) {
      setError("Önce bir Excel veya CSV dosyası seçin. Sonra Excel'den Al ile önizleyin.");
      return;
    }
    const body = new FormData();
    body.set("file", file);
    setError("");
    try {
      const payload = await officeCall(dryRun ? "meetings/import?dry_run=1" : "meetings/import", officeId, { method: "POST", form: body });
      setPreview(mapMeetingImport(payload));
      if (!dryRun) {
        notice("İçe aktarma tamamlandı.");
        list.reload();
      }
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Dosya okunamadı. xlsx veya csv seçip tekrar deneyin.");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await officeCall(`meetings/${id}`, officeId, { method: "DELETE" });
      notice("Görüşme silindi.");
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Görüşme silinemedi. Tekrar deneyin.");
    }
  }

  function downloadTemplate() {
    try {
      const template = meetingImportTemplate();
      const bytes = buildXlsx(template.headers.map((label) => ({ key: label, label })), []);
      const blob = new Blob([Uint8Array.from(bytes)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = template.fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Şablon hazırlanamadı. Tekrar deneyin.");
    }
  }

  const exportRows = meetings.map((row) => ({
    title: textOf(row.title),
    contact: displayName(row.contact_name),
    portfolio: displayName(row.portfolio_name),
    channel: channelLabel(textOf(row.channel)),
    detail: textOf(row.detail),
    notes: textOf(row.notes),
    met_at: typeof row.met_at === "string" ? formatStamp(row.met_at) : "",
    user: lookupLabel(staff, textOf(row.user_id), rowName(row)),
  }));

  return (
    <PageFrame
      title="Telefon / Yüzyüze Görüşmeler"
      action={<Link className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }} href={withLang("/portal/office/calendar", locale)}>{copy.calendar}</Link>}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button className="glass-btn" type="button" style={tap} onClick={() => setOpen(true)}>Yeni Görüşme</button>
        <label className="glass-btn-lite" style={{ ...tap, display: "inline-flex", alignItems: "center" }}>
          Dosya
          <input
            type="file"
            accept=".xlsx,.xls,.csv,text/csv"
            style={{ maxWidth: "12rem" }}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setPreview(null);
            }}
          />
        </label>
        <button className="glass-btn" type="button" style={tap} onClick={() => void upload(true)}>{"Excel'den Al"}</button>
        <button className="glass-btn-lite" type="button" style={tap} onClick={downloadTemplate}>Şablonu indir</button>
        {preview ? <button className="glass-btn" type="button" style={tap} onClick={() => void upload(false)}>İçe aktar</button> : null}
      </div>
      {preview ? (
        <section className="glass-card">
          <p>{preview.dryRun ? "Önizleme" : "Sonuç"}: alınacak {preview.imported}, atlanacak {preview.skipped}.</p>
          {preview.errors.length > 0 ? (
            <P11Table
              columns={["Satır", "Alan", "Mesaj"]}
              rows={preview.errors.map((issue, index) => ({ id: `${issue.row}-${index}`, cells: [issue.row, issue.field, issue.message] }))}
            />
          ) : <p className="glass-muted">Hata satırı yok.</p>}
        </section>
      ) : null}
      {open ? (
        <form key={`${presetContact}-${presetPortfolio}`} className="glass-form" onSubmit={(event) => void save(event)}>
          <h3>Yeni Görüşme</h3>
          <input name="title" placeholder="Başlık" required style={tap} />
          <select name="channel" defaultValue="phone" style={tap}>
            <option value="phone">Telefon</option>
            <option value="in_person">Yüz yüze</option>
          </select>
          <input name="detail" placeholder="Görüşme Detayı" style={tap} />
          <textarea name="notes" placeholder="Görüşme Notları" />
          <input name="met_at" type="datetime-local" style={tap} defaultValue={nowLocalInput()} />
          <label style={tap}>İlişkili kişi
            <select key={`contact-${presetContact}-${people.length}`} name="contact_id" defaultValue={presetContact} style={tap}>
              <option value="">Seçin</option>
              {people.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <label style={tap}>İlişkili portföy
            <select key={`portfolio-${presetPortfolio}-${homes.length}`} name="portfolio_id" defaultValue={presetPortfolio} style={tap}>
              <option value="">Seçin</option>
              {homes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <label style={tap}>Kim görüştü
            <select name="user_id" defaultValue="" style={tap}>
              <option value="">Ben</option>
              {staff.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}
      <FilterBar filterKey="office-meetings" defaults={DEFAULTS}>
        {() => (
          <div className="glass-fields" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input type="date" aria-label="Başlangıç" style={tap} value={filters.values.from} onChange={(event) => filters.setValues({ ...filters.values, from: event.target.value })} />
            <input type="date" aria-label="Bitiş" style={tap} value={filters.values.to} onChange={(event) => filters.setValues({ ...filters.values, to: event.target.value })} />
            <select aria-label="Görüşme şekli" style={tap} value={filters.values.channel} onChange={(event) => filters.setValues({ ...filters.values, channel: event.target.value })}>
              <option value="">Şekil</option>
              <option value="phone">Telefon</option>
              <option value="in_person">Yüz yüze</option>
            </select>
            <select aria-label="Kim görüştü" style={tap} value={filters.values.user_id} onChange={(event) => filters.setValues({ ...filters.values, user_id: event.target.value })}>
              <option value="">Kim görüştü</option>
              {staff.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <input aria-label="Arama" placeholder="Arama" style={tap} defaultValue={filters.values.q} onBlur={(event) => filters.setValues({ ...filters.values, q: event.target.value })} />
          </div>
        )}
      </FilterBar>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && meetings.length === 0 ? <EmptyState message="Görüşme kaydı yok." hint="Yeni Görüşme ile kayıt açın veya Excel'den Al ile dosya yükleyin." /> : null}
      {meetings.length > 0 ? (
        <>
          <ExportButton
            report="gorusmeler"
            columns={COLUMNS.slice(0, 8).map((label, index) => ({ key: ["title", "contact", "portfolio", "channel", "detail", "notes", "met_at", "user"][index] ?? "title", label }))}
            rows={exportRows}
          />
          <P11Table
            columns={COLUMNS}
            rows={meetings.map((row) => {
              const id = textOf(row.id);
              const contactId = textOf(row.contact_id);
              const portfolioId = textOf(row.portfolio_id);
              return {
                id,
                cells: [
                  textOf(row.title),
                  contactId ? <Link key="c" href={withLang(`/portal/office/contacts/${contactId}`, locale)}>{displayName(row.contact_name)}</Link> : displayName(row.contact_name),
                  portfolioId ? <Link key="p" href={withLang(`/portal/office/portfolios/${portfolioId}`, locale)}>{displayName(row.portfolio_name)}</Link> : displayName(row.portfolio_name),
                  channelLabel(textOf(row.channel)),
                  textOf(row.detail),
                  textOf(row.notes),
                  typeof row.met_at === "string" ? formatStamp(row.met_at) : "",
                  lookupLabel(staff, textOf(row.user_id), rowName(row)),
                  <ConfirmButton key="d" label="Sil" message="Kayıt kalıcı olarak silinir." onConfirm={() => void remove(id)} />,
                ],
              };
            })}
          />
        </>
      ) : null}
    </PageFrame>
  );
}

function text(value: FormDataEntryValue | null): string | undefined {
  const next = String(value ?? "").trim();
  return next || undefined;
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function displayName(value: unknown): string {
  const name = textOf(value).trim();
  return name || "—";
}

function numberOr(value: FormDataEntryValue | null): number | undefined {
  const next = String(value ?? "").trim();
  if (!/^\d+$/.test(next)) return undefined;
  return Number(next);
}
