import { ROUTE, type View } from "../router.js";
import { changePassword, deleteAccount } from "../services/auth.js";
import { confirmDialog } from "../ui/dialog.js";
import { farewell } from "../ui/farewell.js";
import { requestCurtainDown, softNavigate } from "../ui/pageTransition.js";
import { bookingsVisibleTo, getCurrentUser } from "../state/store.js";
import { esc, formValues, showError } from "../ui/dom.js";
import { busy, clearErrorsOnInput, field, setFieldErrors, wirePasswordToggles } from "../ui/form.js";
import { PASSWORD_HINT } from "../../shared/validation.js";

export const accountView: View = {
  title: "Account",
  render(root) {
    const user = getCurrentUser()!;
    const isAdmin = user.role === "admin";
    const confirmed = bookingsVisibleTo(user).filter((b) => b.status === "confirmed");
    const active = confirmed.length;
    const seats = confirmed.reduce((n, b) => n + b.quote.quantity, 0);
    const stat = (label: string, value: string) => `<div class="member__stat"><dt>${label}</dt><dd>${value}</dd></div>`;

    root.innerHTML = `
      <span class="eyebrow">Account</span>

      <section class="member" aria-labelledby="member-name">
        <span class="member__avatar" aria-hidden="true">${esc(user.username.charAt(0).toUpperCase())}</span>
        <div class="member__id">
          <span class="member__role">${isAdmin ? "Administrator" : "Member"} · The Assembly</span>
          <h1 class="member__name" id="member-name" tabindex="-1">${esc(user.username)}</h1>
          <span class="member__email">${user.email ? esc(user.email) : "No email on file"}</span>
        </div>
        <dl class="member__stats">
          ${stat(isAdmin ? "Bookings (all)" : "Active bookings", String(active))}
          ${stat(isAdmin ? "Seats sold" : "Seats held", String(seats))}
        </dl>
        <a class="btn btn--ghost member__cta" href="#${ROUTE.tickets}">${isAdmin ? "All bookings" : "My tickets"} →</a>
      </section>

      <section class="settings" aria-label="Account settings">
        <div class="settings__row">
          <div class="settings__about">
            <h2>Password</h2>
            <p class="muted">${isAdmin ? "The administrator password is managed on the server and can't be changed here." : "Change the password you sign in with."}</p>
          </div>
          <div class="settings__body">
            ${
              isAdmin
                ? ""
                : `<form id="password-form" class="settings__form" novalidate>
                    ${field({ form: "pw", name: "current", label: "Current password", type: "password", autocomplete: "current-password" })}
                    ${field({ form: "pw", name: "next", label: "New password", type: "password", autocomplete: "new-password", hint: PASSWORD_HINT })}
                    <p class="form-error" data-error role="alert" hidden></p>
                    <button class="btn btn--primary" type="submit">Update password</button>
                    <p class="form-status" data-status role="status" hidden></p>
                  </form>`
            }
          </div>
        </div>
        ${
          isAdmin
            ? ""
            : `<div class="settings__row">
                <div class="settings__about">
                  <h2 id="delete-title">Delete account</h2>
                  <p class="muted">Permanently close your account. Active bookings are cancelled and refunded to the card you paid with, and the seats are released.</p>
                </div>
                <div class="settings__body">
                  <button type="button" class="btn btn--ghost settings__danger" id="delete-start" aria-expanded="false" aria-controls="delete-form">Delete my account…</button>
                  <form id="delete-form" class="settings__form" novalidate hidden aria-labelledby="delete-title">
                    ${field({ form: "del", name: "password", label: "Confirm with your password", type: "password", autocomplete: "current-password" })}
                    <p class="form-error" data-error role="alert" hidden></p>
                    <div class="settings__actions">
                      <button type="button" class="btn btn--ghost" id="delete-cancel">Keep my account</button>
                      <button class="btn btn--danger" type="submit">Delete account</button>
                    </div>
                  </form>
                </div>
              </div>`
        }
      </section>
    `;

    const delStart = root.querySelector<HTMLButtonElement>("#delete-start");
    const delFormEl = root.querySelector<HTMLFormElement>("#delete-form");
    const setDeleteOpen = (open: boolean) => {
      if (!delStart || !delFormEl) return;
      delFormEl.hidden = !open;
      delStart.hidden = open;
      delStart.setAttribute("aria-expanded", String(open));
      if (open) delFormEl.querySelector<HTMLInputElement>("input")?.focus();
      else {
        delFormEl.reset();
        showError(delFormEl, null);
        delStart.focus();
      }
    };
    delStart?.addEventListener("click", () => setDeleteOpen(true));
    root.querySelector("#delete-cancel")?.addEventListener("click", () => setDeleteOpen(false));

    const delForm = root.querySelector<HTMLFormElement>("#delete-form");
    delForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError(delForm, null);
      const password = (new FormData(delForm).get("password") as string) ?? "";
      if (!password) return showError(delForm, "Enter your password to confirm.");
      const ok = await confirmDialog(
        "Delete your account?",
        active > 0
          ? `This can't be undone. Your ${active} active booking${active === 1 ? " will" : "s will"} be cancelled and refunded.`
          : "This can't be undone.",
        "Delete account",
        "Keep my account",
      );
      if (!ok) return;
      const restore = busy(delForm.querySelector("button[type=submit]")!, "Deleting…");
      const result = await deleteAccount(password);
      restore();
      if (!result.ok) return showError(delForm, result.error);
      await farewell(result.username, result.cancelled);
      requestCurtainDown();
      await softNavigate(ROUTE.login);
    });

    const form = root.querySelector<HTMLFormElement>("#password-form");
    if (!form) return;
    wirePasswordToggles(root);
    clearErrorsOnInput(form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError(form, null);
      form.querySelector<HTMLElement>("[data-status]")!.hidden = true;
      const v = formValues(form);
      const restore = busy(form.querySelector("button[type=submit]")!, "Updating…");
      const result = await changePassword({ current: v.current, next: v.next });
      restore();
      if (!result.ok) {
        setFieldErrors(form, result.fields);
        return showError(form, result.error ?? null);
      }
      form.reset();
      setFieldErrors(form, {});
      const status = form.querySelector<HTMLElement>("[data-status]")!;
      status.textContent = "Password updated.";
      status.hidden = false;
    });
  },
};
