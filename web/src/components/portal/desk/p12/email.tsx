"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote, ExportButton, FilterBar } from "@/components/portal/common";
import { PreferenceMatrix } from "@/components/portal/desk/p12/preferences";
import { OfficeError, isRecord, officeCall, one, rows, text } from "@/components/portal/office/api";
import { ConfirmDialog, PageFrame, PasswordInput, Skeleton, useOffice } from "@/components/portal/office/ui";
import { emailSettingsBody, outboundBody, sentListPath, type EmailSettingsInput } from "@/lib/p12-email";

type MailTab = "compose" | "sent" | "settings";

const SENT_FILTERS = { q: "", date_from: "", date_to: "" };

const EMPTY_SETTINGS: EmailSettingsInput = {
  display_name: "",
  reply_to: "",
  signature: "",
  smtp_host: "",
  smtp_port: "",
  smtp_username: "",
  smtp_password: "",
  smtp_encryption: "none",
};

export function EmailScreen() {
  const [tab, setTab] = useState<MailTab>("compose");

  useEffect(() => {
    if (window.location.hash === "#tercihler") setTab("settings");
  }, []);

  return (
    <PageFrame title="E-Posta">
      <div className="p12-screen">
        <div className="p12-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "compose"} onClick={() => setTab("compose")}>Yeni E-Posta Gönder</button>
          <button type="button" role="tab" aria-selected={tab === "sent"} onClick={() => setTab("sent")}>Gönderilmiş Postalar</button>
          <button type="button" role="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}>Ayarlar</button>
        </div>
        {tab === "compose" ? <ComposeMail /> : null}
        {tab === "sent" ? <SentMail /> : null}
        {tab === "settings" ? <MailSettings /> : null}
      </div>
    </PageFrame>
  );
}

