import intlTelInput, { type Iti } from "intl-tel-input";
import "intl-tel-input/styles";

const widgets = new WeakMap<HTMLInputElement, Iti>();

/** Flag + dial-code selector on public phone fields. Default country is Turkey. */
export function bindIntlPhones(root: ParentNode): void {
  root.querySelectorAll<HTMLInputElement>('input[type="tel"]').forEach((input) => {
    if (input.dataset.itiBound === "1" || input.closest(".iti")) return;
    input.dataset.itiBound = "1";
    const widget = intlTelInput(input, {
      initialCountry: "tr",
      separateDialCode: true,
      showFlags: true,
      loadUtils: () => import("intl-tel-input/utils"),
    });
    widgets.set(input, widget);
  });
}

/** E.164 from the widget. Does not write back into the input. */
export function readPhoneNumber(input: HTMLInputElement | null): string {
  if (!input) return "";
  return widgets.get(input)?.getNumber() || input.value || "";
}

export function destroyIntlPhone(input: HTMLInputElement | null): void {
  if (!input) return;
  widgets.get(input)?.destroy();
  widgets.delete(input);
}

/**
 * Writes E.164 into the field before a form handler reads FormData.
 * Inputs marked data-sk-owned-phone keep their React value; the owner reads
 * the number with readPhoneNumber instead of letting this mutate the node.
 */
export function writePhoneNumbers(form: HTMLFormElement): void {
  form.querySelectorAll<HTMLInputElement>('input[type="tel"]').forEach((input) => {
    if (input.dataset.skOwnedPhone === "1") return;
    const number = widgets.get(input)?.getNumber();
    if (number) input.value = number;
  });
}
