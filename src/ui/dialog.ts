import { esc } from "./dom.js";

function openDialog(inner: string): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog";
  dialog.innerHTML = inner;
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  return dialog;
}

export function confirmDialog(title: string, message: string, confirmLabel = "Confirm", cancelLabel = "Keep booking"): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = openDialog(`
      <form method="dialog" class="dialog__body">
        <h2 class="dialog__title">${esc(title)}</h2>
        <p>${esc(message)}</p>
        <div class="dialog__actions">
          <button value="cancel" class="btn btn--ghost">${esc(cancelLabel)}</button>
          <button value="ok" class="btn btn--danger">${esc(confirmLabel)}</button>
        </div>
      </form>`);
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"));
  });
}

export function promptDialog(title: string, label: string, value: string): Promise<string | null> {
  return new Promise((resolve) => {
    const dialog = openDialog(`
      <form method="dialog" class="dialog__body">
        <h2 class="dialog__title">${esc(title)}</h2>
        <label class="field">
          <span class="field__label">${esc(label)}</span>
          <input class="field__input" name="value" value="${esc(value)}" required>
        </label>
        <div class="dialog__actions">
          <button value="cancel" class="btn btn--ghost" formnovalidate>Cancel</button>
          <button value="ok" class="btn btn--primary">Save</button>
        </div>
      </form>`);
    const input = dialog.querySelector<HTMLInputElement>("input")!;
    input.select();
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok" ? input.value : null));
  });
}
