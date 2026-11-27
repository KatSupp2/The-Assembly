import { esc } from "./dom.js";

const HOLD_MS = 4600;
const END_MS = 1000;
const GLYPHS = ["♪", "♫", "♩", "♬"];

export function farewell(username: string, cancelledBookings: number): Promise<void> {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const refunded =
    cancelledBookings > 0
      ? ` Your ${cancelledBookings === 1 ? "booking has" : `${cancelledBookings} bookings have`} been cancelled and refunded.`
      : "";

  const notes = Array.from({ length: 18 }, (_, i) => {
    const x = (5 + Math.random() * 90).toFixed(1);
    const delay = (0.8 + Math.random() * 3).toFixed(2);
    const size = (14 + Math.random() * 18).toFixed(0);
    const sway = (Math.random() * 60 - 30).toFixed(0);
    return `<span class="farewell__note" style="--x:${x}%; --d:${delay}s; --s:${size}px; --w:${sway}px">${GLYPHS[i % GLYPHS.length]}</span>`;
  }).join("");

  const el = document.createElement("div");
  el.className = "farewell";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "farewell-title");
  el.setAttribute("aria-describedby", "farewell-text");
  el.tabIndex = -1;
  el.innerHTML = `
    <div class="farewell__light" aria-hidden="true"></div>
    <div class="farewell__notes" aria-hidden="true">${notes}</div>
    <div class="farewell__body">
      <span class="farewell__eyebrow">Until we meet again</span>
      <h2 class="farewell__title" id="farewell-title" style="--chars:${12 + username.length}">Thank you, ${esc(username)}.</h2>
      <span class="farewell__rule" aria-hidden="true"></span>
      <p class="farewell__text" id="farewell-text">Every note sounds better with someone listening. Your account has been closed.${refunded}</p>
      <p class="farewell__sign">The Assembly</p>
    </div>`;
  document.body.append(el);
  el.focus({ preventScroll: true });

  window.addEventListener("hashchange", () => el.remove(), { once: true });

  return new Promise((resolve) => {
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      el.classList.add("is-ending");
      window.setTimeout(resolve, reduced ? 0 : END_MS);
    };
    const timer = window.setTimeout(end, reduced ? 2500 : HOLD_MS);
    el.addEventListener("click", end);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        end();
      }
    });
  });
}
