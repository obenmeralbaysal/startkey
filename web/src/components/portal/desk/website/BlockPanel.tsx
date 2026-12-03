"use client";

import { useEffect, useState } from "react";

import { Skeleton } from "@/components/portal/office/ui";
import {
  ANALYTICS_HINT,
  HOMEPAGE_SECTION_KEYS,
  LOCALIZED_BLOCKS,
  analyticsFieldError,
  analyticsPayload,
  moveItem,
  type AnalyticsDraft,
} from "@/lib/desk-website";

import { failureText, isRecord, p5, p5Form, textOf } from "./api";

type Row = { locale: string | null; data: Record<string, unknown> };

export function BlockPanel({ block, showBanners = false }: { block: string; showBanners?: boolean }) {
  const localized = LOCALIZED_BLOCKS.has(block);
  const [locale, setLocale] = useState("tr");
  const [rows, setRows] = useState<Row[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [banners, setBanners] = useState<Record<string, unknown>>({ slides: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void p5("hq/site/blocks").then((response) => {
      if (cancelled) return;
      setLoading(false);
      if (!response.ok) {
        setError(failureText(response.status, response.body));
        return;
      }
      const blocks = isRecord(response.body.data) ? response.body.data.blocks : null;
      const bag = isRecord(blocks) ? blocks : {};
      const next = readRows(bag[block]);
      setRows(next);
      setDraft(pick(next, localized ? locale : null, block));
      if (showBanners) setBanners(pick(readRows(bag.banners), locale, "banners"));
    });
    return () => {
      cancelled = true;
    };
  }, [block, locale, localized, showBanners]);

  function copyFromTurkish() {
    const source = rows.find((row) => row.locale === "tr");
    if (source) setDraft(structuredClone(source.data));
  }

  async function save() {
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
    setNotice("Kaydedildi.");
  }

  async function resetBlock() {
    if (!window.confirm("Varsayılana dönülsün mü?")) return;
    const query = localized ? `?locale=${locale}` : "";
    const response = await p5(`hq/site/blocks/${block}${query}`, { method: "DELETE" });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    setDraft(emptyBlock(block));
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
            <button key={code} className={locale === code ? "glass-btn" : "glass-btn-lite"} type="button" onClick={() => setLocale(code)}>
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
        <div>
          <h3>Banner</h3>
          <SlidesEditor draft={banners} setDraft={setBanners} />
        </div>
      ) : null}
      <div className="web-row">
        <button className="glass-btn" type="button" onClick={() => void save()}>Kaydet</button>
        <button className="glass-btn-lite" type="button" onClick={() => void resetBlock()}>Varsayılana dön</button>
      </div>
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
  if (block === "slider" || block === "banners") return <SlidesEditor draft={draft} setDraft={setDraft} />;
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
      {header.map((item, index) => (
        <div className="web-row" key={`h-${index}`}>
          <input aria-label="Etiket" value={textOf(item, "label")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, label: event.target.value }) })} />
          <input aria-label="Adres" value={textOf(item, "url")} onChange={(event) => setDraft({ ...draft, header: updateAt(header, index, { ...item, url: event.target.value }) })} />
          <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: moveItem(header, index, -1) })}>Yukarı</button>
          <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: moveItem(header, index, 1) })}>Aşağı</button>
        </div>
      ))}
      <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, header: [...header, { label: "", url: "" }] })}>Satır ekle</button>
      <h3>Footer</h3>
      {footer.map((item, index) => (
        <div className="web-row" key={`f-${index}`}>
          <input aria-label="Başlık" value={textOf(item, "title")} onChange={(event) => setDraft({ ...draft, footer: updateAt(footer, index, { ...item, title: event.target.value }) })} />
        </div>
      ))}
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
      {keys.map((item, index) => (
        <div className="web-row" key={textOf(item, "key") || index}>
          <span>{textOf(item, "key")}</span>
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
      ))}
    </div>
  );
}

function SlidesEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const slides = arrayOf(draft.slides);
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");

  async function onFile(file: File | null) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form("hq/site/media", form);
    const data = isRecord(response.body.data) ? response.body.data : null;
    if (response.ok && data) setImage(textOf(data, "url"));
  }

  return (
    <div className="web-stack">
      <h3>Slider Ayarları</h3>
      {slides.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      {slides.map((slide, index) => (
        <div className="web-row" key={`s-${index}`}>
          <span>{textOf(slide, "title") || "Slayt"}</span>
          <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: moveItem(slides, index, -1) })}>Yukarı</button>
          <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: moveItem(slides, index, 1) })}>Aşağı</button>
          <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, slides: slides.filter((_, item) => item !== index) })}>Sil</button>
        </div>
      ))}
      {open ? (
        <div className="web-stack">
          <input aria-label="Başlık" value={title} onChange={(event) => setTitle(event.target.value)} />
          <input aria-label="Alt metin" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />
          <input aria-label="Görsel" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void onFile(event.target.files?.[0] ?? null)} />
          {image ? <img src={image} alt="" width={120} /> : null}
          <button
            className="glass-btn"
            type="button"
            onClick={() => {
              setDraft({ ...draft, slides: [...slides, { title, subtitle, image_url: image, visible: true }] });
              setOpen(false);
              setTitle("");
              setSubtitle("");
              setImage("");
            }}
          >
            Kaydet
          </button>
        </div>
      ) : (
        <button className="glass-btn" type="button" onClick={() => setOpen(true)}>Slayt Ekle</button>
      )}
    </div>
  );
}

function SeoEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const keywords = Array.isArray(draft.keywords) ? draft.keywords.filter((item): item is string => typeof item === "string") : [];
  const [chip, setChip] = useState("");
  return (
    <div className="web-grid">
      <label>Başlık<input value={textOf(draft, "title")} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      <label>Açıklama<textarea value={textOf(draft, "description")} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
      <label>
        Anahtar kelimeler
        <input
          value={chip}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            const next = chip.trim();
            if (!next) return;
            setDraft({ ...draft, keywords: [...keywords, next] });
            setChip("");
          }}
          onChange={(event) => setChip(event.target.value)}
        />
      </label>
      <div className="web-row">{keywords.map((word) => <span key={word}>{word}</span>)}</div>
      <label>OG görsel<input value={textOf(draft, "og_image_url")} onChange={(event) => setDraft({ ...draft, og_image_url: event.target.value })} /></label>
    </div>
  );
}

function FaqEditor({ draft, setDraft }: { draft: Record<string, unknown>; setDraft: (next: Record<string, unknown>) => void }) {
  const items = arrayOf(draft.items);
  return (
    <div className="web-stack">
      {items.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      {items.map((item, index) => (
        <div className="web-stack" key={`q-${index}`}>
          <input aria-label="Soru" value={textOf(item, "question")} onChange={(event) => setDraft({ ...draft, items: updateAt(items, index, { ...item, question: event.target.value }) })} />
          <textarea aria-label="Cevap" value={textOf(item, "answer")} onChange={(event) => setDraft({ ...draft, items: updateAt(items, index, { ...item, answer: event.target.value }) })} />
        </div>
      ))}
      <button className="glass-btn-lite" type="button" onClick={() => setDraft({ ...draft, items: [...items, { question: "", answer: "" }] })}>Soru ekle</button>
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
  const fields = ["facebook", "instagram", "x", "linkedin", "youtube", "tiktok"] as const;
  return (
    <div className="web-grid">
      {fields.map((field) => (
        <label key={field}>
          {field}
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

function pick(rows: Row[], locale: string | null, block: string): Record<string, unknown> {
  const row = rows.find((item) => (locale === null ? item.locale === null : item.locale === locale));
  return row ? { ...row.data } : emptyBlock(block);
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
