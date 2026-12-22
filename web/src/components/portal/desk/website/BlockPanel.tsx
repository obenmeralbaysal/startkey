"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createSubmitLock } from "@/lib/application-phone";

import { getHomepageContent } from "@/content/homepage";
import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";
import {
  ANALYTICS_HINT,
  HOMEPAGE_SECTION_KEYS,
  HOMEPAGE_SECTION_LABELS,
  LOCALIZED_BLOCKS,
  analyticsFieldError,
  analyticsPayload,
  canonicalizeSections,
  commitChips,
  defaultBlockData,
  menuUrlError,
  moveItem,
  type AnalyticsDraft,
  type BuiltinHomepage,
} from "@/lib/desk-website";
import type { Locale } from "@/lib/locales";
import { applySectionOrder } from "@/lib/site-cms";

import { failureText, isRecord, p5, p5Form, textOf } from "./api";

type Row = { locale: string | null; data: Record<string, unknown> };

function contentLocale(code: string): Locale {
  return code === "en" || code === "de" ? code : "tr";
}

function homeSections(data: Record<string, unknown>): Record<string, unknown> {
  const sections = canonicalizeSections(arrayOf(data.sections).map((item) => ({ key: textOf(item, "key"), visible: item.visible !== false })));
  return { ...data, sections: applySectionOrder([...HOMEPAGE_SECTION_KEYS], sections) };
}