function ComposeMail() {
  const { officeId, notice } = useOffice();
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  async function send() {
    const built = outboundBody(to, subject, message);
    if (!built.ok) {
      setError(built.message);
      setConfirming(false);
      return;
    }
    setSending(true);
    try {
      await officeCall("outbound-emails", officeId || null, { method: "POST", body: built.body });
      setTo("");
      setSubject("");
      setMessage("");
      setError("");
      setConfirming(false);
      notice("E-posta gönderildi.");
    } catch (caught) {
      setError(failure(caught));
      setConfirming(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="glass-card p12-form" onSubmit={(event) => event.preventDefault()}>
      <h2>Yeni E-Posta Gönder</h2>
      <label>
        Kime
        <input value={to} inputMode="email" autoComplete="off" onChange={(event) => setTo(event.target.value)} />
      </label>
      <label>
        Konu
        <input value={subject} onChange={(event) => setSubject(event.target.value)} />
      </label>
      <label>
        İleti
        <textarea rows={6} value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      {error ? <ErrorNote message={error} /> : null}
      <button className="glass-btn" type="button" disabled={sending} onClick={() => {
        const built = outboundBody(to, subject, message);
        if (!built.ok) {
          setError(built.message);
          return;
        }
        setError("");
        setConfirming(true);
      }}
      >
        Gönder
      </button>
      <ConfirmDialog
        open={confirming}
        title="E-posta gönderilsin mi?"
        message="Gönderim yalnız bu onaydan sonra yapılır."
        confirmLabel={sending ? "Gönderiliyor…" : "Gönder"}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void send()}
      />
    </form>
  );
}

function SentMail() {
  return (
    <FilterBar filterKey="p12-outbound" defaults={SENT_FILTERS}>
      {({ values, setValues }) => <SentList values={values} setValues={setValues} />}
    </FilterBar>
  );
}

function SentList({
  values,
  setValues,
}: {
  values: typeof SENT_FILTERS;
  setValues: (next: typeof SENT_FILTERS) => void;
}) {
  const { officeId } = useOffice();
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    officeCall(sentListPath(values), officeId || null)
      .then((body) => {
        if (cancelled) return;
        setPayload(body);
        setError("");
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(failure(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, values]);

  const list = rows(payload);
  const exportRows = list.map((row) => ({
    subject: text(row, ["subject"]),
    to: Array.isArray(row.to_addresses) ? row.to_addresses.join(", ") : text(row, ["to_addresses"]),
    sent_at: text(row, ["sent_at", "created_at"]),
    status: text(row, ["status"]),
  }));

  return (
    <div className="p12-history">
      <label>
        Konu
        <input value={values.q} onChange={(event) => setValues({ ...values, q: event.target.value })} />
      </label>
      <label>
        Başlangıç
        <input type="date" value={values.date_from} onChange={(event) => setValues({ ...values, date_from: event.target.value })} />
      </label>
      <label>
        Bitiş
        <input type="date" value={values.date_to} onChange={(event) => setValues({ ...values, date_to: event.target.value })} />
      </label>
      {list.length > 0 ? (
        <ExportButton
          report="gonderilmis-postalar"
          columns={[
            { key: "subject", label: "Konu", type: "text" },
            { key: "to", label: "Kime", type: "text" },
            { key: "status", label: "Durum", type: "text" },
            { key: "sent_at", label: "Zaman", type: "text" },
          ]}
          rows={exportRows}
        />
      ) : null}
      {loading ? <Skeleton label="Postalar yükleniyor" /> : null}
      {error ? <ErrorNote message={error} /> : null}
      {!loading && !error && list.length === 0 ? <EmptyState message="Gönderilmiş posta yok." /> : null}
      {list.length > 0 ? (
        <ul className="p12-list">
          {list.map((row) => (
            <li key={text(row, ["id"])} className="glass-card">
              <strong>{text(row, ["subject"])}</strong>
              <span>{Array.isArray(row.to_addresses) ? row.to_addresses.filter((item) => typeof item === "string").join(", ") : ""}</span>
              <small className="glass-muted">{text(row, ["sent_at", "created_at"])}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function MailSettings() {
  const { officeId, notice } = useOffice();
  const [form, setForm] = useState<EmailSettingsInput>(EMPTY_SETTINGS);
  const [hasPassword, setHasPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    officeCall("email-settings", officeId || null)
      .then((payload) => {
        if (cancelled) return;
        const data = one(payload);
        if (!data) return;
        setHasPassword(data.has_password === true);
        setForm({
          display_name: text(data, ["display_name"]),
          reply_to: text(data, ["reply_to"]),
          signature: text(data, ["signature"]),
          smtp_host: text(data, ["smtp_host"]),
          smtp_port: data.smtp_port == null ? "" : String(data.smtp_port),
          smtp_username: text(data, ["smtp_username"]),
          smtp_password: "",
          smtp_encryption: text(data, ["smtp_encryption"]) || "none",
        });
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(failure(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  function patch(partial: Partial<EmailSettingsInput>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  async function save() {
    const built = emailSettingsBody(form);
    if (!built.ok) {
      setError(built.message);
      return;
    }
    try {
      const payload = await officeCall("email-settings", officeId || null, { method: "PUT", body: built.body });
      const data = one(payload);
      setHasPassword(isRecord(data) && data.has_password === true);
      patch({ smtp_password: "" });
      setError("");
      notice("E-posta ayarları kaydedildi.");
    } catch (caught) {
      setError(failure(caught));
    }
  }

  return (
    <form className="glass-card p12-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <h2>Ayarlar</h2>
      <label>
        Görünen ad
        <input value={form.display_name} onChange={(event) => patch({ display_name: event.target.value })} />
      </label>
      <label>
        Yanıt adresi
        <input type="email" value={form.reply_to} onChange={(event) => patch({ reply_to: event.target.value })} />
      </label>
      <label>
        İmza
        <textarea rows={3} value={form.signature} onChange={(event) => patch({ signature: event.target.value })} />
      </label>
      <label>
        SMTP sunucusu
        <input value={form.smtp_host} autoComplete="off" onChange={(event) => patch({ smtp_host: event.target.value })} />
      </label>
      <label>
        Port
        <input inputMode="numeric" value={form.smtp_port} onChange={(event) => patch({ smtp_port: event.target.value })} />
      </label>
      <label>
        Kullanıcı adı
        <input value={form.smtp_username} autoComplete="off" onChange={(event) => patch({ smtp_username: event.target.value })} />
      </label>
      <label>
        Şifre
        <PasswordInput value={form.smtp_password} autoComplete="new-password" onChange={(event) => patch({ smtp_password: event.target.value })} />
      </label>
      {hasPassword ? <p className="glass-muted">Kayıtlı şifre var</p> : null}
      <label>
        Şifreleme
        <select value={form.smtp_encryption} onChange={(event) => patch({ smtp_encryption: event.target.value })}>
          <option value="tls">tls</option>
          <option value="ssl">ssl</option>
          <option value="none">none</option>
        </select>
      </label>
      {error ? <ErrorNote message={error} /> : null}
      <button className="glass-btn" type="submit">Kaydet</button>
      <PreferenceMatrix />
    </form>
  );
}

function failure(error: unknown): string {
  if (error instanceof OfficeError && error.message.trim()) return error.message;
  return "İşlem tamamlanamadı.";
}
