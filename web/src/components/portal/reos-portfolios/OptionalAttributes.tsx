"use client";

import { useEffect, useState, type FormEvent } from "react";

import { officeCall, rows, type OfficeRecord } from "@/components/portal/office/api";
import { AttributeChoices } from "@/components/portal/office/attribute-choices";
import { useOffice } from "@/components/portal/office/ui";
import { useData } from "@/components/portal/office/work-shared";

import {
  changedAttributePayload,
  choiceList,
  inputKind,
  optionalAttributeDefinitions,
  prefillAttributeValues,
  type AttributeRow,
} from "./attribute-fields";
import styles from "./reos-portfolios.module.css";

export function OptionalAttributes({ id, portfolio, onSaved, canWrite = true }: { id: string; portfolio: OfficeRecord | null; onSaved: () => void; canWrite?: boolean }) {
  const { officeId, notice } = useOffice();
  const type = String(portfolio?.type ?? "sale");
  const categoryId = Number(portfolio?.category_id ?? 0);
  const definitions = useData(categoryId > 0 ? `categories/${categoryId}/attributes?type=${type}&include_inherited=1` : "");
  const [values, setValues] = useState<Record<number, string>>({});
  const [pending, setPending] = useState(false);
  const loaded = rows(definitions.data);

  useEffect(() => {
    if (!portfolio || definitions.data === undefined) {
      return;
    }
    const definitionRows = rows(definitions.data);
    setValues((current) => prefillAttributeValues(definitionRows, portfolio.attributes, current));
  }, [portfolio, definitions.data]);

  if (!portfolio || !canWrite) {
    return null;
  }

  const current = portfolio;
  const visible = optionalAttributeDefinitions(loaded, { type, officeId, values });
  if (visible.length === 0) {
    return null;
  }

  function setValue(definitionId: number, value: string) {
    setValues((current) => ({ ...current, [definitionId]: value }));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const previous = prefillAttributeValues(loaded, current.attributes, {});
    const attributes = changedAttributePayload(visible, values, previous);
    if (attributes.length === 0) {
      notice("Değişiklik yok");
      return;
    }
    setPending(true);
    officeCall("portfolio-attributes", officeId, {
      method: "POST",
      body: { portfolio_id: Number(id), attributes },
    })
      .then(() => {
        notice("Alanlar kaydedildi.");
        onSaved();
      })
      .catch((error: Error) => notice(`Hata: ${error.message}`))
      .finally(() => setPending(false));
  }

  return (
    <form className={styles["optional-attributes"]} onSubmit={save}>
      <h3 className={styles["optional-attributes-title"]}>Ek bilgiler (isteğe bağlı)</h3>
      {visible.map((definition) => (
        <AttributeControl key={Number(definition.id)} definition={definition} value={values[Number(definition.id)] ?? ""} onChange={setValue} />
      ))}
      <div className={styles["optional-attributes-actions"]}>
        <button className={styles["optional-attributes-save"]} type="submit" disabled={pending}>Kaydet</button>
      </div>
    </form>
  );
}

function AttributeControl({
  definition,
  value,
  onChange,
}: {
  definition: AttributeRow;
  value: string;
  onChange: (definitionId: number, value: string) => void;
}) {
  const definitionId = Number(definition.id);
  const label = String(definition.label ?? definition.name ?? "Alan");
  const kind = inputKind(definition);
  if (kind === "select") {
    return (
      <label className={styles["optional-attributes-field"]}>
        <span>{label}</span>
        <select value={value} onChange={(event) => onChange(definitionId, event.target.value)}>
          <option value="">{label}</option>
          {choiceList(definition.options).map((choice) => <option key={choice} value={choice}>{choice}</option>)}
        </select>
      </label>
    );
  }
  if (kind === "multiselect") {
    return <AttributeChoices label={label} options={definition.options} value={value} onChange={(next) => onChange(definitionId, next)} />;
  }
  if (kind === "checkbox") {
    return (
      <label className={styles["optional-attributes-check"]}>
        <input type="checkbox" checked={value === "1"} onChange={(event) => onChange(definitionId, event.target.checked ? "1" : "")} />
        <span>{label}</span>
      </label>
    );
  }
  if (kind === "date") {
    return (
      <label className={styles["optional-attributes-field"]}>
        <span>{label}</span>
        <input type="date" value={value} onChange={(event) => onChange(definitionId, event.target.value)} />
      </label>
    );
  }
  return (
    <label className={styles["optional-attributes-field"]}>
      <span>{label}</span>
      <input type={kind === "number" ? "number" : "text"} value={value} onChange={(event) => onChange(definitionId, event.target.value)} />
    </label>
  );
}