export function BlockPanel({ block, showBanners = false }: { block: string; showBanners?: boolean }) {
  const localized = LOCALIZED_BLOCKS.has(block);
  const [locale, setLocale] = useState("tr");
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [banners, setBanners] = useState<Record<string, unknown>>({ slides: [] });
  const [baseline, setBaseline] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingLocale, setPendingLocale] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(createSubmitLock());
  const dirty = JSON.stringify({ draft, banners }) !== baseline;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const homepage = getHomepageContent(contentLocale(locale)) as BuiltinHomepage;
    void p5("hq/site/blocks").then((response) => {
      if (cancelled) return;
      setLoading(false);
      if (!response.ok) {
        setError(failureText(response.status, response.body));
        setBaseline(JSON.stringify({ draft: {}, banners: { slides: [] } }));
        return;
      }
      const blocks = isRecord(response.body.data) ? response.body.data.blocks : null;
      const bag = isRecord(blocks) ? blocks : {};
      const nextRows = readRows(bag[block]);
      const nextDraft = shape(pick(nextRows, localized ? locale : null, block, homepage), block);
      const nextBanners = showBanners ? pick(readRows(bag.banners), locale, "banners", {}) : { slides: [] };
      setRows(nextRows);
      setDraft(nextDraft);
      setBanners(nextBanners);
      setBaseline(JSON.stringify({ draft: nextDraft, banners: nextBanners }));
    });
    return () => {
      cancelled = true;
    };
  }, [block, locale, localized, showBanners]);

  function requestLocale(code: string) {
    if (code === locale) return;
    if (dirty) {
      setPendingLocale(code);
      return;
    }
    setLocale(code);
  }

  function copyFromTurkish() {
    const source = rows.find((row) => row.locale === "tr");
    if (source) setDraft(structuredClone(source.data));
  }

  async function save() {
    // Drop the second click of a double click before React re-renders.
    if (!saveLock.current.acquire()) return;
    setSaving(true);
    try {
      await saveBlock();
    } catch {
      setError("Kaydedilemedi, tekrar deneyin.");
    } finally {
      setSaving(false);
      saveLock.current.release();
    }
  }

  async function saveBlock() {
    setError("");
    setNotice("");
    let data = draft;
    if (block === "analytics") {
      const payload = analyticsPayload(draft as AnalyticsDraft);
      if (!payload) {
        setError("Kaydedilemedi, tekrar deneyin.");
        return;
      }
      data = payload;
    }
    const response = await p5(`hq/site/blocks/${block}`, {
      method: "PUT",
      body: localized ? { locale, data } : { data },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    if (showBanners) {
      const bannersResponse = await p5("hq/site/blocks/banners", { method: "PUT", body: { locale, data: banners } });
      if (!bannersResponse.ok) {
        setError(failureText(bannersResponse.status, bannersResponse.body));
        return;
      }
    }
    setBaseline(JSON.stringify({ draft, banners }));
    setNotice("Kaydedildi.");
  }

  async function resetBlock() {
    const query = localized ? `?locale=${locale}` : "";
    const response = await p5(`hq/site/blocks/${block}${query}`, { method: "DELETE" });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    const homepage = getHomepageContent(contentLocale(locale)) as BuiltinHomepage;
    const next = shape(defaultBlockData(block, homepage) ?? emptyBlock(block), block);
    setDraft(next);
    setRows((current) => current.filter((row) => row.locale !== (localized ? locale : null)));
    setBaseline(JSON.stringify({ draft: next, banners }));
    setNotice("Varsayılan içeriğe dönüldü.");
  }

  if (loading) return <Skeleton label="Yükleniyor" />;
  const analyticsErrors = block === "analytics" ? analyticsFieldError(draft as AnalyticsDraft) : {};

  return (
    <div className="web-sheet">
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {localized ? (
        <div className="web-row">
          {["tr", "en", "de"].map((code) => (
            <button key={code} className={locale === code ? "glass-btn" : "glass-btn-lite"} type="button" onClick={() => requestLocale(code)}>
              {code.toUpperCase()}
            </button>
          ))}
          {locale !== "tr" ? (
            <button className="glass-btn-lite" type="button" onClick={copyFromTurkish}>
              TR&apos;den kopyala
            </button>
          ) : null}
        </div>
      ) : null}
      <Editor block={block} draft={draft} setDraft={setDraft} errors={analyticsErrors} />
      {showBanners ? (
        <SlidesEditor
          draft={banners}
          setDraft={setBanners}
          heading="Banner (slider boşsa gösterilir)"
          note="Slider boşsa sitede bu banner gösterilir."
        />
      ) : null}
      <div className="web-row">
        <button className="glass-btn" type="button" disabled={saving} aria-busy={saving} onClick={() => void save()}>{saving ? "Kaydediliyor…" : block === "slider" ? "Yayına al" : "Kaydet"}</button>
        <button className="glass-btn-lite" type="button" disabled={saving} onClick={() => setResetOpen(true)}>Varsayılana dön</button>
      </div>
      <ConfirmDialog
        open={pendingLocale !== null}
        title="Dil değiştir"
        message="Kaydedilmemiş değişiklik var. Yine de dil değiştirilsin mi?"
        confirmLabel="Değiştir"
        onConfirm={() => {
          if (pendingLocale) setLocale(pendingLocale);
          setPendingLocale(null);
        }}
        onCancel={() => setPendingLocale(null)}
      />
      <ConfirmDialog
        open={resetOpen}
        title="Varsayılana dön"
        message="Varsayılana dönülsün mü?"
        confirmLabel="Varsayılana dön"
        onConfirm={() => {
          setResetOpen(false);
          void resetBlock();
        }}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}

function Editor({
  block,
  draft,
  setDraft,
  errors,
}: {
  block: string;
  draft: Record<string, unknown>;
  setDraft: (next: Record<string, unknown>) => void;
  errors: Partial<Record<string, string>>;
}) {
  if (block === "menus") return <MenusEditor draft={draft} setDraft={setDraft} />;
  if (block === "homepage") return <HomepageEditor draft={draft} setDraft={setDraft} />;
  if (block === "slider" || block === "banners") return <SlidesEditor draft={draft} setDraft={setDraft} heading="Slider Ayarları" />;
  if (block === "seo") return <SeoEditor draft={draft} setDraft={setDraft} />;
  if (block === "faq") return <FaqEditor draft={draft} setDraft={setDraft} />;
  if (block === "contact") return <ContactEditor draft={draft} setDraft={setDraft} />;
  if (block === "social") return <SocialEditor draft={draft} setDraft={setDraft} />;
  if (block === "analytics") return <AnalyticsEditor draft={draft} setDraft={setDraft} errors={errors} />;
  if (block === "legal") return <LegalEditor draft={draft} setDraft={setDraft} />;
  if (block === "footer") return <FooterEditor draft={draft} setDraft={setDraft} />;
  return null;
}

function MenusEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const header = arrayOf(draft.header);
  const footer = arrayOf(draft.footer);
  return (
    <div className="web-stack">
      <h3>Menüler</h3>
      {header.map((item, index) => {
        const children = arrayOf(item.children);
        const urlError = menuUrlError(textOf(item, "url"));
        return (
          <div className="web-stack" key={`h-${index}`}>
            <div className="web-row">
              <input aria-label="Etiket" value={textOf(item, "label")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, label: event.target.value }) })} />
              <input aria-label="Adres" value={textOf(item, "url")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, url: event.target.value }) })} />
              <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: moveItem(header, index, -1) })}>Yukarı</button>
              <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: moveItem(header, index, 1) })}>Aşağı</button>
              <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: header.filter((_, itemIndex) => itemIndex !== index) })}>Sil</button>
              <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: updateAt(header, index, { ...item, children: [...children, { label: "", url: "" }] }) })}>Alt menü ekle</button>
            </div>
            {urlError ? <span role="alert">{urlError}</span> : null}
            {children.map((child, childIndex) => {
              const childError = menuUrlError(textOf(child, "url"));
              return (
                <div className="web-row" key={`c-${index}-${childIndex}`}>
                  <input aria-label="Alt etiket" value={textOf(child, "label")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, children: updateAt(children, childIndex, { ...child, label: event.target.value }) }) })} />
                  <input aria-label="Alt adres" value={textOf(child, "url")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, children: updateAt(children, childIndex, { ...child, url: event.target.value }) }) })} />
                  <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: updateAt(header, index, { ...item, children: children.filter((_, itemIndex) => itemIndex !== childIndex) }) })}>Sil</button>
                  {childError ? <span role="alert">{childError}</span> : null}
                </div>
              );
            })}
          </div>
        );
      })}
      <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: [...header, { label: "", url: "", children: [] }] })}>Satır ekle</button>
      <h3>Footer</h3>
      {footer.map((item, index) => {
        const links = arrayOf(item.links);
        return (
          <div className="web-stack" key={`f-${index}`}>
            <div className="web-row">
              <input aria-label="Başlık" value={textOf(item, "title")} onChange={(event) => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, title: event.target.value }) })} />
              <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, footer: footer.filter((_, itemIndex) => itemIndex !== index) })}>Sil</button>
            </div>
            {links.map((link, linkIndex) => {
              const linkError = menuUrlError(textOf(link, "url"));
              return (
                <div className="web-row" key={`fl-${index}-${linkIndex}`}>
                  <input aria-label="Bağlantı etiketi" value={textOf(link, "label")} onChange={(event) => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, links: updateAt(links, linkIndex, { ...link, label: event.target.value }) }) })} />
                  <input aria-label="Bağlantı adresi" value={textOf(link, "url")} onChange={(event) => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, links: updateAt(links, linkIndex, { ...link, url: event.target.value }) }) })} />
                  <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, links: links.filter((_, itemIndex) => itemIndex !== linkIndex) }) })}>Sil</button>
                  {linkError ? <span role="alert">{linkError}</span> : null}
                </div>
              );
            })}
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, links: [...links, { label: "", url: "" }] }) })}>Bağlantı ekle</button>
          </div>
        );
      })}
      <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, footer: [...footer, { title: "", links: [] }] })}>Sütun ekle</button>
    </div>
  );
}

function HomepageEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const sections = arrayOf(draft.sections);
  const keys = sections.length > 0 ? sections : HOMEPAGE_SECTION_KEYS.map((key) => ({ key, visible: true }));
  return (
    <div className="web-stack">
      <h3>Anasayfa Düzeni</h3>
      {keys.map((item, index) => {
        const key = textOf(item, "key");
        if (key === "news") return null;
        const label = HOMEPAGE_SECTION_LABELS[key as keyof typeof HOMEPAGE_SECTION_LABELS] ?? key;
        return (
          <div className="web-row" key={key || index}>
            <span>{label}</span>
            <label>
              Görünür
              <input
                type="checkbox"
                checked={item.visible !== false}
                onChange={(event) => setDraft({ ...draft, sections: updateAt(keys, index, { ...item, visible: event.target.checked }) })}
              />
            </label>
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, sections: moveItem(keys, index, -1) })}>Yukarı</button>
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, sections: moveItem(keys, index, 1) })}>Aşağı</button>
          </div>
        );
      })}
    </div>
  );
}

function SlidesEditor({
  draft,
  setDraft,
  heading,
  note,
}: {
  draft: Record<string, unknown>;
  setDraft: (next: Record<string, unknown>) => void;
  heading: string;
  note?: string;
}) {
  const slides = arrayOf(draft.slides);
  const [error, setError] = useState("");

  async function upload(file: File): Promise<string | null> {
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form("hq/site/media", form);
    const data = isRecord(response.body.data) ? response.body.data : null;
    if (!response.ok || !data) {
      setError(failureText(response.status, response.body));
      return null;
    }
    const url = textOf(data, "url") || textOf(data, "path");
    if (!url) {
      setError("Kaydedilemedi, tekrar deneyin.");
      return null;
    }
    setError("");
    return url;
  }

  async function addFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const added: Record<string, unknown>[] = [];
    for (const file of Array.from(list)) {
      const url = await upload(file);
      if (!url) break;
      added.push({ title: "", subtitle: "", image_url: url, button_url: "", button_label: "", visible: true });
    }
    if (added.length > 0) setDraft({ ...draft, slides: [...slides, ...added] });
  }

  async function replace(index: number, file: File | null) {
    if (!file) return;
    const url = await upload(file);
    const current = slides[index];
    if (!url || !current) return;
    setDraft({ ...draft, slides: updateAt(slides, index, { ...current, image_url: url }) });
  }

  return (
    <div
      className="web-stack"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void addFiles(event.dataTransfer.files);
      }}
    >
      <h3>{heading}</h3>
      {note ? <p>{note}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {slides.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      {slides.map((slide, index) => (
        <div className="web-slide web-stack" key={`s-${index}`}>
          {textOf(slide, "image_url") ? <img src={textOf(slide, "image_url")} alt="" width={96} height={64} /> : null}
          <label>Başlık<input aria-label="Başlık" value={textOf(slide, "title")} onChange={(event) => setDraft({ ...draft, slides: updateAt(slides, index, { ...slide, title: event.target.value }) })} /></label>
          <label>Alt metin<input aria-label="Alt metin" value={textOf(slide, "subtitle")} onChange={(event) => setDraft({ ...draft, slides: updateAt(slides, index, { ...slide, subtitle: event.target.value }) })} /></label>
          <label>Bağlantı<input aria-label="Bağlantı" value={textOf(slide, "button_url")} onChange={(event) => setDraft({ ...draft, slides: updateAt(slides, index, { ...slide, button_url: event.target.value }) })} /></label>
          <label>Düğme metni<input aria-label="Düğme metni" value={textOf(slide, "button_label")} onChange={(event) => setDraft({ ...draft, slides: updateAt(slides, index, { ...slide, button_label: event.target.value }) })} /></label>
          <label>
            Görünür
            <input type="checkbox" checked={slide.visible !== false} onChange={(event) => setDraft({ ...draft, slides: updateAt(slides, index, { ...slide, visible: event.target.checked }) })} />
          </label>
          <label>
            Görseli değiştir
            <input aria-label="Görseli değiştir" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void replace(index, event.target.files?.[0] ?? null)} />
          </label>
          <div className="web-row">
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: moveItem(slides, index, -1) })}>Yukarı</button>
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: moveItem(slides, index, 1) })}>Aşağı</button>
            <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: slides.filter((_, item) => item !== index) })}>Sil</button>
          </div>
        </div>
      ))}
      <label>
        Slayt ekle
        <input aria-label="Slayt ekle" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void addFiles(event.target.files)} />
      </label>
    </div>
  );
}

function SeoEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const keywords = Array.isArray(draft.keywords) ? draft.keywords.filter((item): item is string => typeof item === "string") : [];
  return (
    <div className="web-grid">
      <label>Başlık<input value={textOf(draft, "title")} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      <label>Açıklama<textarea value={textOf(draft, "description")} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
      <KeywordField keywords={keywords} onChange={(next) => setDraft({ ...draft, keywords: next })} />
      <label>OG görsel<input value={textOf(draft, "og_image_url")} onChange={(event) => setDraft({ ...draft, og_image_url: event.target.value })} /></label>
    </div>
  );
}

function KeywordField({ keywords, onChange }: { keywords: string[]; onChange: (next: string[]) => void }) {
  const [chip, setChip] = useState("");
  function commit(raw: string) {
    const next = commitChips(keywords, raw);
    if (next.length !== keywords.length) onChange(next);
    setChip("");
  }
  return (
    <label>
      Anahtar kelimeler
      <input
        value={chip}
        onChange={(event) => {
          const value = event.target.value;
          if (value.includes(",")) commit(value);
          else setChip(value);
        }}
        onBlur={() => {
          if (chip.trim()) commit(chip);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          commit(chip);
        }}
      />
      <span className="web-row">
        {keywords.map((word, index) => (
          <span className="web-chip" key={`${word}-${index}`}>
            {word}
            <button type="button" aria-label="Kaldır" onClick={() => onChange(keywords.filter((_, item) => item !== index))}>×</button>
          </span>
        ))}
      </span>
    </label>
  );
}

function FaqEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const items = arrayOf(draft.items);
  const [removing, setRemoving] = useState<number | null>(null);
  return (
    <div className="web-stack">
      {items.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      {items.map((item, index) => (
        <div className="web-stack" key={`q-${index}`}>
          <input aria-label="Soru" value={textOf(item, "question")} onChange={(event) => setDraft({ ...draft, items: updateAt(items, index, { ...item, question: event.target.value }) })} />
          <textarea aria-label="Cevap" value={textOf(item, "answer")} onChange={(event) => setDraft({ ...draft, items: updateAt(items, index, { ...item, answer: event.target.value }) })} />
          <div className="web-row">
            <button className="glass-btn-danger" type="button" aria-haspopup="dialog" onClick={() => setRemoving(index)}>Sil</button>
          </div>
        </div>
      ))}
      <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, items: [...items, { question: "", answer: "" }] })}>Soru ekle</button>
      {typeof document !== "undefined" && removing !== null ? createPortal(
        <div style={{ position: "relative", zIndex: 10000 }}>
          <Sheet open title="Soruyu sil" onClose={() => setRemoving(null)} className="glass-confirm">
            <p>
              {textOf(items[removing] ?? {}, "question").trim() || "Bu soru"} listeden kaldırılacak. Değişikliğin sitede geçerli olması için «Kaydet» ile kaydedin.
            </p>
            <div className="glass-actions">
              <button className="glass-btn-lite" type="button" onClick={() => setRemoving(null)}>Vazgeç</button>
              <button
                className="glass-btn-danger"
                type="button"
                onClick={() => {
                  setDraft({ ...draft, items: items.filter((_, i) => i !== removing) });
                  setRemoving(null);
                }}
              >
                Sil
              </button>
            </div>
          </Sheet>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function ContactEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const fields = ["address", "phone", "email", "whatsapp", "map_url", "working_hours"] as const;
  const labels: Record<(typeof fields)[number], string> = {
    address: "Adres",
    phone: "Telefon",
    email: "E-posta",
    whatsapp: "WhatsApp",
    map_url: "Harita",
    working_hours: "Çalışma saatleri",
  };
  return (
    <div className="web-grid">
      {fields.map((field) => (
        <label key={field}>
          {labels[field]}
          <input value={textOf(draft, field)} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} />
        </label>
      ))}
    </div>
  );
}

function SocialEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const fields = [
    ["facebook", "Facebook"],
    ["instagram", "Instagram"],
    ["x", "X (Twitter)"],
    ["linkedin", "LinkedIn"],
    ["youtube", "YouTube"],
    ["tiktok", "TikTok"],
  ] as const;
  return (
    <div className="web-grid">
      {fields.map(([field, label]) => (
        <label key={field}>
          {label}
          <input value={textOf(draft, field)} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} />
        </label>
      ))}
    </div>
  );
}

