"use client";

import { createContext, useContext } from "react";

import { defaultLocale, type Locale } from "@/lib/locales";

import { UI_COPY, type UiCopy } from "./copy";

const UiLocaleContext = createContext<Locale>(defaultLocale);

/** Portal kabuğu sarmalar; sarmalanmayan ekranda metinler Türkçedir. */
export const UiLocaleProvider = UiLocaleContext.Provider;

export function useUiCopy(): UiCopy {
  return UI_COPY[useContext(UiLocaleContext)];
}
