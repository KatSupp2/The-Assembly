import { type FieldErrors, PASSWORD_HINT, USERNAME_HINT } from "../../shared/validation.js";
import { ROUTE, type View } from "../router.js";
import { signIn, signUp } from "../services/auth.js";
import { formValues } from "../ui/dom.js";
import { busy, field, wirePasswordToggles } from "../ui/form.js";
import { logo } from "../ui/logo.js";
import { startClickNotes } from "../ui/clickNotes.js";
import { startMusicSnow } from "../ui/musicSnow.js";
import { consumeCurtainDown, prefersReducedMotion, softNavigate } from "../ui/pageTransition.js";
import { themeToggleButton } from "../ui/theme.js";

function hallOutline(): string {
  const cx = 960;
  const cy = -40;
  const rows = Array.from({ length: 17 }, (_, i) => {
    const r = 170 + i * 82;
    return `<path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}" class="hall-outline__row" style="--i:${i}"/>`;
  }).join("");
  return `
    <svg class="hall-outline" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      ${rows}
    </svg>`;
}

export const loginView: View = {
  title: "Sign in",
  guestOnly: true,
  render(root) {
    root.innerHTML = `
      <div class="auth-page">
        ${hallOutline()}
        ${themeToggleButton("theme-toggle--corner")}
        <div class="auth-head">
          <span class="eyebrow">Welcome to</span>
          <h1 class="auth-logo" tabindex="-1">${logo("lg")}</h1>
        </div>

        <div class="auth-stage">
        <div class="flip" id="auth-flip">
          <div class="auth-tabs" role="tablist" aria-label="Sign in or sign up" data-active="signin">
            <span class="auth-tabs__indicator" aria-hidden="true"></span>
            <button type="button" role="tab" class="auth-tabs__tab" id="tab-signin" data-flip-to="signin" aria-controls="panel-signin" aria-selected="true"><span class="auth-tabs__label">Sign in</span></button>
            <button type="button" role="tab" class="auth-tabs__tab" id="tab-signup" data-flip-to="signup" aria-controls="panel-signup" aria-selected="false" tabindex="-1"><span class="auth-tabs__label">Sign up</span></button>
          </div>
          <div class="flip__inner">
          <section class="panel auth-card flip__face flip__face--front" data-face="signin" id="panel-signin" role="tabpanel" aria-labelledby="tab-signin">
            <form id="signin-form" novalidate>
              ${field({ form: "signin", name: "username", label: "Username", autocomplete: "username" })}
              ${field({ form: "signin", name: "password", label: "Password", type: "password", autocomplete: "current-password" })}
              <p class="auth-message" data-message aria-live="polite" hidden></p>
              <button class="btn btn--primary btn--block" type="submit">Sign in</button>
            </form>
          </section>

          <section class="panel auth-card flip__face flip__face--back" data-face="signup" id="panel-signup" role="tabpanel" aria-labelledby="tab-signup" data-inactive>
            <form id="signup-form" novalidate>
              ${field({ form: "signup", name: "username", label: "Username", autocomplete: "username", hint: USERNAME_HINT })}
              ${field({ form: "signup", name: "email", label: "Email", type: "email", autocomplete: "email", hint: "Your tickets and receipts are sent here." })}
              ${field({ form: "signup", name: "password", label: "Password", type: "password", autocomplete: "new-password", hint: PASSWORD_HINT })}
              ${field({ form: "signup", name: "confirm", label: "Confirm password", type: "password", autocomplete: "new-password" })}
              <p class="auth-message" data-message aria-live="polite" hidden></p>
              <button class="btn btn--primary btn--block" type="submit">Sign up</button>
            </form>
          </section>
          </div>
        </div>
        </div>
      </div>
    `;

    const snow = startMusicSnow(root.querySelector<HTMLElement>(".auth-page")!);
    const hallSvg = root.querySelector<SVGSVGElement>(".hall-outline")!;

    if (consumeCurtainDown() && !prefersReducedMotion()) {
      hallSvg.classList.add("is-entering");
      hallSvg.addEventListener("animationend", (e) => {
        if ((e.target as Element).matches(".hall-outline__row:last-child")) hallSvg.classList.remove("is-entering");
      });
    }

    const enterSite = async () => {
      if (!prefersReducedMotion()) {
        hallSvg.classList.add("is-leaving");
        await snow?.rise();
      }
      await softNavigate(ROUTE.home);
    };
    startClickNotes(root.querySelector<HTMLElement>(".auth-page")!);

    const hall = root.querySelector<SVGSVGElement>(".hall-outline")!;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const NOTES = ["♪", "♫", "♩", "♬"];
    let lastNote = "";
    const setMessage = (form: HTMLFormElement, text: string | null, kind: "error" | "success" = "error") => {
      const el = form.querySelector<HTMLElement>("[data-message]")!;
      if (!text) {
        el.hidden = true;
        el.textContent = "";
        return;
      }
      const choices = NOTES.filter((n) => n !== lastNote);
      lastNote = choices[Math.floor(Math.random() * choices.length)];
      el.className = `auth-message auth-message--${kind}`;
      el.innerHTML = `<span class="auth-message__note" aria-hidden="true">${lastNote}</span><span></span>`;
      el.lastElementChild!.textContent = text;
      el.hidden = false;
    };
    const signalError = (form: HTMLFormElement, message: string, field?: HTMLElement | null) => {
      setMessage(form, message);
      field?.focus();
      if (reduceMotion) return;
      hall.classList.remove("is-error");
      void hall.getBoundingClientRect();
      hall.classList.add("is-error");
    };

    const firstProblem = (form: HTMLFormElement, error?: string, fields: FieldErrors = {}) => {
      const name = Object.keys(fields)[0];
      return {
        message: error ?? (name ? fields[name] : "Something went wrong. Please try again."),
        field: name ? form.querySelector<HTMLElement>(`[name="${name}"]`) : form.querySelector<HTMLElement>("input"),
      };
    };
    hall.addEventListener("animationend", (e) => {
      if ((e.target as Element).matches(".hall-outline__row:last-child")) hall.classList.remove("is-error");
    });

    const flip = root.querySelector<HTMLElement>("#auth-flip")!;
    const faces = [...flip.querySelectorAll<HTMLElement>("[data-face]")];
    const tabs = [...flip.querySelectorAll<HTMLButtonElement>("[role=tab]")];
    const tabList = flip.querySelector<HTMLElement>(".auth-tabs")!;
    const showFace = (name: string, focusInput = true) => {
      tabList.dataset.active = name;
      snow?.setGravity(name === "signup" ? "up" : "down");
      for (const tab of tabs) {
        const active = tab.dataset.flipTo === name;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      }
      for (const face of faces) {
        const active = face.dataset.face === name;
        face.toggleAttribute("data-inactive", !active);
        if (active && focusInput) face.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
      }
    };
    for (const tab of tabs) {
      tab.addEventListener("click", () => showFace(tab.dataset.flipTo!));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const next = tabs[(tabs.indexOf(tab) + 1) % tabs.length];
        showFace(next.dataset.flipTo!, false);
        next.focus();
      });
    }

    wirePasswordToggles(root);

    const signinForm = root.querySelector<HTMLFormElement>("#signin-form")!;
    signinForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = formValues(signinForm);
      const restore = busy(signinForm.querySelector("button[type=submit]")!, "Signing in…");
      const result = await signIn(v.username, v.password);
      restore();
      if (!result.ok) {
        const p = firstProblem(signinForm, result.error, result.fields);
        return signalError(signinForm, p.message, p.field);
      }
      setMessage(signinForm, null);
      await enterSite();
    });

    const signupForm = root.querySelector<HTMLFormElement>("#signup-form")!;
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = formValues(signupForm);
      const restore = busy(signupForm.querySelector("button[type=submit]")!, "Creating account…");
      const result = await signUp({ username: v.username, email: v.email, password: v.password, confirm: v.confirm });
      restore();
      if (!result.ok) {
        const p = firstProblem(signupForm, result.error, result.fields);
        return signalError(signupForm, p.message, p.field);
      }
      setMessage(signupForm, null);
      signupForm.reset();
      showFace("signin", false);
      const username = signinForm.querySelector<HTMLInputElement>('[name="username"]')!;
      username.value = result.user.username;
      signinForm.querySelector<HTMLInputElement>('[name="password"]')!.focus({ preventScroll: true });
      setMessage(signinForm, `Account created. Sign in to continue, ${result.user.username}.`, "success");
    });
  },
};
