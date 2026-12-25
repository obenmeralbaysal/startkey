/** Live words while the button is held, from the browser's own speech recognition.
 * Only a preview: the final text comes from the server. */

type Alternative = { transcript: string };
type ResultList = ArrayLike<ArrayLike<Alternative>>;

export type SpeechEngine = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: (track?: MediaStreamTrack) => void;
  stop: () => void;
  abort: () => void;
};

type SpeechEngineClass = new () => SpeechEngine;

export function speechEngine(scope: unknown = globalThis): SpeechEngineClass | null {
  const source = scope as { SpeechRecognition?: SpeechEngineClass; webkitSpeechRecognition?: SpeechEngineClass };
  return source.SpeechRecognition ?? source.webkitSpeechRecognition ?? null;
}

/** Joins result pieces. Android Chrome repeats the whole phrase in each piece, so a longer repeat replaces the shorter one. */
export function joinSpeech(pieces: readonly string[]): string {
  let text = "";
  for (const raw of pieces) {
    const piece = raw.trim();
    if (!piece) continue;
    text = !text || piece.toLocaleLowerCase("tr").startsWith(text.toLocaleLowerCase("tr")) ? piece : `${text} ${piece}`;
  }
  return text;
}

export function formatSeconds(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export class LiveTranscript {
  private engine: SpeechEngine | null = null;
  private done = "";
  private current = "";
  private active = false;
  private readonly onText: (text: string) => void;
  private readonly onUnavailable: () => void;

  constructor(onText: (text: string) => void, onUnavailable: () => void) {
    this.onText = onText;
    this.onUnavailable = onUnavailable;
  }

  start(track?: MediaStreamTrack): void {
    this.abort();
    this.done = "";
    this.current = "";
    this.active = true;
    // Some phones give the microphone to one listener only; the recording matters more.
    track?.addEventListener?.("mute", () => this.giveUp(), { once: true });
    this.listen(track);
  }

  /** The button was released: words already heard may still arrive. */
  stop(): void {
    this.active = false;
    try {
      this.engine?.stop();
    } catch {
      this.engine = null;
    }
  }

  /** Drops everything, late words included. */
  abort(): void {
    this.active = false;
    const engine = this.engine;
    this.engine = null;
    if (!engine) return;
    engine.onresult = null;
    engine.onerror = null;
    engine.onend = null;
    try {
      engine.abort();
    } catch {
      // Already stopped.
    }
  }

  private listen(track?: MediaStreamTrack): void {
    const Engine = speechEngine();
    if (!Engine) {
      this.giveUp();
      return;
    }
    const engine = new Engine();
    this.engine = engine;
    engine.lang = "tr-TR";
    engine.continuous = true;
    engine.interimResults = true;
    engine.onresult = (event) => {
      this.current = joinSpeech(Array.from(event.results, (result) => result[0]?.transcript ?? ""));
      this.onText(joinSpeech([this.done, this.current]));
    };
    engine.onerror = (event) => {
      // Silence is normal while thinking; anything else will not recover.
      if (event.error !== "no-speech" && event.error !== "aborted") this.giveUp();
    };
    engine.onend = () => {
      if (this.engine !== engine) return;
      this.engine = null;
      this.done = joinSpeech([this.done, this.current]);
      this.current = "";
      // The browser ends the session after a pause; the button is still held.
      if (this.active) this.listen(track);
    };
    try {
      // Newer browsers listen to the recorder's own track; older ones ignore it.
      if (track) engine.start(track);
      else engine.start();
    } catch {
      this.giveUp();
    }
  }

  private giveUp(): void {
    if (!this.active) return;
    this.abort();
    this.onUnavailable();
  }
}
