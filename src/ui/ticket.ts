import { CONCERT, salesClosed } from "../../shared/concert.js";
import { formatPeso } from "../../shared/pricing.js";
import type { Booking, Quote } from "../../shared/types.js";
import { esc, formatDate, formatDateTime, formatTime } from "./dom.js";

export function seatList(q: Quote): string {
  return q.lines.map((l) => l.seatId).join(", ");
}

export function quoteLines(q: Quote): string {
  const lines = q.lines
    .map((l) => `<li><span>Seat ${esc(l.seatId)} <span class="muted">· ${esc(l.tierName)}</span></span><span>${formatPeso(l.price)}</span></li>`)
    .join("");
  return `
    <ul class="lines">${lines}</ul>
    <div class="totals">
      <div><span>Subtotal</span><span>${formatPeso(q.subtotal)}</span></div>
      <div><span>Service fee</span><span>${formatPeso(q.serviceFee)}</span></div>
      <div class="totals__grand"><span>Total</span><span>${formatPeso(q.total)}</span></div>
    </div>`;
}

interface TicketOptions {
  showOwner?: boolean;
  actions?: boolean;
  confirmation?: boolean;
  expanded?: boolean;
}

export function ticketCard(b: Booking, opts: TicketOptions = {}): string {
  const cancelled = b.status === "cancelled";
  const classes = ["ticket", cancelled ? "is-cancelled" : "", opts.confirmation ? "ticket--confirmation" : ""].join(" ");

  const detailsId = `details-${b.id}`;
  const detailsBtn = `<button type="button" class="link-btn ticket__toggle" data-action="details" data-id="${esc(b.id)}" aria-expanded="${opts.expanded ? "true" : "false"}" aria-controls="${detailsId}">${opts.expanded ? "Hide details" : "Details"}</button>`;
  const details = opts.expanded
    ? `<div class="ticket__details" id="${detailsId}">
         <ul class="ticket__lines">
           ${b.quote.lines.map((l) => `<li><span>Seat ${esc(l.seatId)} <span class="muted">· ${esc(l.tierName)}</span></span><span>${formatPeso(l.price)}</span></li>`).join("")}
           <li><span class="muted">Service fee</span><span>${formatPeso(b.quote.serviceFee)}</span></li>
         </ul>
         <dl class="kv">
           <dt>Sent to</dt><dd>${esc(b.contactEmail)}</dd>
           <dt>Paid on</dt><dd>${esc(formatDateTime(b.payment.paidAt))}</dd>
         </dl>
       </div>`
    : "";

  const actions =
    opts.actions && !cancelled
      ? `<div class="ticket__actions">
           ${detailsBtn}
           <button type="button" class="link-btn" data-action="print" data-id="${esc(b.id)}">Print ticket</button>
           <button type="button" class="link-btn" data-action="rename" data-id="${esc(b.id)}">Change holder</button>
           ${salesClosed() ? "" : `<button type="button" class="link-btn" data-action="cancel" data-id="${esc(b.id)}">Cancel booking</button>`}
         </div>`
      : opts.actions
        ? `<div class="ticket__actions">${detailsBtn}</div>`
        : "";

  const layers = cancelled ? 1 : Math.min(3, b.quote.quantity);
  const behind = Array.from({ length: layers - 1 }, (_, i) => `<span class="ticket-stack__layer" style="--k:${i + 1}" aria-hidden="true"></span>`)
    .reverse()
    .join("");

  return `
    <div class="ticket-stack" data-layers="${layers}">${behind}
    <article class="${classes}">
      <div class="ticket__main">
        <span class="eyebrow">${esc(formatDate(CONCERT.dateTime))} · ${esc(formatTime(CONCERT.dateTime))}</span>
        <h3>${esc(CONCERT.title)}</h3>
        <div class="ticket__seats">${esc(seatList(b.quote))}</div>
        <dl class="kv">
          <dt>Holder</dt><dd>${esc(b.holderName)}</dd>
          <dt>Venue</dt><dd>${esc(CONCERT.venue)}</dd>
          ${opts.showOwner ? `<dt>Account</dt><dd>${esc(b.owner)}</dd>` : ""}
          <dt>Paid</dt><dd>${formatPeso(b.payment.amount)} · ${esc(b.payment.maskedCard)}</dd>
        </dl>
        ${actions}
        ${details}
      </div>
      <div class="ticket__stub">
        <div>
          <div class="muted" style="font-size:12px">Booking</div>
          <div class="ticket__id">${esc(b.id)}</div>
        </div>
        <div>
          <span class="badge badge--${b.status}">${esc(b.status)}</span>
        </div>
        <div class="muted" style="font-size:12px">${b.quote.quantity} seat${b.quote.quantity > 1 ? "s" : ""} · ${esc(b.payment.transactionId)}</div>
      </div>
    </article>
    </div>`;
}

export function printBooking(b: Booking): void {
  let target = document.querySelector<HTMLElement>("#print-root");
  if (!target) {
    target = document.createElement("div");
    target.id = "print-root";
    document.body.append(target);
  }
  target.innerHTML = `
    <div class="print-head">The Assembly · ${esc(CONCERT.title)}</div>
    ${ticketCard(b, { confirmation: true })}
    <dl class="kv print-meta">
      <dt>Doors open</dt><dd>${esc(formatTime(CONCERT.doorsOpen))}</dd>
      <dt>Address</dt><dd>${esc(CONCERT.address)}</dd>
      <dt>Paid at</dt><dd>${esc(formatDateTime(b.payment.paidAt))}</dd>
    </dl>
    <p class="print-note">Present this ticket and booking ID at the door.</p>`;

  document.body.classList.add("printing");
  const done = () => {
    document.body.classList.remove("printing");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
}

export function reservationSummary(b: Booking): string {
  return `
    <div class="grid-2">
      <div>${ticketCard(b, { showOwner: true, confirmation: true })}</div>
      <aside class="panel">
        <h2 class="panel__title">Reservation summary</h2>
        ${quoteLines(b.quote)}
        <dl class="kv">
          <dt>Sent to</dt><dd>${esc(b.contactEmail)}</dd>
          <dt>Transaction</dt><dd>${esc(b.payment.transactionId)}</dd>
          <dt>Card</dt><dd>${esc(b.payment.maskedCard)}</dd>
          <dt>Paid at</dt><dd>${esc(formatDateTime(b.payment.paidAt))}</dd>
          <dt>Doors open</dt><dd>${esc(formatTime(CONCERT.doorsOpen))}</dd>
        </dl>
      </aside>
    </div>`;
}
