import { createElement, type ReactNode } from "react";

import { isShareAttributeList, shareAttributeLabel, shareHidesKey, shareScalarText, type ShareFieldContext } from "./share-page.ts";

export type ShareRecordProps = {
  value: unknown;
  labelFor: (key: string, parent?: ShareFieldContext) => string | null;
  omitKeys?: readonly string[];
  formatScalar?: (key: string, value: unknown, parent?: ShareFieldContext) => string | null;
  parentKey?: string;
};

/** Labeled record list used by share pages. Office screens keep RecordView's raw keys. */
export function ShareRecordView({ value, labelFor, omitKeys, formatScalar, parentKey }: ShareRecordProps): ReactNode {
  if (Array.isArray(value)) return renderList(value, { labelFor, omitKeys, formatScalar });
  if (!isRecord(value)) {
    return value == null || value === "" ? null : createElement("p", { className: "glass-value" }, String(value));
  }
  const context: ShareFieldContext = { key: parentKey, record: value };
  const props = { labelFor, omitKeys, formatScalar };
  const entries = Object.entries(value).flatMap(([key, item]) => {
    if (!shown(key, item, props, context)) return [];
    const label = labelFor(key, context);
    if (!label) return [];
    return [{ key, item, label }];
  });
  if (entries.length === 0) return null;
  return createElement(
    "dl",
    { className: "glass-dl" },
    entries.map((entry) => createElement(
      "div",
      { key: entry.key },
      createElement("dt", null, entry.label),
      createElement("dd", null, renderChild(entry.key, entry.item, props, context)),
    )),
  );
}

function renderList(value: unknown[], props: Omit<ShareRecordProps, "value" | "parentKey">): ReactNode {
  if (isShareAttributeList(value)) {
    const rows = value.flatMap((item, index) => {
      const label = shareAttributeLabel(item);
      if (!label || item.value == null || typeof item.value === "function" || isBlank(item.value, props)) return [];
      return [{ key: typeof item.name === "string" && item.name ? item.name : index, label, value: item.value }];
    });
    if (rows.length === 0) return null;
    return createElement(
      "dl",
      { className: "glass-dl" },
      rows.map((row) => createElement(
        "div",
        { key: row.key },
        createElement("dt", null, row.label),
        createElement("dd", null, renderChild("value", row.value, props)),
      )),
    );
  }
  const items = value.filter((item) => item != null && typeof item !== "function" && !isBlank(item, props));
  if (items.length === 0) return null;
  return createElement(
    "div",
    null,
    items.map((item, index) => createElement("div", { key: index }, renderChild(String(index), item, props))),
  );
}

function renderChild(key: string, item: unknown, props: Omit<ShareRecordProps, "value" | "parentKey">, parent?: ShareFieldContext): ReactNode {
  if (isRecord(item) || Array.isArray(item)) {
    return createElement(ShareRecordView, {
      value: item,
      parentKey: key,
      labelFor: props.labelFor,
      omitKeys: props.omitKeys,
      formatScalar: props.formatScalar,
    });
  }
  const custom = props.formatScalar?.(key, item, parent);
  if (custom != null) return custom;
  if (typeof item === "string" && item.startsWith("/api/v1/portal/media/")) {
    return createElement("img", { alt: "", src: item });
  }
  if (typeof item === "boolean") return item ? "Evet" : "Hayır";
  return String(item);
}

function hidden(key: string, omitKeys?: readonly string[]): boolean {
  return shareHidesKey(key) || (omitKeys?.includes(key) ?? false);
}

function shown(key: string, item: unknown, props: Omit<ShareRecordProps, "value" | "parentKey">, parent?: ShareFieldContext): boolean {
  if (hidden(key, props.omitKeys) || item == null || typeof item === "function") return false;
  if (key === "currency" && priceCarriesCurrency(parent)) return false;
  if (props.labelFor(key, parent) == null) return false;
  return !isBlank(item, props);
}

function priceCarriesCurrency(parent?: ShareFieldContext): boolean {
  const record = parent?.record;
  if (!record || !Object.prototype.hasOwnProperty.call(record, "price")) return false;
  return shareScalarText("price", record.price, parent) != null;
}

function isBlank(value: unknown, props: Omit<ShareRecordProps, "value" | "parentKey">): boolean {
  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    if (isShareAttributeList(value)) {
      return value.every((item) => {
        if (shareAttributeLabel(item) == null || item.value == null || typeof item.value === "function") return true;
        return isBlank(item.value, props);
      });
    }
    return value.every((item) => item == null || typeof item === "function" || isBlank(item, props));
  }
  if (isRecord(value)) {
    const context: ShareFieldContext = { record: value };
    return Object.entries(value).every(([key, item]) => !shown(key, item, props, context));
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
