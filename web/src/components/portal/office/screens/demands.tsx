"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { isManager, roleOf } from "@/components/portal/office/access";
import { isRecord, OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { ListPager, SearchInput } from "@/components/portal/office/list-controls";
import { ConfirmButton, ConfirmDialog, PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { DemandForm } from "@/components/portal/office/screens/demand-form/DemandForm";
import { DemandMatches } from "@/components/portal/office/screens/demand-form/DemandMatches";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { demandCloseBody, demandRoute, type DemandCloseResult } from "@/lib/demand-route";
import {
  DEMAND_PAGE_SIZE,
  formatDemandDetail,
  formatDemandListRow,
  OFFICE_DEMAND_FILTER_DEFAULTS,
  officeDemandPagePath,
  officeDemandQuery,
} from "@/lib/demand-form";
import { withLang } from "@/lib/portal-ux";
import { readPortfolioPager } from "@/lib/portfolio-list";

export function DemandScreen({ id, action }: { id?: string; action?: string }) {
  const route = demandRoute(id);
  if (route === "create") return <DemandForm />;
  if (route === "detail" && id && action === "edit") return <DemandForm editId={id} />;
  if (route === "pool") return <DemandPool />;
  if (route === "detail" && id) return <DemandDetail id={id} />;
  if (route === "missing") return <DemandMissing />;
  return <DemandList />;
}

export function DemandPool() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].demands}>
      <p>Ofis içi talep havuzu hazırlanıyor</p>
      <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
    </PageFrame>
  );
}

export function DemandMissing() {
  const { locale } = useOffice();
  return (
    <PageFrame title={PORTAL_UX_COPY[locale].demands}>
      <p>Talep bulunamadı.</p>
      <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
    </PageFrame>
  );
}

