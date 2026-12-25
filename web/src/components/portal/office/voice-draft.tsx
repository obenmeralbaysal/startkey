"use client";

import { useEffect, useRef, useState } from "react";

import { isRecord, OfficeError, officeCall, one, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { HoldRecorder, VOICE_TEXT, type VoicePhase } from "@/lib/voice-recorder";

const LABEL: Record<VoicePhase | "sending", string> = {
  idle: "Basılı tut ve konuş",
  asking: "Mikrofon açılıyor…",
  recording: "Dinleniyor… Bitince bırakın",
  sending: "Taslak hazırlanıyor…",
};

/** Hold to record, release to turn the speech into form fields. Typed text works too. */
export function VoiceDraft({ kind, onResolved }: { kind: "portfolio" | "demand"; onResolved: (resolved: OfficeRecord) => void }) {
  const { officeId, notice } = useOffice();
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [transcript, setTranscript] = useState("");
  const recorder = useRef<HoldRecorder | null>(null);
  const resolve = useRef<(input: { audio: Blob; fileName: string } | { text: string }) => void>(() => {});

  async function send(input: { audio: Blob; fileName: string } | { text: string }) {
    setSending(true);
    setMessage("");
    try {
      const path = kind === "portfolio" ? "portfolios/voice-draft" : "demands/voice-draft";
      let payload: OfficeRecord;
      if ("audio" in input) {
        const form = new FormData();
        form.append("audio", input.audio, input.fileName);
        payload = await officeCall(path, officeId, { method: "POST", form });
      } else {
        payload = await officeCall(path, officeId, { method: "POST", body: { transcript: input.text } });
      }
      const row = one(payload);
      if (typeof row?.transcript === "string") setTranscript(row.transcript);
      const fields = row && isRecord(row.resolved) ? { ...row.resolved, ambiguities: row.ambiguities } : row;
      if (!fields) throw new Error(VOICE_TEXT.failed);
      // Raw speech may name the owner; it is not a listing description.
      const resolved = fields.description === row?.transcript ? { ...fields, description: null } : fields;
      notice("Taslak forma dolduruldu. Alanları kontrol edin.");
      onResolved(resolved);
    } catch (error) {
      setMessage(error instanceof OfficeError && error.message.trim() ? error.message : VOICE_TEXT.failed);
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    resolve.current = (input) => void send(input);
  });

  useEffect(() => {
    const hold = new HoldRecorder({
      onPhase: setPhase,
      onMessage: setMessage,
      onAudio: (audio, fileName) => resolve.current({ audio, fileName }),
    });
    recorder.current = hold;
    // Switching the tab or window never delivers the pointerup.
    const release = () => hold.release();
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      hold.dispose();
    };
  }, []);

  function press() {
    setMessage("");
    void recorder.current?.press();
  }

  const release = () => recorder.current?.release();
  const state = sending ? "sending" : phase;

  return (
    <section className="glass-card" data-screen={kind === "portfolio" ? "portfolio-voice" : "demand-voice"}>
      <h3>Sesli taslak</h3>
      <p className="glass-muted">Düğmeyi basılı tutarak konuşun. Bıraktığınızda kayıt durur ve form doldurulur.</p>
      <button
        className="voice-hold"
        type="button"
        data-phase={state}
        aria-pressed={phase === "recording"}
        aria-busy={sending}
        disabled={sending}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          // Keeps the release on this button even when the pointer slides off it.
          event.currentTarget.setPointerCapture(event.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") release();
        }}
        onBlur={release}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span aria-live="polite">{LABEL[state]}</span>
      </button>
      {message ? <p className="glass-notice" data-tone={message === VOICE_TEXT.ready ? undefined : "error"} role="alert">{message}</p> : null}
      <textarea value={transcript} placeholder="Konuşma metni burada görünür. İsterseniz yazabilirsiniz." aria-label="Konuşma metni" onChange={(event) => setTranscript(event.target.value)} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" disabled={sending || transcript.trim().length < 3} onClick={() => void send({ text: transcript })}>Metinden doldur</button>
      </div>
    </section>
  );
}
