"use client";

import { draftChoices } from "@/lib/draft-attributes";

/** Çok seçimli özellik. Seçilenler Reonix'teki gibi JSON dizisi olarak saklanır. */
export function AttributeChoices({ name, label, options, value, onChange }: { name?: string; label: string; options: unknown; value: string; onChange: (value: string) => void }) {
  const selected = draftChoices(value);
  const listed = draftChoices(options);
  const choices = [...listed, ...selected.filter((item) => !listed.includes(item))];
  function toggle(choice: string, on: boolean) {
    const next = choices.filter((item) => (item === choice ? on : selected.includes(item)));
    onChange(next.length > 0 ? JSON.stringify(next) : "");
  }
  return (
    <fieldset className="attribute-choices">
      <legend>{label}</legend>
      <div>
        {choices.map((choice) => (
          <label key={choice}>
            <input type="checkbox" name={name} value={choice} checked={selected.includes(choice)} onChange={(event) => toggle(choice, event.target.checked)} />
            {choice}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
