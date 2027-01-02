"use client";

import { Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { officeCall, rows } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { Drawer } from "@/components/portal/ui";
import { isRow, str, turkishDateTime, type Row } from "@/lib/contacts-screen";

import styles from "./contacts.module.css";

type Meta = { window_open: boolean; templates: { name: string; label: string }[] };

export function WhatsappDrawer({ contactId, contactName, onClose }: { contactId: number; contactName: string; onClose: () => void }) {
  const { officeId, notice } = useOffice();
  const [messages, setMessages] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta>({ window_open: false, templates: [] });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [template, setTemplate] = useState("portfolio_share");

  const load = useCallback(async () => {
    try {
      const payload = (await officeCall("whatsapp/messages?contact_id=" + contactId, officeId)) as Row;
      setMessages(rows(payload));
      const m = isRow(payload.meta) ? payload.meta : {};
      setMeta({
        window_open: m.window_open === true,
        templates: Array.isArray(m.templates) ? m.templates.filter(isRow).map((t) => ({ name: str(t.name), label: str(t.label) || str(t.name) })) : [],
      });
    } catch {
      // Sohbet yüklenemezse boş gösterilir.
    }
  }, [contactId, officeId]);

  useEffect(() => {
    setLoading(true);
    void load().finally(() => setLoading(false));
    const timer = window.setInterval(() => { void load(); }, 8000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function send() {
    const text = draft.trim();
    if (meta.window_open && !text) return;
    setSending(true);
    try {
      await officeCall("whatsapp/send-message", officeId, { method: "POST", body: {
        contact_id: contactId,
        ...(meta.window_open ? { message_body: text } : { template_name: template }),
      } });
      setDraft("");
      await load();
      notice("WhatsApp mesajı gönderildi");
    } catch (e) {
      notice("Hata: " + (e instanceof Error ? e.message : "Gönderilemedi"));
    } finally {
      setSending(false);
    }
  }

  async function quick(key: "portfolio" | "appointment") {
    if (!meta.window_open) {
      setTemplate(key === "appointment" ? "appointment_invite" : "portfolio_share");
      return;
    }
    if (key === "portfolio") {
      try {
        const composed = (await officeCall("whatsapp/compose", officeId, { method: "POST", body: { contact_id: contactId, message_body: "Merhaba, size uygun portföyleri hemen iletebilirim. Hangi semt ve bütçe aralığını tercih edersiniz?" } })) as Row;
        const data = isRow(composed.data) ? composed.data : composed;
        setDraft(str(data.message_body) || "Merhaba, size uygun portföyleri hemen iletebilirim.");
      } catch {
        setDraft("Merhaba, size uygun portföyleri hemen iletebilirim.");
      }
      return;
    }
    setDraft("Merhaba, uygun bir saatte portföy gösterimi için randevu oluşturalım. Size uygun gün ve saat nedir?");
  }

  const templates = meta.templates.length ? meta.templates : [{ name: "portfolio_share", label: "Portföy paylaş" }];

  return (
    <Drawer
      open
      onClose={onClose}
      title="WhatsApp Sohbet"
      subtitle={contactName || "Kişi #" + contactId}
      footer={(
        <div className={styles.formGrid}>
          {!meta.window_open ? <div className={styles.notice}>24 saatlik serbest mesajlaşma süresi doldu. Sadece onaylı şablon gönderebilirsiniz.</div> : null}
          <div className={styles.chips}>
            <button type="button" className={styles.chip} onClick={() => { void quick("portfolio"); }}>🏠 Portföy Gönder</button>
            <button type="button" className={styles.chip} onClick={() => { void quick("appointment"); }}>📅 Randevu Oluştur</button>
          </div>
          {meta.window_open ? (
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <textarea data-ui="" className={styles.input} rows={2} value={draft} placeholder="Mesaj yazın…" aria-label="Mesaj" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
              <button type="button" className={styles.primary} disabled={sending} onClick={() => { void send(); }}><Send size={16} aria-hidden="true" />Gönder</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8 }}>
              <select data-ui="" className={styles.input} aria-label="Şablon" value={template} onChange={(e) => setTemplate(e.target.value)}>
                {templates.map((t) => <option key={t.name} value={t.name}>{t.label}</option>)}
              </select>
              <button type="button" className={styles.primary} disabled={sending} onClick={() => { void send(); }}><Send size={16} aria-hidden="true" />Şablon Gönder</button>
            </div>
          )}
        </div>
      )}
    >
      {loading && messages.length === 0 ? <p className={styles.muted}>Sohbet yükleniyor…</p> : messages.length === 0 ? (
        <p className={styles.muted}>Bu kişiyle henüz WhatsApp mesajı yok.</p>
      ) : (
        <div className={styles.chat}>
          {messages.map((msg) => {
            const out = msg.direction === "outbound";
            return (
              <div key={String(msg.id)} className={styles.bubble + " " + (out ? styles.bubbleOut : styles.bubbleIn)}>
                {str(msg.message_body)}
                <span className={styles.bubbleTime}>{msg.created_at ? turkishDateTime(msg.created_at) : ""}{out && msg.status ? " · " + str(msg.status) : ""}</span>
              </div>
            );
          })}
        </div>
      )}
    </Drawer>
  );
}
