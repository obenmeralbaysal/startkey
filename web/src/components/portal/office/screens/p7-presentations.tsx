"use client";

import { useEffect, useRef, useState } from "react";

import { officeCall } from "@/components/portal/office/api";
import { roleOf } from "@/components/portal/office/access";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { downloadOfficeFile } from "@/components/portal/office/screens/p7/binary";
import { Pager, QueryInput, errorMessage, stack, tap, wrap } from "@/components/portal/office/screens/p7/chrome";
import { EmptyState, PageFrame, useOffice } from "@/components/portal/office/ui";
import { ErrorNote, FilterBar, usePersistentFilters } from "@/components/portal/common";
import { canSeeAllPortfolios, portfolioListPath, readPortfolioPager } from "@/lib/portfolio-list";
import {
  PRESENTATION_MAX,
  presentationBody,
  presentationFileName,
  presentationVisible,
  readShowcaseRows,
  readShowcaseUrl,
  readTvShow,
  togglePortfolioSelection,
  tvPath,
  type TvSlide,
} from "@/lib/portfolio-extras-p7";

const FILTERS = { q: "" };

export function PresentationsScreen() {
  const { officeId, office, notice } = useOffice();
  const filters = usePersistentFilters("office-p7-presentations", FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const [show, setShow] = useState<{ slides: TvSlide[]; intervalSeconds: number } | null>(null);
  const seeAll = canSeeAllPortfolios(roleOf(office), office);
  const list = useOfficeList(`${portfolioListPath(seeAll ? "all" : "mine", page)}&per_page=50`);
  const rows = presentationVisible(readShowcaseRows(list.data), filters.values.q);
  const meta = readPortfolioPager(list.data, page);

  function toggle(id: string) {
    const next = togglePortfolioSelection(selected, id);
    setSelected(next.selected);
    setNote(next.notice);
  }

  async function download(kind: "pdf" | "zip") {
    const body = presentationBody(selected);
    if ("error" in body) {
      setNote(body.error);
      return;
    }
    setError("");
    setBusy(kind);
    try {
      await downloadOfficeFile(`portfolio-extras/presentations/${kind}`, officeId, body, presentationFileName(kind));
      notice(kind === "pdf" ? "Sunum indirildi." : "Zip indirildi.");
    } catch (caught) {
      setError(errorMessage(caught, "Dosya indirilemedi. Seçimi kontrol edip tekrar deneyin."));
    } finally {
      setBusy("");
    }
  }

  async function openTv() {
    const body = presentationBody(selected);
    if ("error" in body) {
      setNote(body.error);
      return;
    }
    setError("");
    setBusy("tv");
    try {
      const payload = await officeCall(tvPath(body.portfolio_ids), officeId);
      const next = readTvShow(payload);
      if (next.slides.length === 0) {
        setError("Sunum görüntülenemedi. Seçili portföyleri kontrol edin.");
        return;
      }
      setShow(next);
    } catch (caught) {
      setError(errorMessage(caught, "Portföy TV sunumu açılamadı. Tekrar deneyin."));
    } finally {
      setBusy("");
    }
  }

  async function showcase(id: string) {
    setError("");
    setLink("");
    try {
      const payload = await officeCall(`portfolios/${id}/generate-showcase-link`, officeId, { method: "POST", body: {} });
      const url = readShowcaseUrl(payload);
      if (!url) {
        notice("Vitrin bağlantısı oluşturuldu. Adres yanıtta yok.");
        return;
      }
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        notice("Vitrin bağlantısı kopyalandı.");
      } catch {
        notice("Vitrin bağlantısı hazır. Kopyala düğmesini kullanın.");
      }
    } catch (caught) {
      setError(errorMessage(caught, "Vitrin bağlantısı oluşturulamadı. Tekrar deneyin."));
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      notice("Vitrin bağlantısı kopyalandı.");
    } catch {
      setError("Bağlantı panoya kopyalanamadı. Adresi seçip kopyalayın.");
    }
  }

  return (
    <PageFrame title="Portföy TV Sunumu" description="En fazla 10 portföy seçip sunum, zip veya tam ekran TV çıktısı alın.">
      <div style={stack}>
        <p style={{ margin: 0 }}>{selected.length} / {PRESENTATION_MAX} seçili</p>
        <div style={wrap}>
          <button className="glass-btn" type="button" style={tap} disabled={busy !== ""} onClick={() => void download("pdf")}>{busy === "pdf" ? "Hazırlanıyor…" : "Sunum Oluştur"}</button>
          <button className="glass-btn" type="button" style={tap} disabled={busy !== ""} onClick={() => void download("zip")}>{busy === "zip" ? "Hazırlanıyor…" : "Zip'e Aktar"}</button>
          <button className="glass-btn-lite" type="button" style={tap} disabled={busy !== ""} onClick={() => void openTv()}>{busy === "tv" ? "Hazırlanıyor…" : "Portföy TV Sunumu"}</button>
        </div>
        {note ? <p className="glass-notice">{note}</p> : null}
        {error ? <ErrorNote message={error} /> : null}
        {link ? (
          <div style={wrap}>
            <a href={link} target="_blank" rel="noreferrer">{link}</a>
            <button className="glass-btn-lite" type="button" style={tap} onClick={() => void copyLink()}>Kopyala</button>
          </div>
        ) : null}
        <FilterBar filterKey="office-p7-presentations" defaults={FILTERS}>
          {() => <QueryInput label="Ara" value={filters.values.q} onCommit={(q) => filters.setValues({ q })} />}
        </FilterBar>
        {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
        {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
        {!list.loading && !list.error && rows.length === 0 ? <EmptyState message="Görüntülenecek portföy yok." hint="Aramayı temizleyin veya portföy ekleyin." /> : null}
        {rows.length > 0 ? (
          <P11Table
            columns={["Seç", "Foto", "İlan", "Fiyat", "M2", "Tarih", "Durumu", "İşlem"]}
            rows={rows.map((row) => ({
              id: row.id,
              cells: [
                <label key={`${row.id}-pick`} style={{ ...tap, display: "inline-flex", alignItems: "center" }}>
                  <input type="checkbox" aria-label={`${row.title} seç`} checked={selected.includes(row.id)} onChange={() => toggle(row.id)} />
                </label>,
                row.photo ? <img alt="" src={row.photo} style={{ width: 64, height: 48, objectFit: "cover", borderRadius: "var(--r-sm)" }} /> : "Foto yok",
                row.title,
                row.price || "—",
                row.area || "—",
                row.date || "—",
                row.status || "—",
                <button key={`${row.id}-link`} className="glass-btn-lite" type="button" style={tap} onClick={() => void showcase(row.id)}>Vitrin bağlantısı</button>,
              ],
            }))}
          />
        ) : null}
        <Pager page={page} last={meta.lastPage} total={meta.total ?? 0} onPage={setPage} />
        {show ? <TvShow show={show} onClose={() => setShow(null)} /> : null}
      </div>
    </PageFrame>
  );
}

function TvShow({ show, onClose }: { show: { slides: TvSlide[]; intervalSeconds: number }; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [photo, setPhoto] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const slide = show.slides[index] ?? show.slides[0];

  useEffect(() => {
    const node = stage.current as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    if (!node || show.slides.length === 0) return;
    if (node.requestFullscreen) void node.requestFullscreen().catch(() => undefined);
    else if (node.webkitRequestFullscreen) void node.webkitRequestFullscreen();
  }, [show.slides.length]);

  useEffect(() => {
    if (show.slides.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((value) => (value + 1) % show.slides.length);
      setPhoto(0);
    }, Math.max(1, show.intervalSeconds) * 1000);
    return () => window.clearInterval(timer);
  }, [show.intervalSeconds, show.slides.length]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((value) => (value + 1) % show.slides.length);
        setPhoto(0);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((value) => (value - 1 + show.slides.length) % show.slides.length);
        setPhoto(0);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, show.slides.length]);

  function close() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    onClose();
  }

  if (!slide) return null;
  const src = slide.photos[photo] ?? "";
  return (
    <div ref={stage} className="glass-card" style={{ position: "fixed", inset: 8, zIndex: 50, overflow: "auto", background: "var(--material-thick)", color: "var(--ux-navy)", minWidth: 0 }}>
      <div style={{ ...wrap, justifyContent: "space-between" }}>
        <strong>{index + 1} / {show.slides.length}</strong>
        <div style={wrap}>
          <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setIndex((value) => (value - 1 + show.slides.length) % show.slides.length); setPhoto(0); }}>←</button>
          <button className="glass-btn-lite" type="button" style={tap} onClick={() => { setIndex((value) => (value + 1) % show.slides.length); setPhoto(0); }}>→</button>
          <button className="glass-btn" type="button" style={tap} onClick={close}>Kapat</button>
        </div>
      </div>
      {src ? <img alt="" src={src} style={{ width: "100%", maxHeight: "50vh", objectFit: "contain", borderRadius: "var(--r)" }} /> : <p className="glass-muted">Foto yok</p>}
      {slide.photos.length > 1 ? (
        <div style={wrap}>
          {slide.photos.map((item, photoIndex) => (
            <button key={`${photoIndex}-${item}`} className={photoIndex === photo ? "glass-btn" : "glass-btn-lite"} type="button" style={tap} onClick={() => setPhoto(photoIndex)}>{photoIndex + 1}</button>
          ))}
        </div>
      ) : null}
      <h2 style={{ marginBottom: 0 }}>{slide.title}</h2>
      <p>{[slide.price, slide.area, slide.rooms ? `${slide.rooms} oda` : "", slide.place].filter(Boolean).join(" · ")}</p>
      {slide.features.length > 0 ? <ul>{slide.features.map((feature) => <li key={feature}>{feature}</li>)}</ul> : null}
      <p className="glass-muted">{[slide.consultant, slide.office].filter(Boolean).join(" · ")}</p>
    </div>
  );
}
