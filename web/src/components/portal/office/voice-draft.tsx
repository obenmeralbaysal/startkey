"use client";

import { useEffect, useRef, useState } from "react";

import { isRecord, OfficeError, officeCall, one, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { formatSeconds, LiveTranscript } from "@/lib/voice-live";
import { HoldRecorder, VOICE_TEXT, type VoicePhase } from "@/lib/voice-recorder";

const LABEL: Record<VoicePhase | "sending", string> = {
  idle: "Basılı tut ve konuş",
  asking: "Mikrofon açılıyor…",
  recording: "Dinleniyor…",
  sending: "Metin hazırlanıyor…",
};

type Prepared = { text: string; fields: OfficeRecord };

/** Hold to record and watch the words appear, release, correct the text, then fill the form with it. */
export function VoiceDraft({ kind, onResolved }: { kind: "portfolio" | "demand"; onResolved: (resolved: OfficeRecord) => void }) {
  const { officeId, notice } = useOffice();
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [busy, setBusy] = useState<"" | "audio" | "text">("");
  const [message, setMessage] = useState("");
  const [transcript, setTranscript] = useState("");
  const [liveMissing, setLiveMissing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const recorder = useRef<HoldRecorder | null>(null);
  const live = useRef<LiveTranscript | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const sendAudio = useRef<(audio: Blob, fileName: string) => void>(() => {});

  async function request(init: { form: FormData } | { body: { transcript: string } }): Promise<Prepared> {
    const path = kind === "portfolio" ? "portfolios/voice-draft" : "demands/voice-draft";
    const row = one(await officeCall(path, officeId, { method: "POST", ...init }));
    const fields = row && isRecord(row.resolved) ? row.resolved : row;
    if (!fields) throw new Error(VOICE_TEXT.failed);
    const text = typeof row?.transcript === "string" ? row.transcript.trim() : "";
    // Raw speech may name the owner; it is not a listing description.
    return { text, fields: fields.description === row?.transcript ? { ...fields, description: null } : fields };
  }

  async function transcribe(audio: Blob, fileName: string) {
    setBusy("audio");
    try {
      const form = new FormData();
      form.append("audio", audio, fileName);
      const next = await request({ form });
      live.current?.abort();
      setPrepared(next);
      if (next.text) setTranscript(next.text);
    } catch (error) {
      live.current?.abort();
      // The words may be known even when the fields could not be read; otherwise the live text stays.
      const heard = error instanceof OfficeError && typeof error.data?.transcript === "string" ? error.data.transcript.trim() : "";
      if (heard) setTranscript(heard);
      setMessage(errorText(error));
    } finally {
      setBusy("");
    }
  }

  async function fill() {
    const text = transcript.trim();
    setMessage("");
    try {
      let result = prepared;
      if (!result || result.text !== text) {
        setBusy("text");
        result = await request({ body: { transcript: text } });
      }
      notice("Taslak forma dolduruldu. Alanları kontrol edin.");
      onResolved(result.fields);
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy("");
    }
  }

  useEffect(() => {
    sendAudio.current = (audio, fileName) => void transcribe(audio, fileName);
  });

  useEffect(() => {
    const words = new LiveTranscript(setTranscript, () => setLiveMissing(true));
    live.current = words;
    const hold = new HoldRecorder({
      onPhase: (next) => {
        setPhase(next);
        if (next === "idle") words.stop();
      },
      onRecording: (track) => {
        setSeconds(0);
        setTranscript("");
        setPrepared(null);
        words.start(track);
      },
      onMessage: setMessage,
      onAudio: (audio, fileName) => sendAudio.current(audio, fileName),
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
      words.abort();
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => setSeconds((Date.now() - startedAt) / 1000), 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  // The newest words stay in view.
  useEffect(() => {
    if (phase === "recording" && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [phase, transcript]);

  function press() {
    setMessage("");
    void recorder.current?.press();
  }

  const release = () => recorder.current?.release();
  const recording = phase === "recording";
  const state = busy === "audio" ? "sending" : phase;
  const waiting = busy !== "" || phase !== "idle";
  const heard = !waiting && transcript.trim().length >= 3;
  const placeholder = !recording
    ? "Konuşma metni burada görünür. İsterseniz yazabilirsiniz."
    : liveMissing
      ? "Dinleniyor… Bıraktığınızda metin burada görünecek."
      : "Dinleniyor… Söyledikleriniz burada yazıya dökülecek.";

  return (
    <section className="glass-card voice-draft" data-screen={kind === "portfolio" ? "portfolio-voice" : "demand-voice"}>
      <h3>Sesli taslak</h3>
      <p className="glass-muted">Düğmeyi basılı tutarak konuşun, bitince bırakın. Metni kontrol edip alanları doldurun.</p>
      <button
        className="voice-hold"
        type="button"
        data-phase={state}
        aria-pressed={recording}
        aria-busy={busy === "audio"}
        disabled={busy !== ""}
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
        {recording ? <span className="voice-time" aria-hidden="true">{formatSeconds(seconds)}</span> : null}
      </button>
      {message ? <p className="glass-notice" data-tone={message === VOICE_TEXT.ready ? undefined : "error"} role="alert">{message}</p> : null}
      <textarea
        ref={box}
        className="voice-text"
        data-live={recording ? "true" : undefined}
        value={transcript}
        rows={5}
        maxLength={8000}
        readOnly={waiting}
        placeholder={placeholder}
        aria-label="Konuşma metni"
        onChange={(event) => setTranscript(event.target.value)}
      />
      {heard ? <p className="glass-muted">Yanlış yazılan yer varsa düzeltin, sonra alanları doldurun.</p> : null}
      <div className="glass-actions">
        <button className="glass-btn" type="button" disabled={!heard} aria-busy={busy === "text"} onClick={() => void fill()}>
          {busy === "text" ? "Dolduruluyor…" : "Alanları doldur"}
        </button>
      </div>
    </section>
  );
}

function errorText(error: unknown): string {
  return error instanceof OfficeError && error.message.trim() ? error.message : VOICE_TEXT.failed;
}
