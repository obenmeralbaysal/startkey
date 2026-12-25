/** Push-to-talk recording: records while held, hands the audio over on release. */

/** The text the server heard, sent with an error when it could not read the form fields. */
export function heardText(data: unknown): string {
  const text = typeof data === "object" && data !== null ? (data as { transcript?: unknown }).transcript : null;
  return typeof text === "string" ? text.trim() : "";
}

export type VoicePhase = "idle" | "asking" | "recording";

export const VOICE_MIN_MS = 600;
export const VOICE_MAX_MS = 120_000;

export const VOICE_TEXT = {
  unsupported: "Bu tarayıcı ses kaydını desteklemiyor. Metni yazarak devam edebilirsiniz.",
  denied: "Mikrofon izni verilmedi. Tarayıcının site ayarlarından mikrofona izin verip yeniden deneyin.",
  missing: "Mikrofon bulunamadı. Bir mikrofon bağlayın ya da metni yazın.",
  busy: "Mikrofon açılamadı. Başka bir uygulama kullanıyor olabilir.",
  short: "Kayıt çok kısa. Düğmeyi basılı tutarak konuşun, bitince bırakın.",
  ready: "Mikrofon hazır. Şimdi düğmeyi basılı tutarak konuşun.",
  broken: "Kayıt yarıda kesildi. Yeniden deneyin.",
  failed: "Ses kaydı gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.",
} as const;

/** Chrome, Edge and Firefox write WebM. Safari (iOS included) writes MP4. */
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/ogg;codecs=opus"];

export function pickVoiceMime(supported: (type: string) => boolean): string {
  return MIME_TYPES.find((type) => supported(type)) ?? "";
}

export function voiceFileName(type: string): string {
  if (type.includes("mp4") || type.includes("m4a") || type.includes("aac")) return "kayit.m4a";
  if (type.includes("ogg")) return "kayit.ogg";
  return "kayit.webm";
}

export function voiceErrorText(error: unknown): string {
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
  if (name === "NotAllowedError" || name === "SecurityError") return VOICE_TEXT.denied;
  if (name === "NotFoundError" || name === "OverconstrainedError") return VOICE_TEXT.missing;
  return VOICE_TEXT.busy;
}

type Handlers = {
  onPhase: (phase: VoicePhase) => void;
  onMessage: (text: string) => void;
  onAudio: (audio: Blob, fileName: string) => void;
};

export class HoldRecorder {
  private held = false;
  private closed = false;
  private phase: VoicePhase = "idle";
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private limit: ReturnType<typeof setTimeout> | undefined;
  private readonly handlers: Handlers;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
  }

  async press(): Promise<void> {
    if (this.closed) return;
    // Pressed again while the microphone was still opening: record as soon as it is ready.
    if (this.phase === "asking") this.held = true;
    if (this.phase !== "idle") return;
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.handlers.onMessage(VOICE_TEXT.unsupported);
      return;
    }
    this.held = true;
    this.setPhase("asking");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      this.finish(voiceErrorText(error));
      return;
    }
    // The permission prompt takes the finger off the button, so nothing was said yet.
    if (!this.held || this.closed) {
      this.finish(VOICE_TEXT.ready);
      return;
    }
    try {
      this.record(this.stream);
    } catch (error) {
      this.finish(voiceErrorText(error));
    }
  }

  release(): void {
    this.held = false;
    if (this.recorder?.state === "recording") this.recorder.stop();
  }

  /** Leaves the screen: drops the recording and turns the microphone off. */
  dispose(): void {
    this.closed = true;
    this.release();
    this.finish();
  }

  private record(stream: MediaStream): void {
    const type = pickVoiceMime((value) => MediaRecorder.isTypeSupported(value));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    let failed = false;
    const startedAt = Date.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      failed = true;
      if (recorder.state === "recording") recorder.stop();
      else this.finish(VOICE_TEXT.broken);
    };
    recorder.onstop = () => {
      const audio = new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" });
      if (failed) this.finish(VOICE_TEXT.broken);
      else if (Date.now() - startedAt < VOICE_MIN_MS) this.finish(VOICE_TEXT.short);
      else if (audio.size === 0) this.finish(VOICE_TEXT.broken);
      else {
        this.finish();
        if (!this.closed) this.handlers.onAudio(audio, voiceFileName(audio.type));
      }
    };
    this.recorder = recorder;
    recorder.start();
    this.limit = setTimeout(() => this.release(), VOICE_MAX_MS);
    this.setPhase("recording");
  }

  private finish(message = ""): void {
    clearTimeout(this.limit);
    this.held = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.recorder = null;
    this.setPhase("idle");
    if (message && !this.closed) this.handlers.onMessage(message);
  }

  private setPhase(phase: VoicePhase): void {
    this.phase = phase;
    if (!this.closed) this.handlers.onPhase(phase);
  }
}
