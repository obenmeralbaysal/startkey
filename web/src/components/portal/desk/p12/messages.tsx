"use client";

import { useEffect, useState } from "react";

import { EmptyState, ErrorNote } from "@/components/portal/common";
import { OfficeError, officeCall, one, rows, text, type OfficeRecord } from "@/components/portal/office/api";
import { PageFrame, Skeleton, useOffice } from "@/components/portal/office/ui";
import {
  contactPath,
  conversationTitle,
  conversationUnread,
  filterConversations,
  lastPreview,
  messageBody,
  nextChatPane,
  type ChatRequest,
} from "@/lib/p12-messages";

type Thread = {
  id: string;
  title: string;
  preview: string;
  unread: number;
};

export function MessagesScreen() {
  const { officeId, userId } = useOffice();
  const [payload, setPayload] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [requested, setRequested] = useState<ChatRequest>(null);
  const [width, setWidth] = useState(1200);
  const [messages, setMessages] = useState<OfficeRecord[]>([]);
  const [threadError, setThreadError] = useState("");
  const [composer, setComposer] = useState("");
  const [picker, setPicker] = useState(false);
  const [contactQuery, setContactQuery] = useState("");
  const [contacts, setContacts] = useState<OfficeRecord[]>([]);
  const [contactError, setContactError] = useState("");

  useEffect(() => {
    const read = () => setWidth(window.innerWidth);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  function reload() {
    setLoading(true);
    return officeCall("conversations", officeId || null)
      .then((body) => {
        setPayload(body);
        setError("");
      })
      .catch((caught: unknown) => {
        setError(failure(caught));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    let cancelled = false;
    officeCall("conversations", officeId || null)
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
  }, [officeId]);

  const threads = filterConversations(rows(payload).map((row) => ({
    id: text(row, ["id"]),
    title: conversationTitle(row, userId),
    preview: lastPreview(row),
    unread: conversationUnread(row),
  })), query);
  const current = threads.find((thread) => thread.id === selected) ?? null;
  const pane = nextChatPane(width, selected !== null, requested);

  async function openThread(thread: Thread) {
    setSelected(thread.id);
    setRequested("thread");
    setThreadError("");
    try {
      await officeCall(`conversations/${thread.id}/read`, officeId || null, { method: "POST", body: {} });
      const body = await officeCall(`conversations/${thread.id}/messages`, officeId || null);
      setMessages(rows(body).slice().reverse());
      void reload();
    } catch (caught) {
      setThreadError(failure(caught));
    }
  }

  async function send() {
    if (!selected) return;
    const body = messageBody(composer);
    if (!body) return;
    try {
      const created = await officeCall(`conversations/${selected}/messages`, officeId || null, { method: "POST", body });
      const row = one(created);
      if (row) setMessages((currentRows) => [...currentRows, row]);
      setComposer("");
      setThreadError("");
      void reload();
    } catch (caught) {
      setThreadError(failure(caught));
    }
  }

  useEffect(() => {
    if (!picker) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      officeCall(contactPath(contactQuery), officeId || null)
        .then((body) => {
          if (!cancelled) {
            setContacts(rows(body));
            setContactError("");
          }
        })
        .catch((caught: unknown) => {
          if (!cancelled) setContactError(failure(caught));
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [picker, contactQuery, officeId]);

  async function startChat(user: OfficeRecord) {
    const id = Number(user.id);
    if (!Number.isFinite(id)) return;
    try {
      const body = await officeCall("conversations", officeId || null, { method: "POST", body: { user_id: id } });
      const created = one(body);
      const conversationId = created ? text(created, ["id"]) : "";
      setPicker(false);
      setContactError("");
      await reload();
      if (conversationId) await openThread({ id: conversationId, title: text(user, ["first_name"]), preview: "", unread: 0 });
    } catch (caught) {
      setContactError(failure(caught));
    }
  }

  return (
    <PageFrame title="Mesajlar" action={<button className="glass-btn" type="button" onClick={() => setPicker(true)}>Yeni Sohbet</button>}>
      <div className="p12-screen p12-chat" data-pane={pane}>
        <section className="p12-list-pane">
          <label>
            Ara
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          {loading ? <Skeleton label="Sohbetler yükleniyor" /> : null}
          {error ? <ErrorNote message={error} /> : null}
          {!loading && !error && threads.length === 0 ? <EmptyState message="Sohbet yok." hint="Yeni Sohbet ile aynı ağdan bir kişi seçin." /> : null}
          <ul className="p12-list">
            {threads.map((thread) => (
              <li key={thread.id}>
                <button type="button" aria-current={thread.id === selected ? "true" : undefined} onClick={() => void openThread(thread)}>
                  <strong>{thread.title}</strong>
                  {thread.unread > 0 ? <span className="p12-unread">{thread.unread}</span> : null}
                  {thread.preview ? <small className="glass-muted">{thread.preview}</small> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="p12-thread">
          {pane !== "split" ? (
            <button className="glass-btn-lite" type="button" onClick={() => setRequested("list")}>Geri</button>
          ) : null}
          {!current ? <EmptyState message="Bir sohbet seçin." /> : (
            <>
              <h2>{current.title}</h2>
              {threadError ? <ErrorNote message={threadError} /> : null}
              <ol className="p12-messages">
                {messages.map((row) => {
                  const mine = Number(row.sender_id) === userId;
                  return (
                    <li key={text(row, ["id"])} data-mine={mine ? "true" : "false"}>
                      <p>{text(row, ["body"])}</p>
                      <small className="glass-muted">{text(row, ["created_at"])}</small>
                    </li>
                  );
                })}
              </ol>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void send();
                }}
              >
                <label>
                  İleti
                  <textarea
                    value={composer}
                    rows={3}
                    onChange={(event) => setComposer(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                  />
                </label>
                <button className="glass-btn" type="submit">Gönder</button>
              </form>
            </>
          )}
        </section>
        {picker ? (
          <section className="glass-card p12-picker" role="dialog" aria-label="Yeni Sohbet">
            <h2>Yeni Sohbet</h2>
            <label>
              Kişi ara
              <input value={contactQuery} onChange={(event) => setContactQuery(event.target.value)} />
            </label>
            {contactError ? <ErrorNote message={contactError} /> : null}
            {contacts.length === 0 ? <EmptyState message="Kişi bulunamadı." /> : (
              <ul className="p12-list">
                {contacts.map((person) => (
                  <li key={text(person, ["id"])}>
                    <button type="button" onClick={() => void startChat(person)}>
                      {text(person, ["first_name"])} <small className="glass-muted">{text(person, ["email"])}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button className="glass-btn-lite" type="button" onClick={() => setPicker(false)}>Vazgeç</button>
          </section>
        ) : null}
      </div>
    </PageFrame>
  );
}

function failure(error: unknown): string {
  if (error instanceof OfficeError && error.message.trim()) return error.message;
  return "İşlem tamamlanamadı.";
}
