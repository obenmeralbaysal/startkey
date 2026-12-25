"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { EmptyState, ErrorNote, FilterBar } from "@/components/portal/common";
import { isManager, roleOf } from "@/components/portal/office/access";
import { isRecord, OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { ConfirmButton, ConfirmDialog, PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";
import { ContactPick } from "@/components/portal/office/screens/customers/ContactPick";
import { VoiceDraft } from "@/components/portal/office/voice-draft";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { demandCloseBody, demandRoute, type DemandCloseResult } from "@/lib/demand-route";
import {
  addDemandLocationsWithNotice,
  formatDemandDetail,
  formatDemandListRow,
  applyDemandVoiceDraft,
  createIdempotencyKey,
  demandAttributeSchemaPath,
  demandFormBlocks,
  demandLocationKey,
  demandPayload,
  demandSaveFailureMessage,
  demandSaveHoldMs,
  demandSaveIsUncertain,
  emptyDemandDraft,
  emptyLocation,
  OFFICE_DEMAND_FILTER_DEFAULTS,
  officeDemandQuery,
  formatDemandLocationLabel,
  parseDemandAttributes,
  removeDemandLocation,
  shouldRotateIdempotencyKey,
  toggleCategoryId,
  withIdempotencyKey,
  type DemandAttributeDef,
  type DemandAttributeValue,
  type DemandDraft,
  type DemandLocation,
  type DemandSaveFailure,
} from "@/lib/demand-form";
import { contactOptions, flattenCategories, searchCategories, type ContactOption } from "@/lib/manual-listing";
import { withLang } from "@/lib/portal-ux";
import { firstSheet, pickedText, voicePerson, withPicked, type PersonSheet, type VoicePerson } from "@/lib/voice-contact";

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
  return (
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
  );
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

function placeName(list: OfficeRecord[], id: number | null): string {
  if (id == null) return "";
  const match = list.find((item) => Number(item.id) === id);
  return match ? text(match, ["name"]) : String(id);
}

export function DemandLocationRow({
  row,
  cities,
  onRemove,
}: {
  row: DemandLocation;
  cities: OfficeRecord[];
  onRemove: () => void;
}) {
  const districts = useData(row.city_id ? `locations/districts?city_id=${row.city_id}` : "");
  const neighborhoods = useData(row.district_id && row.neighborhood_id ? `locations/neighborhoods?district_id=${row.district_id}` : "");
  const label = formatDemandLocationLabel({
    city: placeName(cities, row.city_id),
    district: placeName(rows(districts.data), row.district_id),
    neighborhood: placeName(rows(neighborhoods.data), row.neighborhood_id),
    wholeDistrict: row.district_id != null && row.neighborhood_id == null,
  });
  return (
    <div className="ux-location-row">
      <span>{label || "Konum"}</span>
      <button className="glass-btn-lite" type="button" onClick={onRemove}>Konumu kaldır</button>
    </div>
  );
}

export function DemandLocationPicker({
  cities,
  onAdd,
  onPendingChange,
}: {
  cities: OfficeRecord[];
  onAdd: (cityId: number | null, districtId: number | null, neighborhoodIds: number[], wholeDistrict: boolean) => void;
  onPendingChange?: (pending: PendingDemandLocation | null) => void;
}) {
  const [cityId, setCityId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const districts = useData(cityId ? `locations/districts?city_id=${cityId}` : "");
  const neighborhoods = useData(districtId ? `locations/neighborhoods?district_id=${districtId}` : "");
  const pendingRef = useRef(onPendingChange);
  pendingRef.current = onPendingChange;
  useEffect(() => {
    pendingRef.current?.(cityId ? { cityId, districtId, neighborhoodIds: selected } : null);
  }, [cityId, districtId, selected]);
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  const neighborhoodRows = rows(neighborhoods.data).filter((item) => {
    if (!needle) return true;
    return text(item, ["name"]).toLocaleLowerCase("tr-TR").includes(needle);
  });

  function clearNeighborhoods() {
    setSelected([]);
  }

  return (
    <div className="ux-location-row">
      <label className="ux-field">
        <span>İl</span>
        <select value={cityId ?? ""} onChange={(event) => { setCityId(optionalNumber(event.target.value)); setDistrictId(null); clearNeighborhoods(); }}>
          <option value="">İl</option>
          {cities.map((city) => <option key={String(city.id)} value={String(city.id)}>{text(city, ["name"])}</option>)}
        </select>
      </label>
      <label className="ux-field">
        <span>İlçe</span>
        <select value={districtId ?? ""} onChange={(event) => { setDistrictId(optionalNumber(event.target.value)); clearNeighborhoods(); }}>
          <option value="">İlçe</option>
          {rows(districts.data).map((item) => <option key={String(item.id)} value={String(item.id)}>{text(item, ["name"])}</option>)}
        </select>
      </label>
      {districtId ? (
        <div className="ux-field">
          <span>Mahalle</span>
          <input value={query} placeholder="Mahalle ara" onChange={(event) => setQuery(event.target.value)} />
          <div className="ux-choices">
            {neighborhoodRows.map((item) => {
              const id = Number(item.id);
              return (
                <label key={String(item.id)}>
                  <input type="checkbox" checked={selected.includes(id)} onChange={() => setSelected((current) => toggleCategoryId(current, id))} />
                  {text(item, ["name"])}
                </label>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" onClick={() => { onAdd(cityId, districtId, selected, false); clearNeighborhoods(); }}>Ekle</button>
        {districtId ? <button className="glass-btn-lite" type="button" onClick={() => { onAdd(cityId, districtId, [], true); clearNeighborhoods(); }}>Bu ilçenin tümünü ekle</button> : null}
      </div>
    </div>
  );
}

/** #3175: İl/İlçe chosen but not yet added with "Ekle". */
export type PendingDemandLocation = { cityId: number; districtId: number | null; neighborhoodIds: number[] };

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

export function DemandForm({ editId }: { editId?: string } = {}) {
  const { officeId, notice, locale } = useOffice();
  const contacts = useData("contacts?limit=100");
  const categories = useData("categories");
  const cities = useData("locations/cities");
  const me = useData("me");
  const [draft, setDraft] = useState<DemandDraft>(() => emptyDemandDraft());
  const pendingLocation = useRef<PendingDemandLocation | null>(null);
  const existing = useData(editId ? `demands/${editId}` : "");
  const [prefilled, setPrefilled] = useState(false);
  const [ready, setReady] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");
  const submitLock = useRef(false);
  const keyRef = useRef<string | null>(null);
  const holdTimer = useRef<number | null>(null);
  const attributeDefs = useMergedDemandAttributes(draft.category_ids);
  const [person, setPerson] = useState<VoicePerson>(() => voicePerson("demand", null));
  const [picked, setPicked] = useState<ContactOption | null>(null);
  const [personSheet, setPersonSheet] = useState<PersonSheet>(null);
  const contactList = withPicked(contactOptions(contacts.data), picked);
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

  useEffect(() => () => {
    if (holdTimer.current != null) window.clearTimeout(holdTimer.current);
  }, []);

  useEffect(() => {
    if (!editId || prefilled) return;
    const record = one(existing.data);
    if (!record) return;
    setDraft((current) => applyDemandVoiceDraft(current, record));
    setPrefilled(true);
  }, [editId, prefilled, existing.data]);

  function applyVoice(resolved: OfficeRecord) {
    const spoken = voicePerson("demand", resolved);
    setDraft((current) => applyDemandVoiceDraft(current, resolved));
    setPerson(spoken);
    if (spoken.match) setPicked(spoken.match);
    setPersonSheet(firstSheet(spoken));
  }

  function pickPerson(row: ContactOption) {
    setPicked(row);
    setDraft((current) => ({ ...current, contact_id: Number(row.id) || null }));
    contacts.reload();
  }

  function setAttribute(row: DemandAttributeValue) {
    setDraft((current) => {
      const others = current.attributes.filter((item) => item.definition_id !== row.definition_id);
      return { ...current, attributes: [...others, row] };
    });
  }

  function addLocations(cityId: number | null, districtId: number | null, neighborhoodIds: number[], wholeDistrict: boolean) {
    let conflictNotice = "";
    setDraft((current) => {
      const result = addDemandLocationsWithNotice(current.locations, cityId, districtId, neighborhoodIds, wholeDistrict);
      conflictNotice = result.notice;
      return { ...current, locations: result.locations };
    });
    if (conflictNotice) notice(conflictNotice);
  }

  function releaseSave(delay: number) {
    if (delay <= 0) {
      submitLock.current = false;
      setPending(false);
      return;
    }
    if (holdTimer.current != null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      submitLock.current = false;
      setPending(false);
    }, delay);
  }

  async function save() {
    if (submitLock.current) return;
    // #3175: include a location that was selected but not added with "Ekle".
    let working = draft;
    const pending = pendingLocation.current;
    if (pending && pending.cityId) {
      const added = addDemandLocationsWithNotice(draft.locations, pending.cityId, pending.districtId, pending.neighborhoodIds, false);
      working = { ...draft, locations: added.locations };
      if (working !== draft) setDraft(working);
      pendingLocation.current = null;
    }
    const blocks = demandFormBlocks(working);
    if (blocks.length > 0) {
      setFormError(blocks[0]);
      notice(blocks[0]);
      return;
    }
    setFormError("");
    submitLock.current = true;
    setPending(true);
    const key = keyRef.current ?? createIdempotencyKey();
    keyRef.current = key;
    try {
      if (editId) {
        await officeCall(`demands/${editId}`, officeId, { method: "PUT", body: demandPayload(working) });
        notice("Talep güncellendi.");
        window.location.href = withLang(`/portal/office/demands/${editId}`, locale);
        return;
      }
      await officeCall("demands", officeId, { method: "POST", body: withIdempotencyKey(demandPayload(working), key) });
      keyRef.current = null;
      notice("Talep kaydedildi.");
      window.location.href = withLang("/portal/office/demands", locale);
    } catch (error) {
      const failure = demandSaveFailureOf(error);
      if (shouldRotateIdempotencyKey(failure)) keyRef.current = null;
      const server = error instanceof Error ? error.message : "";
      notice(`Hata: ${demandSaveFailureMessage(server, demandSaveIsUncertain(failure))}`);
      releaseSave(demandSaveHoldMs(failure));
    }
  }

  return (
    <PageFrame title={editId ? "Talebi düzenle" : "Yeni talep"}>
      <VoiceDraft kind="demand" onResolved={applyVoice} />
      <section className="glass-card" data-screen="demand-form">
        <h2>{editId ? "Talebi düzenle" : "Yeni talep"}</h2>
        {formError ? <p role="alert" className="glass-error">{formError}</p> : null}
        <label className="ux-field">
          <span>Kişi</span>
          <select value={draft.contact_id ?? ""} onChange={(event) => setDraft((current) => ({ ...current, contact_id: optionalNumber(event.target.value) }))}>
            <option value="">Kişi seçilmedi</option>
            {contactList.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        {person.match && draft.contact_id === Number(person.match.id) ? <p className="glass-muted" role="status" data-voice-contact="matched">{pickedText(person.match)}</p> : null}
        <button className="glass-btn-lite" type="button" onClick={() => setPersonSheet("new")}>+ Yeni kişi</button>
        <ContactPick person={person} sheet={personSheet} onSheet={setPersonSheet} onPick={pickPerson} />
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
          <DemandLocationPicker cities={rows(cities.data)} onAdd={addLocations} onPendingChange={(pending) => { pendingLocation.current = pending; }} />
          {draft.locations.map((row, index) => (
            <DemandLocationRow
              key={`${demandLocationKey(row)}:${index}`}
              row={row}
              cities={rows(cities.data)}
              onRemove={() => setDraft((current) => ({ ...current, locations: removeDemandLocation(current.locations, index) }))}
            />
          ))}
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
          Diğer Startkey portföyleri ile eşleşsin
        </label>
        <div className="glass-actions">
          <button className="glass-btn" type="button" disabled={pending} aria-busy={pending} onClick={() => { void save(); }}>Kaydet</button>
        </div>
      </section>
    </PageFrame>
  );
}

function demandSaveFailureOf(error: unknown): DemandSaveFailure {
  if (error instanceof OfficeError) return { status: error.status, network: false, json: error.json, message: error.message };
  return { status: 0, network: true, json: false };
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

