import type { FieldErrors } from "../../shared/validation.js";
import { esc } from "./dom.js";

export interface FieldOptions {
  form: string;
  name: string;
  label: string;
  type?: string;
  value?: string;
  hint?: string;
  placeholder?: string;
  autocomplete?: string;
  inputmode?: string;
  maxlength?: number;
}

export function field(o: FieldOptions): string {
  const id = `${o.form}-${o.name}`;
  const isPassword = o.type === "password";
  const describedBy = [o.hint ? `${id}-hint` : "", `${id}-error`].filter(Boolean).join(" ");
  const attrs = [
    `id="${id}"`,
    `name="${esc(o.name)}"`,
    `type="${esc(o.type ?? "text")}"`,
    `class="field__input${isPassword ? " field__input--with-toggle" : ""}"`,
    `aria-describedby="${describedBy}"`,
    o.value ? `value="${esc(o.value)}"` : "",
    o.placeholder ? `placeholder="${esc(o.placeholder)}"` : "",
    o.autocomplete ? `autocomplete="${esc(o.autocomplete)}"` : "",
    o.inputmode ? `inputmode="${esc(o.inputmode)}"` : "",
    o.maxlength ? `maxlength="${o.maxlength}"` : "",
  ].join(" ");

  return `
    <div class="field">
      <label class="field__label" for="${id}">${esc(o.label)}</label>
      <div class="field__control">
        <input ${attrs}>
        ${isPassword ? `<button type="button" class="field__toggle" data-toggle-password="${id}" aria-controls="${id}" aria-pressed="false">Show</button>` : ""}
      </div>
      ${o.hint ? `<p class="field__hint" id="${id}-hint">${esc(o.hint)}</p>` : ""}
      <p class="field__error" id="${id}-error" data-field-error="${esc(o.name)}" hidden></p>
    </div>`;
}

export function wirePasswordToggles(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = root.querySelector<HTMLInputElement>(`#${btn.dataset.togglePassword}`);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });
}

export function setFieldErrors(form: HTMLFormElement, errors: FieldErrors = {}): void {
  let first: HTMLInputElement | null = null;
  form.querySelectorAll<HTMLElement>("[data-field-error]").forEach((slot) => {
    const name = slot.dataset.fieldError!;
    const input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
    const message = errors[name];
    slot.textContent = message ?? "";
    slot.hidden = !message;
    if (input) {
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
      if (message && !first) first = input;
    }
  });
  (first as HTMLInputElement | null)?.focus();
}

export function clearErrorsOnInput(form: HTMLFormElement): void {
  form.addEventListener("input", (e) => {
    const input = e.target as HTMLInputElement;
    if (!input.name) return;
    input.removeAttribute("aria-invalid");
    const slot = form.querySelector<HTMLElement>(`[data-field-error="${input.name}"]`);
    if (slot) slot.hidden = true;
  });
}

export function busy(button: HTMLButtonElement, label: string): () => void {
  const original = button.textContent;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = label;
  return () => {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = original;
  };
}
