"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { canDeleteRecords, roleOf } from "@/components/portal/office/access";
import { isRecord, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { ConfirmButton, ConfirmDialog, PageFrame, RecordTable, RecordView, Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { VoiceDraft } from "@/components/portal/office/work";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { demandCloseBody, demandRoute, type DemandCloseResult } from "@/lib/demand-route";
import {
  applyDemandVoiceDraft,
  demandAttributeSchemaPath,
  demandFormBlocks,
  demandChoiceLabel,
  demandPayload,
  emptyDemandDraft,
  emptyLocation,
  OFFICE_DEMAND_FILTER_DEFAULTS,
  officeDemandQuery,
  parseDemandAttributes,
  toggleCategoryId,
  type DemandAttributeDef,
  type DemandAttributeValue,
  type DemandDraft,
  type DemandLocation,
} from "@/lib/demand-form";
import { contactOptions, flattenCategories, searchCategories } from "@/lib/manual-listing";
import { withLang } from "@/lib/portal-ux";

export function DemandScreen({ id }: { id?: string }) {
  const route = demandRoute(id);
  if (route === "create") return <DemandForm />;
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
  return (
    <PageFrame title={copy.demands} action={<Link className="ux-create" href={withLang("/portal/office/demands/new", locale)}>+ {copy.newDemand}</Link>}>
      <FilterBar
        filterKey="office-demands"
        defaults={OFFICE_DEMAND_FILTER_DEFAULTS}
        after={({ values }) => <DemandRows path={officeDemandQuery(values)} />}
      >
        {({ values, setValues }) => (
          <>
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
                <option value="10+">10+</option>
              </select>
            </label>
          </>
        )}
      </FilterBar>
    </PageFrame>
  );
}

function DemandRows({ path }: { path: string }) {
  const { officeId, locale } = useOffice();
  const copy = PORTAL_UX_COPY[locale];
  const [data, setData] = useState<unknown>(undefined);
  const [failed, setFailed] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed("");
    setData(undefined);
    officeCall(path, officeId)
      .then((payload) => {
        if (!cancelled) setData(payload);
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
  }, [path, officeId, version]);
  if (failed) return <ErrorNote message={failed} onRetry={() => setVersion((value) => value + 1)} />;
  if (data === undefined) return <Skeleton label="Talepler yükleniyor" />;
  const list = rows(data);
  if (list.length === 0) return <EmptyState message={path === "demands" ? "Talep yok." : "Bu filtreyle talep yok."} />;
  return <RecordTable rows={list} href={(row) => withLang(`/portal/office/demands/${row.id}`, locale)} recordLabel={copy.record} summaryLabel={copy.summaryColumn} />;
}

export function useMergedDemandAttributes(categoryIds: number[]): DemandAttributeDef[] {
  const { officeId } = useOffice();
  const [defs, setDefs] = useState<DemandAttributeDef[]>([]);
  const key = categoryIds.join(",");
  useEffect(() => {
    if (categoryIds.length === 0) {
      setDefs([]);
      return;
    }
    let cancelled = false;
    Promise.all(categoryIds.map((id) => officeCall(demandAttributeSchemaPath(id), officeId).catch(() => null)))
      .then((payloads) => {
        if (cancelled) return;
        const merged = new Map<number, DemandAttributeDef>();
        for (const payload of payloads) {
          for (const def of parseDemandAttributes(payload)) merged.set(def.id, def);
        }
        setDefs([...merged.values()]);
      });
    return () => {
      cancelled = true;
    };
  }, [key, officeId]);
  return defs;
}

export function optionalNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function DemandLocationRow({
  row,
  cities,
  onChange,
  onRemove,
}: {
  row: DemandLocation;
  cities: OfficeRecord[];
  onChange: (row: DemandLocation) => void;
  onRemove: () => void;
}) {
  const districts = useData(row.city_id ? `locations/districts?city_id=${row.city_id}` : "");
  const neighborhoods = useData(row.district_id ? `locations/neighborhoods?district_id=${row.district_id}` : "");
  return (
    <div className="ux-location-row">
      <select value={row.city_id ?? ""} onChange={(event) => onChange({ city_id: optionalNumber(event.target.value), district_id: null, neighborhood_id: null, complex_id: null })}>
        <option value="">İl</option>
        {cities.map((city) => <option key={String(city.id)} value={String(city.id)}>{text(city, ["name"])}</option>)}
      </select>
      <select value={row.district_id ?? ""} onChange={(event) => onChange({ ...row, district_id: optionalNumber(event.target.value), neighborhood_id: null, complex_id: null })}>
        <option value="">İlçe</option>
        {rows(districts.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
      </select>
      <select value={row.neighborhood_id ?? ""} onChange={(event) => onChange({ ...row, neighborhood_id: optionalNumber(event.target.value), complex_id: null })}>
        <option value="">Mahalle</option>
        {rows(neighborhoods.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
      </select>
      <button className="glass-btn-lite" type="button" onClick={onRemove}>Konumu kaldır</button>
    </div>
  );
}

export function DemandAttributeField({ def, value, onChange }: { def: DemandAttributeDef; value: DemandAttributeValue | undefined; onChange: (row: DemandAttributeValue) => void }) {
  const current: DemandAttributeValue = value ?? { definition_id: def.id, value: def.kind === "multi" ? [] : null, min_value: null, max_value: null, is_deal_breaker: false };
  return (
    <label className="ux-field">
      <span>{def.label}</span>
      {def.kind === "range" ? (
        <span className="ux-range">
          <input type="number" value={current.min_value ?? ""} placeholder="Min" onChange={(event) => onChange({ ...current, min_value: optionalNumber(event.target.value) })} />
          <input type="number" value={current.max_value ?? ""} placeholder="Max" onChange={(event) => onChange({ ...current, max_value: optionalNumber(event.target.value) })} />
        </span>
      ) : def.kind === "multi" ? (
        <select multiple value={Array.isArray(current.value) ? current.value : []} onChange={(event) => onChange({ ...current, value: Array.from(event.target.selectedOptions).map((option) => option.value) })}>
          {def.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : def.kind === "choice" ? (
        <select value={typeof current.value === "string" ? current.value : ""} onChange={(event) => onChange({ ...current, value: event.target.value || null })}>
          <option value="">Fark etmez</option>
          {def.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input type={def.kind === "number" ? "number" : "text"} value={typeof current.value === "string" || typeof current.value === "number" ? current.value : ""} onChange={(event) => onChange({ ...current, value: def.kind === "number" ? event.target.value : (event.target.value || null) })} />
      )}
      <label>
        <input type="checkbox" checked={current.is_deal_breaker} onChange={(event) => onChange({ ...current, is_deal_breaker: event.target.checked })} />
        Olmazsa olmaz
      </label>
    </label>
  );
}

export function DemandForm() {
  const { officeId, notice, locale } = useOffice();
  const contacts = useData("contacts?limit=100");
  const categories = useData("categories");
  const cities = useData("locations/cities");
  const me = useData("me");
  const [draft, setDraft] = useState<DemandDraft>(() => emptyDemandDraft());
  const [ready, setReady] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [pending, setPending] = useState(false);
  const attributeDefs = useMergedDemandAttributes(draft.category_ids);
  const contactList = contactOptions(contacts.data);
  const categoryList = searchCategories(flattenCategories(categories.data), categoryQuery);

  useEffect(() => {
    if (ready || !isRecord(me.data)) {
      return;
    }
    const user = isRecord(me.data.user) ? me.data.user : me.data;
    const match = user.demand_match_network_default === true || user.demand_match_network_default === 1;
    setDraft((current) => ({ ...current, match_network: match }));
    setReady(true);
  }, [me.data, ready]);

  function setAttribute(row: DemandAttributeValue) {
    setDraft((current) => {
      const others = current.attributes.filter((item) => item.definition_id !== row.definition_id);
      return { ...current, attributes: [...others, row] };
    });
  }

  async function save() {
    if (pending) return;
    demandFormBlocks(draft);
    setPending(true);
    try {
      await officeCall("demands", officeId, { method: "POST", body: demandPayload(draft) });
      notice("Talep kaydedildi.");
      window.location.href = withLang("/portal/office/demands", locale);
    } catch (error) {
      notice(`Hata: ${error instanceof Error ? error.message : "Talep kaydedilemedi."}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <PageFrame title="Yeni talep">
      <VoiceDraft kind="demand" onDemandResolved={(resolved) => setDraft((current) => applyDemandVoiceDraft(current, resolved))} />
      <section className="glass-card" data-screen="demand-form">
        <h2>Yeni talep</h2>
        <label className="ux-field">
          <span>Kişi</span>
          <select value={draft.contact_id ?? ""} onChange={(event) => setDraft((current) => ({ ...current, contact_id: optionalNumber(event.target.value) }))}>
            <option value="">Kişi seçilmedi</option>
            {contactList.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <label className="ux-field">
          <span>Satılık / kiralık</span>
          <select value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value === "sale" || event.target.value === "rent" ? event.target.value : "" }))}>
            <option value="">Fark etmez</option>
            <option value="sale">Satılık</option>
            <option value="rent">Kiralık</option>
          </select>
        </label>
        <fieldset className="ux-field">
          <legend>Kategoriler</legend>
          <input value={categoryQuery} placeholder="Kategori ara" onChange={(event) => setCategoryQuery(event.target.value)} />
          <div className="ux-choices">
            {categoryList.map((row) => {
              const id = Number(row.id);
              const checked = draft.category_ids.includes(id);
              return (
                <label key={row.id} style={{ paddingLeft: row.depth * 12 }}>
                  <input type="checkbox" checked={checked} onChange={() => setDraft((current) => ({ ...current, category_ids: toggleCategoryId(current.category_ids, id) }))} />
                  {row.label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="ux-field">
          <legend>Konumlar</legend>
          {draft.locations.map((row, index) => (
            <DemandLocationRow
              key={index}
              row={row}
              cities={rows(cities.data)}
              onChange={(next) => setDraft((current) => ({ ...current, locations: current.locations.map((item, itemIndex) => itemIndex === index ? next : item) }))}
              onRemove={() => setDraft((current) => ({ ...current, locations: current.locations.filter((_, itemIndex) => itemIndex !== index) }))}
            />
          ))}
          <button className="glass-btn-lite" type="button" onClick={() => setDraft((current) => ({ ...current, locations: [...current.locations, emptyLocation()] }))}>Konum ekle</button>
        </fieldset>
        <label className="ux-field"><span>Alt fiyat</span><input type="number" value={draft.min_price ?? ""} onChange={(event) => setDraft((current) => ({ ...current, min_price: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Üst fiyat</span><input type="number" value={draft.max_price ?? ""} onChange={(event) => setDraft((current) => ({ ...current, max_price: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Fiyat toleransı %</span><input type="number" min={0} max={100} value={draft.price_tolerance_percent ?? ""} onChange={(event) => setDraft((current) => ({ ...current, price_tolerance_percent: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>Fiyat olmazsa olmaz</span>
          <input type="checkbox" checked={draft.price_is_deal_breaker} onChange={(event) => setDraft((current) => ({ ...current, price_is_deal_breaker: event.target.checked }))} />
        </label>
        <label className="ux-field"><span>Alt m²</span><input type="number" value={draft.min_size ?? ""} onChange={(event) => setDraft((current) => ({ ...current, min_size: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>Üst m²</span><input type="number" value={draft.max_size ?? ""} onChange={(event) => setDraft((current) => ({ ...current, max_size: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field"><span>m² toleransı %</span><input type="number" min={0} max={100} value={draft.m2_tolerance_percent ?? ""} onChange={(event) => setDraft((current) => ({ ...current, m2_tolerance_percent: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>m² olmazsa olmaz</span>
          <input type="checkbox" checked={draft.size_is_deal_breaker} onChange={(event) => setDraft((current) => ({ ...current, size_is_deal_breaker: event.target.checked }))} />
        </label>
        <label className="ux-field"><span>Süre (gün)</span><input type="number" min={1} max={365} value={draft.duration_days ?? ""} onChange={(event) => setDraft((current) => ({ ...current, duration_days: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>Talep Amacı</span>
          <select value={draft.purpose} onChange={(event) => setDraft((current) => ({ ...current, purpose: event.target.value === "yatirim" || event.target.value === "kullanim" ? event.target.value : "" }))}>
            <option value="">Seçilmedi</option>
            <option value="yatirim">Yatırım</option>
            <option value="kullanim">Kullanım</option>
          </select>
        </label>
        <label className="ux-field"><span>ROI (yıl)</span><input type="number" min={1} max={50} value={draft.roi_years ?? ""} onChange={(event) => setDraft((current) => ({ ...current, roi_years: optionalNumber(event.target.value) }))} /></label>
        <label className="ux-field">
          <span>Evcil Hayvan</span>
          <select value={draft.pets} onChange={(event) => setDraft((current) => ({ ...current, pets: event.target.value === "farketmez" || event.target.value === "evet" || event.target.value === "hayir" ? event.target.value : "" }))}>
            <option value="">Seçilmedi</option>
            <option value="farketmez">Farketmez</option>
            <option value="evet">Evet</option>
            <option value="hayir">Hayır</option>
          </select>
        </label>
        <label className="ux-field">
          <span>Maksimum Bina Yaşı</span>
          <select value={draft.max_building_age == null ? "" : String(draft.max_building_age)} onChange={(event) => setDraft((current) => ({ ...current, max_building_age: event.target.value === "10+" ? "10+" : optionalNumber(event.target.value) }))}>
            <option value="">Seçilmedi</option>
            {Array.from({ length: 10 }, (_, index) => String(index + 1)).map((age) => <option key={age} value={age}>{age}</option>)}
            <option value="10+">10+</option>
          </select>
        </label>
        {attributeDefs.map((def) => (
          <DemandAttributeField key={def.id} def={def} value={draft.attributes.find((row) => row.definition_id === def.id)} onChange={setAttribute} />
        ))}
        <label className="ux-field"><span>Not</span><textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} /></label>
        <label>
          <input type="checkbox" checked={draft.match_network} onChange={(event) => setDraft((current) => ({ ...current, match_network: event.target.checked }))} />
          Diğer StartKey portföyleri ile eşleşsin
        </label>
        <div className="glass-actions">
          <button className="glass-btn" type="button" disabled={pending} onClick={() => { void save(); }}>Kaydet</button>
        </div>
      </section>
    </PageFrame>
  );
}

export function DemandDetail({ id }: { id: string }) {
  const { officeId, office, locale, notice } = useOffice();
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
        <RecordView value={undefined} />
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
  return (
    <section className="glass-card">
      <h2>Talep</h2>
      <RecordView value={item.data} />
      <DemandCriteria record={record} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => { setResult("success"); setNote(""); setCloseOpen(true); }}>Kapat</button>
        {canDeleteRecords(roleOf(office)) ? <ConfirmButton label="Sil" message="Talep kalıcı olarak silinir." onConfirm={() => officeCall(`demands/${id}`, officeId, { method: "DELETE" }).then(() => { window.location.href = "/portal/office/demands"; }).catch((error: Error) => notice(`Hata: ${error.message}`))} /> : null}
      </div>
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

function ownText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function DemandCriteria({ record }: { record: OfficeRecord | null }) {
  if (!record) return null;
  const purpose = ownText(record.purpose_label) || demandChoiceLabel("purpose", record.purpose);
  const pets = ownText(record.pets_label) || demandChoiceLabel("pets", record.pets);
  const age = ownText(record.max_building_age_label) || (record.max_building_age == null ? "—" : demandChoiceLabel("age", record.max_building_age));
  return (
    <dl className="glass-fields">
      <div><dt>Talep Amacı</dt><dd>{purpose}</dd></div>
      <div><dt>ROI (yıl)</dt><dd>{record.roi_years == null || record.roi_years === "" ? "—" : String(record.roi_years)}</dd></div>
      <div><dt>Evcil Hayvan</dt><dd>{pets}</dd></div>
      <div><dt>Maksimum Bina Yaşı</dt><dd>{age}</dd></div>
    </dl>
  );
}
