"use client";

import { useEffect, useState } from "react";

import { ErrorNote } from "@/components/portal/common/ErrorNote";
import { OfficeError, officeCall, type OfficeRecord } from "@/components/portal/office/api";
import {
  aiFailureMessage,
  defaultTargetLocale,
  listingTextBody,
  localeLabel,
  money,
  storedTranslations,
  textSuggestion,
  translateBody,
  translationSaveBody,
  translationSuggestions,
  turkishSaveBody,
  validTargetLocale,
  valuationBody,
  valuationSuggestion,
  TRANSLATE_LOCALES,
  type LocaleText,
  type TextSuggestion,
  type ValuationSuggestion,
} from "@/components/portal/office/listing-ai-logic";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";

type Pending = "write" | "translate" | "value" | "save" | null;

type TextPreview = {
  kind: "text";
  locale: string;
  byLocale: Record<string, LocaleText>;
  notice: string;
  usageId: number | null;
};

export function ListingDescriptions({ id, portfolio, onSaved }: { id: string; portfolio: OfficeRecord | null; onSaved: () => void }) {
  const { officeId } = useOffice();
  const stored = useData(`portfolios/${id}/listing-translations`);
  const [locale, setLocale] = useState("tr");
  const [drafts, setDrafts] = useState<Record<string, LocaleText>>({ tr: { title: "", description: "" } });
  const [seeded, setSeeded] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [targets, setTargets] = useState<string[]>(["en"]);
  const [textPreview, setTextPreview] = useState<TextPreview | null>(null);
  const [valuePreview, setValuePreview] = useState<ValuationSuggestion | null>(null);

  useEffect(() => {
    setSeeded(false);
    setLocale("tr");
    setTextPreview(null);
    setValuePreview(null);
    setPicker(false);
  }, [id]);

  useEffect(() => {
    if (seeded || !portfolio || stored.data === undefined) return;
    const translations = storedTranslations(stored.data);
    setDrafts((current) => {
      const next: Record<string, LocaleText> = {
        tr: filled(current.tr) ? current.tr : { title: asText(portfolio.title), description: asText(portfolio.description) },
        ...translations,
      };
      for (const [code, value] of Object.entries(current)) {
        if (code !== "tr" && filled(value)) next[code] = value;
      }
      return next;
    });
    setSeeded(true);
  }, [id, portfolio, seeded, stored.data]);

  const locales = ["tr", ...Object.keys(drafts).filter((code) => code !== "tr"), ...Object.keys(textPreview?.byLocale ?? {}).filter((code) => code !== "tr" && !(code in drafts))];
  const uniqueLocales = locales.filter((code, index) => locales.indexOf(code) === index);
  const draft = drafts[locale] ?? { title: "", description: "" };
  const previewLocale = textPreview && textPreview.byLocale[locale] ? locale : textPreview ? Object.keys(textPreview.byLocale)[0] : "";
  const previewText = textPreview && previewLocale ? textPreview.byLocale[previewLocale] : null;

  function setDraft(next: LocaleText) {
    setDrafts((current) => ({ ...current, [locale]: next }));
  }

  function fields(): Record<string, unknown> {
    return { ...(portfolio ?? {}), title: draft.title, description: draft.description };
  }

  async function run(kind: Exclude<Pending, null>, action: () => Promise<void>) {
    if (pending === kind) return;
    setPending(kind);
    setError("");
    try {
      await action();
    } catch (caught) {
      const status = caught instanceof OfficeError ? caught.status : 0;
      const message = caught instanceof Error ? caught.message : "";
      setError(aiFailureMessage(status, { message }) ?? (message || "İşlem tamamlanamadı."));
    } finally {
      setPending((current) => (current === kind ? null : current));
    }
  }

  function showText(suggestion: TextSuggestion) {
    setValuePreview(null);
    setLocale(suggestion.locale);
    setTextPreview({
      kind: "text",
      locale: suggestion.locale,
      byLocale: { [suggestion.locale]: { title: suggestion.title, description: suggestion.description } },
      notice: suggestion.notice,
      usageId: suggestion.usageId,
    });
  }

  return (
    <section className="sk-ai" aria-label="Açıklamalar">
      <h3>Açıklamalar</h3>
      {error ? <ErrorNote message={error} /> : null}
      <div className="sk-ai-layout">
        <div className="sk-ai-form">
          <div className="sk-ai-tabs" role="tablist" aria-label="Dil">
            {uniqueLocales.map((code) => (
              <button key={code} className="glass-btn-lite" type="button" role="tab" aria-selected={code === locale} onClick={() => setLocale(code)}>
                {localeLabel(code)}
              </button>
            ))}
          </div>
          <label>
            İlan Başlık
            <input value={draft.title} maxLength={300} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label>
            İlan Açıklama
            <textarea value={draft.description} maxLength={10000} rows={8} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
          </label>
          <div className="glass-actions">
            <button className="glass-btn" type="button" aria-busy={pending === "write"} onClick={() => run("write", async () => {
              const payload = await officeCall("ai/listing-text", officeId, { method: "POST", body: listingTextBody(Number(id), locale, fields()) });
              const suggestion = textSuggestion(payload);
              if (!suggestion) throw new Error("Öneri alınamadı.");
              showText(suggestion);
            })}>
              {pending === "write" ? "Yazılıyor" : "Açıklama yaz"}
            </button>
            <button className="glass-btn-lite" type="button" onClick={() => {
              setTargets([defaultTargetLocale(locale)]);
              setPicker(true);
            }}>
              Çevir
            </button>
            <button className="glass-btn-lite" type="button" aria-busy={pending === "value"} onClick={() => run("value", async () => {
              const payload = await officeCall("ai/valuation", officeId, { method: "POST", body: valuationBody(Number(id), fields()) });
              const suggestion = valuationSuggestion(payload);
              if (!suggestion) throw new Error("Değerleme alınamadı.");
              setTextPreview(null);
              setValuePreview(suggestion);
            })}>
              {pending === "value" ? "Hesaplanıyor" : "Değerle"}
            </button>
            <button className="glass-btn" type="button" aria-busy={pending === "save"} onClick={() => run("save", async () => {
              if (locale === "tr") {
                await officeCall(`portfolios/${id}`, officeId, { method: "PUT", body: turkishSaveBody(draft.title, draft.description) });
              } else {
                await officeCall(`portfolios/${id}/listing-translations`, officeId, { method: "PUT", body: translationSaveBody(locale, draft.title, draft.description) });
              }
              onSaved();
            })}>
              {pending === "save" ? "Kaydediliyor" : "Kaydet"}
            </button>
          </div>
          {picker ? (
            <fieldset className="sk-ai-picker">
              <legend>Hedef dil</legend>
              {TRANSLATE_LOCALES.filter((code) => code !== locale).map((code) => (
                <label key={code}>
                  <input
                    type="checkbox"
                    checked={targets.includes(code)}
                    onChange={(event) => {
                      setTargets((current) => {
                        if (event.target.checked) return current.includes(code) ? current : [...current, code];
                        return current.filter((item) => item !== code);
                      });
                    }}
                  />
                  {localeLabel(code)}
                </label>
              ))}
              <button className="glass-btn" type="button" aria-busy={pending === "translate"} onClick={() => run("translate", async () => {
                const chosen = targets.filter((code) => validTargetLocale(code, locale));
                const body = translateBody(Number(id), locale, chosen, draft.title, draft.description);
                if (!body) throw new Error("Hedef dil seçin.");
                const payload = await officeCall("ai/translate", officeId, { method: "POST", body });
                const suggestion = translationSuggestions(payload);
                if (!suggestion) throw new Error("Çeviri alınamadı.");
                setValuePreview(null);
                const first = Object.keys(suggestion.byLocale)[0] ?? locale;
                setLocale(first);
                setTextPreview({ kind: "text", locale: first, byLocale: suggestion.byLocale, notice: suggestion.notice, usageId: suggestion.usageId });
                setPicker(false);
              })}>
                {pending === "translate" ? "Çevriliyor" : "Çevir"}
              </button>
              <button className="glass-btn-lite" type="button" onClick={() => setPicker(false)}>Vazgeç</button>
            </fieldset>
          ) : null}
        </div>
        <aside className="sk-ai-preview" aria-label="Önizleme">
          {previewText && textPreview ? (
            <>
              <p className="sk-ai-badge">Tahmini öneri</p>
              <p className="glass-muted">{textPreview.notice}</p>
              <label>
                İlan Başlık
                <input
                  value={previewText.title}
                  maxLength={300}
                  onChange={(event) => setTextPreview({ ...textPreview, byLocale: { ...textPreview.byLocale, [previewLocale]: { ...previewText, title: event.target.value } } })}
                />
              </label>
              <label>
                İlan Açıklama
                <textarea
                  value={previewText.description}
                  maxLength={10000}
                  rows={8}
                  onChange={(event) => setTextPreview({ ...textPreview, byLocale: { ...textPreview.byLocale, [previewLocale]: { ...previewText, description: event.target.value } } })}
                />
              </label>
              <div className="glass-actions">
                <button className="glass-btn" type="button" onClick={() => {
                  const next = textPreview.byLocale[previewLocale];
                  if (!next) return;
                  setDrafts((current) => ({ ...current, [previewLocale]: { title: next.title, description: next.description } }));
                  setLocale(previewLocale);
                  const usageId = textPreview.usageId;
                  if (usageId) {
                    officeCall(`ai/usages/${usageId}/applied`, officeId, { method: "POST", body: {} }).catch(() => undefined);
                  }
                }}>
                  Forma aktar
                </button>
                <button className="glass-btn-lite" type="button" onClick={() => setTextPreview(null)}>Vazgeç</button>
              </div>
            </>
          ) : null}
          {valuePreview ? (
            <>
              <p className="sk-ai-badge">Tahmini öneri</p>
              <p className="glass-muted">{valuePreview.notice}</p>
              <p>Aralık: {valuePreview.min == null || valuePreview.max == null ? "—" : `${money(valuePreview.min)} – ${money(valuePreview.max)} ${valuePreview.currency}`.trim()}</p>
              <p>Güven: {valuePreview.confidenceLabel || "—"}</p>
              {valuePreview.reason ? <p>{valuePreview.reason}</p> : null}
              <p>Dayanak: {valuePreview.basedOn.length > 0 ? valuePreview.basedOn.join(", ") : "—"}</p>
              <p>Eksik: {valuePreview.missing.length > 0 ? valuePreview.missing.join(", ") : "—"}</p>
              <p className="glass-muted">{valuePreview.disclaimer}</p>
              <div className="glass-actions">
                <button className="glass-btn-lite" type="button" onClick={() => setValuePreview(null)}>Vazgeç</button>
              </div>
            </>
          ) : null}
          {!previewText && !valuePreview ? <p className="glass-muted">Öneri burada görünür. Kayda yazılmaz.</p> : null}
        </aside>
      </div>
    </section>
  );
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function filled(value: LocaleText | undefined): boolean {
  return Boolean(value && (value.title !== "" || value.description !== ""));
}