export function DemandList() {
  const { locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [page, setPage] = useState(() => (typeof window === "undefined" ? 1 : pageFromSearch(window.location.search)));
  /** The page stays in the address, so a refresh or the back button returns to it. */
  function openPage(next: number) {
    setPage(next);
    const params = new URLSearchParams(window.location.search);
    if (next > 1) params.set("page", String(next));
    else params.delete("page");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }
  return (
    <PageFrame title={copy.demands} action={<Link className="ux-create" href={withLang("/portal/office/demands/new", locale)}>+ {copy.newDemand}</Link>}>
      <FilterBar
        filterKey="office-demands"
        defaults={OFFICE_DEMAND_FILTER_DEFAULTS}
        onFilter={() => openPage(1)}
        after={({ values }) => <DemandRows base={officeDemandQuery(values)} page={page} onPage={openPage} />}
      >
        {({ values, setValues }) => (
          <>
            <label className="ux-field">
              <span>Talep ara</span>
              <SearchInput value={values.search} placeholder="Müşteri, telefon veya konum" onSearch={(search) => setValues({ ...values, search })} />
            </label>
            <label className="ux-field">
              <span>Durum</span>
              <select value={values.status} onChange={(event) => setValues({ ...values, status: event.target.value })}>
                <option value="">Tümü</option>
                <option value="active">Aktif</option>
                <option value="closed">Kapalı</option>
                <option value="expired">Süresi dolmuş</option>
              </select>
            </label>
            <label className="ux-field">
              <span>Talep Amacı</span>
              <select value={values.purpose} onChange={(event) => setValues({ ...values, purpose: event.target.value })}>
                <option value="">Tümü</option>
                <option value="yatirim">Yatırım</option>
                <option value="kullanim">Kullanım</option>
              </select>
            </label>
            <label className="ux-field">
              <span>ROI (yıl)</span>
              <input type="number" min={1} max={50} value={values.roi_years} onChange={(event) => setValues({ ...values, roi_years: event.target.value })} />
            </label>
            <label className="ux-field">
              <span>Evcil Hayvan</span>
              <select value={values.pets} onChange={(event) => setValues({ ...values, pets: event.target.value })}>
                <option value="">Tümü</option>
                <option value="farketmez">Farketmez</option>
                <option value="evet">Evet</option>
                <option value="hayir">Hayır</option>
              </select>
            </label>
            <label className="ux-field">
              <span>Maksimum Bina Yaşı</span>
              <select value={values.max_building_age} onChange={(event) => setValues({ ...values, max_building_age: event.target.value })}>
                <option value="">Tümü</option>
                {Array.from({ length: 10 }, (_, index) => String(index + 1)).map((age) => <option key={age} value={age}>{age}</option>)}
              </select>
            </label>
          </>
        )}
      </FilterBar>
    </PageFrame>
  );
}

function pageFromSearch(search: string): number {
  const page = Number(new URLSearchParams(search).get("page"));
  return Number.isInteger(page) && page > 1 ? page : 1;
}

function DemandRows({ base, page, onPage }: { base: string; page: number; onPage: (page: number) => void }) {
  const { officeId, locale } = useOffice();
  const path = officeDemandPagePath(base, page);
  const top = useRef<HTMLDivElement>(null);
  const goTo = useRef(onPage);
  useEffect(() => {
    goTo.current = onPage;
  });
  const [data, setData] = useState<unknown>(undefined);
  const [failed, setFailed] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed("");
    setData(undefined);
    officeCall(path, officeId)
      .then((payload) => {
        if (cancelled) return;
        const pager = readPortfolioPager(payload, page);
        // The last row of a page can leave the list; open the page that still exists.
        if (pager.page < page) goTo.current(pager.page);
        else setData(payload);
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setData(null);
          setFailed(error.message || "Talepler yüklenemedi.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path, page, officeId, version]);
  if (failed) return <ErrorNote message={failed} onRetry={() => setVersion((value) => value + 1)} />;
  if (data === undefined) return <Skeleton label="Talepler yükleniyor" />;
  const list = rows(data);
  if (list.length === 0) return <EmptyState message={base === "demands" ? "Talep yok." : "Bu filtreyle talep yok."} />;
  return (
    <div ref={top}>
      <div className="ux-table-wrap">
        <table className="ux-table">
          <thead>
            <tr>
              <th>Talep</th>
              <th>Müşteri</th>
              <th>Konum</th>
              <th>Bütçe</th>
              <th>Tarih</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            {list.map((raw) => {
              const item = formatDemandListRow(raw);
              return (
                <tr key={item.id || item.title}>
                  <td data-label="Talep">
                    <Link href={withLang(`/portal/office/demands/${item.id}`, locale)}>{item.title}</Link>
                    {item.note ? <div className="glass-muted">{item.note}</div> : null}
                  </td>
                  <td data-label="Müşteri">{item.contact}</td>
                  <td data-label="Konum">{item.location}</td>
                  <td data-label="Bütçe">{item.budget}</td>
                  <td data-label="Tarih">{item.date}</td>
                  <td data-label="Durum">{item.statusLabel}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ListPager
        pager={readPortfolioPager(data, page)}
        pageSize={DEMAND_PAGE_SIZE}
        onPage={(next) => {
          top.current?.scrollIntoView({ block: "start" });
          onPage(next);
        }}
      />
    </div>
  );
}

export function DemandDetail({ id }: { id: string }) {
  const { officeId, office, locale, notice, userId } = useOffice();
  const item = useData(`demands/${id}`);
  const record = one(item.data);
  const missing = item.failed || (item.data !== undefined && (record == null || record.id == null));
  const [closeOpen, setCloseOpen] = useState(false);
  const [result, setResult] = useState<DemandCloseResult>("success");
  const [note, setNote] = useState("");
  if (item.data === undefined && !item.failed) {
    return (
      <section className="glass-card">
        <h2>Talep</h2>
        <Skeleton label="Talep yükleniyor" />
      </section>
    );
  }
  if (missing) {
    return (
      <PageFrame title="Talep">
        <p>Talep yüklenemedi.</p>
        <Link className="glass-btn-lite" href={withLang("/portal/office/demands", locale)}>Listeye dön</Link>
      </PageFrame>
    );
  }
  function cancelClose() {
    setCloseOpen(false);
    notice("Kapatma iptal edildi.");
  }
  function confirmClose() {
    const body = demandCloseBody(result, note);
    setCloseOpen(false);
    officeCall(`demands/${id}/close-external`, officeId, { method: "POST", body })
      .then(() => item.reload())
      .catch((error: Error) => notice(`Hata: ${error.message}`));
  }
  const detail = formatDemandDetail(record ?? {});
  const role = roleOf(office);
  const assignedRaw = record?.assigned_to;
  const assignedId = assignedRaw && typeof assignedRaw === "object" && !Array.isArray(assignedRaw)
    ? Number((assignedRaw as OfficeRecord).id ?? 0)
    : Number(assignedRaw ?? record?.assigned_to_id ?? 0);
  const closed = ["closed", "expired"].includes(String(record?.status ?? "")) || detail.statusLabel === "Kapalı";
  // #3174: office managers manage every demand of their office; a consultant manages own (or pool is manager-only).
  const canModify = isManager(role) || (assignedId > 0 && assignedId === userId);
  return (
    <section className="glass-card">
      <h2>{detail.id ? `Talep #${detail.id}` : "Talep"}</h2>
      <dl className="glass-fields">
        <div><dt>Durum</dt><dd>{detail.statusLabel}</dd></div>
        <div><dt>İşlem Türü</dt><dd>{detail.typeLabel}</dd></div>
        <div><dt>Kategori</dt><dd>{detail.categories}</dd></div>
        <div>
          <dt>Müşteri</dt>
          <dd>
            {detail.contactId ? (
              <Link href={withLang(`/portal/office/contacts/${detail.contactId}`, locale)}>{detail.contactName}</Link>
            ) : detail.contactName}
            {detail.contactPhone ? ` · ${detail.contactPhone}` : ""}
            {detail.contactEmail ? ` · ${detail.contactEmail}` : ""}
          </dd>
        </div>
        <div><dt>Danışman</dt><dd>{detail.consultantName}</dd></div>
        <div>
          <dt>Konumlar</dt>
          <dd>{detail.locations.length > 0 ? detail.locations.join(", ") : "—"}</dd>
        </div>
        <div><dt>Bütçe</dt><dd>{detail.budget}</dd></div>
        <div><dt>Alan (m²)</dt><dd>{detail.size}</dd></div>
        <div><dt>Talep Amacı</dt><dd>{detail.purpose}</dd></div>
        <div><dt>ROI (yıl)</dt><dd>{detail.roiYears}</dd></div>
        <div><dt>Evcil Hayvan</dt><dd>{detail.pets}</dd></div>
        <div><dt>Maksimum Bina Yaşı</dt><dd>{detail.maxBuildingAge}</dd></div>
        <div><dt>Eklenme Tarihi</dt><dd>{detail.createdAt}</dd></div>
        <div><dt>Geçerlilik</dt><dd>{detail.expiresAt}</dd></div>
        {detail.notes ? <div><dt>Notlar</dt><dd>{detail.notes}</dd></div> : null}
        {detail.attributes.map((attr) => (
          <div key={attr.label}><dt>{attr.label}</dt><dd>{attr.value}</dd></div>
        ))}
      </dl>
      <div className="glass-actions">
        {closed ? null : <button className="glass-btn-lite" type="button" onClick={() => { setResult("success"); setNote(""); setCloseOpen(true); }}>Kapat</button>}
        {canModify && !closed ? <Link className="glass-btn-lite" href={withLang(`/portal/office/demands/${id}/edit`, locale)}>Düzenle</Link> : null}
        {canModify && !closed ? <ConfirmButton label="Sil" message="Talep kalıcı olarak silinir." onConfirm={() => officeCall(`demands/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/demands"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} /> : null}
      </div>
      {closed ? null : <DemandMatches demandId={id} />}
      <ConfirmDialog open={closeOpen} title="Talebi kapat" message="Sonucu seçin. Vazgeç istek göndermez." confirmLabel="Kapat" onConfirm={confirmClose} onCancel={cancelClose}>
        <label className="ux-field">
          <span>Sonuç</span>
          <select value={result} onChange={(event) => setResult(event.target.value as DemandCloseResult)}>
            <option value="success">Başarılı</option>
            <option value="failure">Başarısız</option>
            <option value="cancelled">İptal</option>
          </select>
        </label>
        <label className="ux-field">
          <span>Not</span>
          <textarea value={note} rows={3} onChange={(event) => setNote(event.target.value)} />
        </label>
      </ConfirmDialog>
    </section>
  );
}

