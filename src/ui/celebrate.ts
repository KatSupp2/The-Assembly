import { CONCERT } from "../../shared/concert.js";
import type { Booking } from "../../shared/types.js";
import { esc, formatDate, formatTime } from "./dom.js";
import { seatList } from "./ticket.js";

const GLYPHS = ["♪", "♫", "♩", "♬"];
const NOTE_COUNT = 26;
const CLOSE_MS = 650;

export function celebrate(booking: Booking): void {
  const layers = Math.min(3, booking.quote.quantity);
  const seats = booking.quote.quantity;

  const backs = Array.from({ length: layers - 1 }, (_, i) => {
    const k = layers - 1 - i;
    return `<div class="celebrate__ticket celebrate__ticket--back" style="--k:${k}; --i:${i}" aria-hidden="true"></div>`;
  }).join("");

  const notes = Array.from({ length: NOTE_COUNT }, (_, i) => {
    const gold = i % 3 !== 0;
    return `<span class="celebrate__note" style="--x:${(Math.random() * 100).toFixed(1)}%; --d:${(Math.random() * 1.6).toFixed(2)}s; --s:${(14 + Math.random() * 22).toFixed(0)}px; --r:${(Math.random() * 60 - 30).toFixed(0)}deg; --c:${gold ? "var(--gold)" : "rgba(255,255,255,0.85)"}">${GLYPHS[i % GLYPHS.length]}</span>`;
  }).join("");

  const dialog = document.createElement("dialog");
  dialog.className = "celebrate";
  dialog.style.setProperty("--front-i", String(layers - 1));
  dialog.setAttribute("aria-labelledby", "celebrate-title");
  dialog.innerHTML = `
    <div class="celebrate__notes" aria-hidden="true">${notes}</div>
    <div class="celebrate__body">
      <span class="celebrate__eyebrow">Payment received</span>
      <h2 class="celebrate__title" id="celebrate-title">You're going!</h2>

      <div class="celebrate__stack">
        ${backs}
        <div class="celebrate__ticket celebrate__ticket--front">
          <div class="celebrate__main">
            <span class="celebrate__date">${esc(formatDate(CONCERT.dateTime))} · ${esc(formatTime(CONCERT.dateTime))}</span>
            <strong class="celebrate__show">${esc(CONCERT.title)}</strong>
            <span class="celebrate__seats">${esc(seatList(booking.quote))}</span>
            <span class="celebrate__venue">${esc(CONCERT.venue)}</span>
          </div>
          <div class="celebrate__stub">
            <span>Admit</span>
            <strong>${seats}</strong>
            <span class="celebrate__id">${esc(booking.id)}</span>
          </div>
          <span class="celebrate__shine" aria-hidden="true"></span>
        </div>
      </div>

      <p class="celebrate__note-text">${seats} ${seats === 1 ? "ticket is" : "tickets are"} on the way to <strong>${esc(booking.contactEmail)}</strong>.</p>
      <button type="button" class="btn btn--gold celebrate__continue">Continue</button>
    </div>`;

  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    const finish = () => {
      dialog.close();
      dialog.remove();
      document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    dialog.classList.add("is-closing");
    window.setTimeout(finish, CLOSE_MS);
  };
  dialog.querySelector(".celebrate__continue")!.addEventListener("click", close);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) close();
  });

  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector<HTMLButtonElement>(".celebrate__continue")!.focus({ preventScroll: true });
}