function AnalyticsEditor({
  draft,
  setDraft,
  errors,
}: {
  draft: Record<string, unknown>;
  setDraft: (next: Record<string, unknown>) => void;
  errors: Partial<Record<string, string>>;
}) {
  return (
    <div className="web-grid">
      <label>GA4<input value={textOf(draft, "ga4_id")} onChange={(event) => setDraft({ ...draft, ga4_id: event.target.value })} />{errors.ga4_id ? <span>{errors.ga4_id}</span> : null}</label>
      <label>GTM<input value={textOf(draft, "gtm_id")} onChange={(event) => setDraft({ ...draft, gtm_id: event.target.value })} />{errors.gtm_id ? <span>{errors.gtm_id}</span> : null}</label>
      <label>Meta Pixel<input value={textOf(draft, "meta_pixel_id")} onChange={(event) => setDraft({ ...draft, meta_pixel_id: event.target.value })} />{errors.meta_pixel_id ? <span>{errors.meta_pixel_id}</span> : null}</label>
      <label>
        Sohbet
        <select value={textOf(draft, "chat_provider") || "none"} onChange={(event) => setDraft({ ...draft, chat_provider: event.target.value })}>
          <option value="none">Yok</option>
          <option value="tawk">Tawk</option>
          <option value="crisp">Crisp</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
      </label>
      <label>Sohbet kimliği<input value={textOf(draft, "chat_id")} onChange={(event) => setDraft({ ...draft, chat_id: event.target.value })} />{errors.chat_id ? <span>{errors.chat_id}</span> : null}</label>
      <p>{ANALYTICS_HINT}</p>
    </div>
  );
}

function LegalEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const fields = [
    ["kvkk", "KVKK"],
    ["privacy", "Gizlilik"],
    ["cookies", "Çerez"],
    ["terms", "Hizmet sözleşmesi"],
  ] as const;
  return (
    <div className="web-stack">
      {fields.map(([field, label]) => (
        <label key={field}>
          {label}
          <textarea value={textOf(draft, field)} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} />
        </label>
      ))}
    </div>
  );
}

function FooterEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  return (
    <div className="web-stack">
      <label>Hakkında<textarea value={textOf(draft, "about")} onChange={(event) => setDraft({ ...draft, about: event.target.value })} /></label>
      <label>Telif<input value={textOf(draft, "copyright")} onChange={(event) => setDraft({ ...draft, copyright: event.target.value })} /></label>
    </div>
  );
}

function readRows(value: unknown): Row[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((row) => ({
    locale: typeof row.locale === "string" ? row.locale : null,
    data: isRecord(row.data) ? row.data : {},
  }));
}

function pick(rows: Row[], locale: string | null, block: string, homepage: BuiltinHomepage): Record<string, unknown> {
  const row = rows.find((item) => (locale === null ? item.locale === null : item.locale === locale));
  if (row) return { ...row.data };
  return defaultBlockData(block, homepage) ?? emptyBlock(block);
}

function shape(data: Record<string, unknown>, block: string): Record<string, unknown> {
  if (block === "homepage") return homeSections(data);
  return data;
}

function emptyBlock(block: string): Record<string, unknown> {
  if (block === "menus") return { header: [], footer: [] };
  if (block === "homepage") return { sections: HOMEPAGE_SECTION_KEYS.map((key) => ({ key, visible: true })) };
  if (block === "slider" || block === "banners") return { slides: [] };
  if (block === "faq") return { items: [] };
  if (block === "analytics") return { ga4_id: "", gtm_id: "", meta_pixel_id: "", chat_provider: "none", chat_id: "" };
  if (block === "seo") return { title: "", description: "", keywords: [] };
  return {};
}

function arrayOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function updateAt(items: Record<string, unknown>[], index: number, next: Record<string, unknown>): Record<string, unknown>[] {
  return items.map((item, itemIndex) => (itemIndex === index ? next : item));
}
