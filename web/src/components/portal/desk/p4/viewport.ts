"use client";

import { useSyncExternalStore } from "react";

const NARROW = "(max-width: 719px)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(NARROW);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function snapshot(): boolean {
  return window.matchMedia(NARROW).matches;
}

function serverSnapshot(): boolean {
  return false;
}

export function useNarrowDesk(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
