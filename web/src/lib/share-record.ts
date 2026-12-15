import { createElement, type ReactNode } from "react";

import { isShareAttributeList, shareAttributeLabel, shareHidesKey, type ShareFieldContext } from "./share-page.ts";

const RECORD_SKIP = new Set(["password", "token", "access_token", "remember_token", "media"]);

export type ShareRecordProps = {
  value: unknown;
  labelFor: (key: string, parent?: ShareFieldContext) => string;
  omitKeys?: readonly string[];
  formatScalar?: (key: string, value: unknown) => string | null;
  parentKey?: string;
};

/** Labeled record list used by share pages. Office screens keep RecordView's raw keys. */
export function ShareRecordView({ value, labelFor, omitKeys, formatScalar, parentKey }: ShareRecordProps): ReactNode {
  if (Array.isArray(value)) return renderList(value, { labelFor, omitKeys, formatScalar });
  if (!isRecord(value)) {
    return value == null || value === "" ? null : createElement("p", { className: "glass-value" }, String(value));
  }
  const context: ShareFieldContext = { key: parentKey, record: value };
  const entries = Object.entries(value).filter(([key, item]) => shown(key, item, omitKeys));
  if (entries.length === 0) return null;
  return createElement(
    "dl",
    { className: "glass-dl" },
    entries.map(([key, item]) => createElement(
      "div",
      { key },
      createElement("dt", null, labelFor(key, context)),
      createElement("dd", null, renderChild(key, item, { labelFor, omitKeys, formatScalar })),
    )),
  );
}

function renderList(value: unknown[], props: Omit<ShareRecordProps, "value">): ReactNode {
  if (isShareAttributeList(value)) {
    const rows = value.filter((item) => item.value != null && typeof item.value !== "function" && !isBlank(item.value, props.omitKeys));
    if (rows.length === 0) return null;
    return createElement(
      "dl",
      { className: "glass-dl" },
      rows.map((item, index) => createElement(
        "div",
        { key: typeof item.name === "string" && item.name ? item.name : index },
        createElement("dt", null, shareAttributeLabel(item)),
        createElement("dd", null, renderChild("value", item.value, props)),
      )),
    );
  }
  const items = value.filter((item) => item != null && typeof item !== "function" && !isBlank(item, props.omitKeys));
  if (items.length === 0) return null;
  return createElement(
    "div",
    null,
    items.map((item, index) => createElement("div", { key: index }, renderChild(String(index), item, props))),
  );
}

function renderChild(key: string, item: unknown, props: Omit<ShareRecordProps, "value" | "parentKey">): ReactNode {
  if (isRecord(item) || Array.isArray(item)) {
    return createElement(ShareRecordView, {
      value: item,
      parentKey: key,
      labelFor: props.labelFor,
      omitKeys: props.omitKeys,
      formatScalar: props.formatScalar,
    });
  }
  const custom = props.formatScalar?.(key, item);
  if (custom != null) return custom;
  if (typeof item === "string" && item.startsWith("/api/v1/portal/media/")) {
    return createElement("img", { alt: "", src: item });
  }
  if (typeof item === "boolean") return item ? "Evet" : "Hayır";
  return String(item);
}

function hidden(key: string, omitKeys?: readonly string[]): boolean {
  return RECORD_SKIP.has(key) || shareHidesKey(key) || (omitKeys?.includes(key) ?? false);
}

function shown(key: string, item: unknown, omitKeys?: readonly string[]): boolean {
  if (hidden(key, omitKeys) || item == null || typeof item === "function") return false;
  return !isBlank(item, omitKeys);
}

function isBlank(value: unknown, omitKeys?: readonly string[]): boolean {
  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    if (isShareAttributeList(value)) {
      return value.every((item) => item.value == null || typeof item.value === "function" || isBlank(item.value, omitKeys));
    }
    return value.every((item) => item == null || typeof item === "function" || isBlank(item, omitKeys));
  }
  if (isRecord(value)) {
    return Object.entries(value).every(([key, item]) => !shown(key, item, omitKeys));
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
