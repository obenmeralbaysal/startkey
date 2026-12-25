import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";

import { HoldRecorder, pickVoiceMime, VOICE_MIN_MS, VOICE_TEXT, voiceErrorText, voiceFileName } from "./voice-recorder.ts";

class FakeRecorder {
  static isTypeSupported = (type: string) => type.startsWith("audio/mp4");
  static last: FakeRecorder;
  state = "inactive";
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: unknown, options?: { mimeType: string }) {
    this.mimeType = options?.mimeType ?? "";
    FakeRecorder.last = this;
  }
  start() { this.state = "recording"; }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["ses"]) });
    this.onstop?.();
  }
}

const realNow = Date.now;
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
afterEach(() => {
  Date.now = realNow;
  Reflect.deleteProperty(globalThis, "MediaRecorder");
  if (realNavigator) Object.defineProperty(globalThis, "navigator", realNavigator);
});

function setup(getUserMedia: () => Promise<unknown>) {
  const log = { phases: [] as string[], messages: [] as string[], audio: [] as { type: string; name: string }[], stopped: 0 };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia } } });
  Object.assign(globalThis, { MediaRecorder: FakeRecorder });
  const recorder = new HoldRecorder({
    onPhase: (phase) => log.phases.push(phase),
    onMessage: (text) => log.messages.push(text),
    onAudio: (audio, name) => log.audio.push({ type: audio.type, name }),
  });
  return { log, recorder };
}
const stream = (log?: { stopped: number }) => ({ getTracks: () => [{ stop: () => { if (log) log.stopped += 1; } }] });

test("records while held and hands the audio over on release", async () => {
  const counter = { stopped: 0 };
  const { log, recorder } = setup(async () => stream(counter));
  let now = 1_000;
  Date.now = () => now;
  await recorder.press();
  assert.deepEqual(log.phases, ["asking", "recording"]);
  now += VOICE_MIN_MS + 1;
  recorder.release();
  recorder.release();
  assert.deepEqual(log.audio, [{ type: "audio/mp4;codecs=mp4a.40.2", name: "kayit.m4a" }]);
  assert.deepEqual(log.phases, ["asking", "recording", "idle"]);
  assert.equal(counter.stopped, 1);
  assert.deepEqual(log.messages, []);
});

test("a tap is too short and sends nothing", async () => {
  const { log, recorder } = setup(async () => stream());
  Date.now = () => 1_000;
  await recorder.press();
  recorder.release();
  assert.deepEqual(log.audio, []);
  assert.deepEqual(log.messages, [VOICE_TEXT.short]);
});

test("releasing for the permission prompt never leaves the microphone open", async () => {
  const counter = { stopped: 0 };
  let allow: (value: unknown) => void = () => {};
  const { log, recorder } = setup(() => new Promise((resolve) => { allow = resolve; }));
  const pressed = recorder.press();
  recorder.release();
  allow(stream(counter));
  await pressed;
  assert.equal(counter.stopped, 1);
  assert.deepEqual(log.phases, ["asking", "idle"]);
  assert.deepEqual(log.messages, [VOICE_TEXT.ready]);
});

test("pressing again while the microphone is opening records that second hold", async () => {
  let allow: (value: unknown) => void = () => {};
  const { log, recorder } = setup(() => new Promise((resolve) => { allow = resolve; }));
  let now = 1_000;
  Date.now = () => now;
  const pressed = recorder.press();
  recorder.release();
  void recorder.press();
  allow(stream());
  await pressed;
  assert.deepEqual(log.phases, ["asking", "recording"]);
  now += VOICE_MIN_MS + 1;
  recorder.release();
  assert.equal(log.audio.length, 1);
  assert.deepEqual(log.messages, []);
});

test("denied, missing and unsupported microphones have their own message", async () => {
  const denied = setup(() => Promise.reject(Object.assign(new Error(""), { name: "NotAllowedError" })));
  await denied.recorder.press();
  assert.deepEqual(denied.log.messages, [VOICE_TEXT.denied]);
  assert.equal(voiceErrorText({ name: "NotFoundError" }), VOICE_TEXT.missing);
  assert.equal(voiceErrorText({ name: "NotReadableError" }), VOICE_TEXT.busy);
  const old = setup(async () => stream());
  Reflect.deleteProperty(globalThis, "MediaRecorder");
  await old.recorder.press();
  assert.deepEqual(old.log.messages, [VOICE_TEXT.unsupported]);
});

test("leaving the screen drops the recording and turns the microphone off", async () => {
  const counter = { stopped: 0 };
  const { log, recorder } = setup(async () => stream(counter));
  let now = 1_000;
  Date.now = () => now;
  await recorder.press();
  now += 5_000;
  recorder.dispose();
  assert.deepEqual(log.audio, []);
  assert.equal(counter.stopped, 1);
});

test("a broken recorder reports it", async () => {
  const { log, recorder } = setup(async () => stream());
  await recorder.press();
  FakeRecorder.last.onerror?.();
  assert.deepEqual(log.audio, []);
  assert.deepEqual(log.messages, [VOICE_TEXT.broken]);
});

test("Safari gets MP4, Chrome gets WebM, others the browser default", () => {
  assert.equal(pickVoiceMime((type) => type.startsWith("audio/mp4")), "audio/mp4;codecs=mp4a.40.2");
  assert.equal(pickVoiceMime(() => true), "audio/webm;codecs=opus");
  assert.equal(pickVoiceMime(() => false), "");
  assert.equal(voiceFileName("audio/webm;codecs=opus"), "kayit.webm");
  assert.equal(voiceFileName("audio/ogg;codecs=opus"), "kayit.ogg");
});

test("check rows stay one line against the stacked form labels", () => {
  const css = readFileSync(new URL("../app/portal/portal-p12.css", import.meta.url), "utf8");
  const rule = css.match(/\.p12-screen label\.p12-check \{[^}]*\}/)?.[0] ?? "";
  assert.match(rule, /flex-direction: row/);
  assert.match(css, /\.p12-screen \.p12-check input \{[^}]*min-height: 0/);
});

test("a live transcript is offered the recorded track once recording begins", async () => {
  const track = {};
  const heard: unknown[] = [];
  setup(async () => stream());
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { mediaDevices: { getUserMedia: async () => ({ ...stream(), getAudioTracks: () => [track] }) } },
  });
  const recorder = new HoldRecorder({
    onPhase: (phase) => heard.push(phase),
    onRecording: (value) => heard.push(value),
    onMessage: () => {},
    onAudio: () => {},
  });
  await recorder.press();
  assert.deepEqual(heard, ["asking", "recording", track]);
  recorder.dispose();
});
