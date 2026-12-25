import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { formatSeconds, joinSpeech, LiveTranscript, type SpeechEngine } from "./voice-live.ts";

class FakeSpeech implements SpeechEngine {
  static all: FakeSpeech[] = [];
  static failStart = false;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: SpeechEngine["onresult"] = null;
  onerror: SpeechEngine["onerror"] = null;
  onend: SpeechEngine["onend"] = null;
  track: unknown;
  aborted = false;
  constructor() { FakeSpeech.all.push(this); }
  start(track?: MediaStreamTrack) {
    if (FakeSpeech.failStart) throw new Error("InvalidStateError");
    this.track = track;
  }
  stop() {}
  abort() { this.aborted = true; }
  say(...pieces: string[]) { this.onresult?.({ results: pieces.map((transcript) => [{ transcript }]) }); }
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "webkitSpeechRecognition");
  FakeSpeech.all = [];
  FakeSpeech.failStart = false;
});

function setup(supported = true) {
  if (supported) Object.assign(globalThis, { webkitSpeechRecognition: FakeSpeech });
  const log = { texts: [] as string[], unavailable: 0 };
  return { log, live: new LiveTranscript((text) => log.texts.push(text), () => { log.unavailable += 1; }) };
}

test("words appear while speaking, in Turkish, from the recorder's own track", () => {
  const { log, live } = setup();
  const track = { addEventListener: () => {} } as unknown as MediaStreamTrack;
  live.start(track);
  const speech = FakeSpeech.all[0];
  assert.deepEqual([speech.lang, speech.continuous, speech.interimResults, speech.track], ["tr-TR", true, true, track]);
  speech.say("kiralık");
  speech.say("kiralık daire", " üç artı bir");
  assert.deepEqual(log.texts, ["kiralık", "kiralık daire üç artı bir"]);
});

test("a pause restarts listening and keeps the earlier words", () => {
  const { log, live } = setup();
  live.start();
  FakeSpeech.all[0].say("satılık arsa");
  FakeSpeech.all[0].onerror?.({ error: "no-speech" });
  FakeSpeech.all[0].onend?.();
  assert.equal(FakeSpeech.all.length, 2);
  FakeSpeech.all[1].say("beş yüz metrekare");
  assert.equal(log.texts.at(-1), "satılık arsa beş yüz metrekare");
});

test("late words count after release, none after the final text", () => {
  const { log, live } = setup();
  live.start();
  const speech = FakeSpeech.all[0];
  live.stop();
  speech.say("son söz");
  speech.onend?.();
  assert.equal(FakeSpeech.all.length, 1);
  live.start();
  const next = FakeSpeech.all[1];
  live.abort();
  next.say("geç");
  assert.equal(next.aborted, true);
  assert.deepEqual(log.texts, ["son söz"]);
});

test("no support, a refused start, an error or a muted microphone fall back once", () => {
  const none = setup(false);
  none.live.start();
  assert.equal(none.log.unavailable, 1);

  const failing = setup();
  FakeSpeech.failStart = true;
  failing.live.start();
  assert.equal(failing.log.unavailable, 1);
  FakeSpeech.failStart = false;

  const denied = setup();
  denied.live.start();
  FakeSpeech.all.at(-1)?.onerror?.({ error: "network" });
  assert.equal(denied.log.unavailable, 1);

  const muted = setup();
  let mute = () => {};
  muted.live.start({ addEventListener: (_: string, run: () => void) => { mute = run; } } as unknown as MediaStreamTrack);
  mute();
  assert.equal(FakeSpeech.all.at(-1)?.aborted, true);
  assert.equal(muted.log.unavailable, 1);
});

test("repeated phrases are not doubled", () => {
  assert.equal(joinSpeech(["satılık", "Satılık daire", "satılık daire Bornova"]), "satılık daire Bornova");
  assert.equal(joinSpeech(["satılık daire", "", "Bornova"]), "satılık daire Bornova");
  assert.equal(formatSeconds(7.9), "0:07");
  assert.equal(formatSeconds(75), "1:15");
});
