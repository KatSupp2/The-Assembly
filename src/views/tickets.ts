import { SEATS } from "../../shared/concert.js";
import { formatPeso } from "../../shared/pricing.js";
import type { Booking } from "../../shared/types.js";
import { validateHolderName } from "../../shared/validation.js";
import { ROUTE, type View } from "../router.js";
import {
  bookingsVisibleTo,
  cancelBooking,
  findBooking,
  getCurrentUser,
  isSeatTaken,
  seatsLeftTotal,
  updateHolderName,
} from "../state/store.js";
import { confirmDialog, promptDialog } from "../ui/dialog.js";
import { esc } from "../ui/dom.js";
import { createSeatMap, describeSeat } from "../ui/seatMap.js";
import { printBooking, seatList, ticketCard } from "../ui/ticket.js";

function adminStats(all: Booking[]): string {
  const confirmed = all.filter((b) => b.status === "confirmed");
  const revenue = confirmed.reduce((sum, b) => sum + b.payment.amount, 0);
  const sold = SEATS.length - seatsLeftTotal();
  const stat = (label: string, value: string) =>
    `<div class="stat"><div class="stat__label">${label}</div><div class="stat__value">${value}</div></div>`;
  return `<div class="stats">
    ${stat("Revenue", formatPeso(revenue))}
    ${stat("Bookings", String(confirmed.length))}
    ${stat("Seats sold", `${sold} / ${SEATS.length}`)}
    ${stat("Cancelled", String(all.length - confirmed.length))}
  </div>`;
}

function wireSalesMap(host: HTMLElement, all: Booking[]): void {
  const owner = new Map<string, Booking>();
  for (const b of all) if (b.status === "confirmed") b.quote.lines.forEach((l) => owner.set(l.seatId, b));

  const map = createSeatMap({ isTaken: isSeatTaken, readOnly: true });
  map.element.classList.add("seatmap--sales");
  host.prepend(map.element);
  const tip = host.querySelector<HTMLElement>("#sales-tip")!;

  const svg = map.element.querySelector("svg")!;
  svg.removeAttribute("aria-hidden");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "Seat sales map. Focus a sold seat to see who booked it.");
  for (const g of map.element.querySelectorAll<SVGGElement>("[data-seat].is-taken")) {
    const b = owner.get(g.dataset.seat!);
    if (!b) continue;
    g.removeAttribute("aria-hidden");
    g.setAttribute("tabindex", "0");
    g.setAttribute("aria-label", `${describeSeat(g.dataset.seat!)!.label}, booked by ${b.holderName}, ${b.id}`);
  }

  const hide = () => {
    tip.hidden = true;
  };
  const show = (g: SVGGElement) => {
    const id = g.dataset.seat!;
    const b = owner.get(id);
    if (!b) return hide();
    tip.innerHTML = `
      <span class="seat-sales__tip-seat">${esc(describeSeat(id)!.label)}</span>
      <strong>${esc(b.holderName)}</strong>
      <span>${esc(b.id)} · ${esc(b.owner)} · ${b.quote.quantity} seat${b.quote.quantity === 1 ? "" : "s"}</span>`;
    tip.hidden = false;
    const hb = host.getBoundingClientRect();
    const sb = g.getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    const x = Math.min(Math.max(sb.left + sb.width / 2 - hb.left, half + 4), hb.width - half - 4);
    const above = sb.top - hb.top - tip.offsetHeight - 10;
    tip.style.left = `${x}px`;
    tip.style.top = `${above >= 0 ? above : sb.bottom - hb.top + 10}px`;
  };
  const seatOf = (e: Event) => (e.target as Element).closest<SVGGElement>("[data-seat].is-taken");
  map.element.addEventListener("mouseover", (e) => {
    const g = seatOf(e);
    if (g) show(g);
    else hide();
  });
  map.element.addEventListener("mouseleave", hide);
  map.element.addEventListener("click", (e) => {
    const g = seatOf(e);
    if (g) show(g);
    else hide();
  });
  map.element.addEventListener("focusin", (e) => {
    const g = seatOf(e);
    if (g) show(g);
  });
  map.element.addEventListener("focusout", hide);
}

type StatusFilter = "all" | "confirmed" | "cancelled";

function matches(b: Booking, query: string, status: StatusFilter): boolean {
  if (status !== "all" && b.status !== status) return false;
  if (!query) return true;
  const haystack = [b.id, b.holderName, b.owner, b.contactEmail, seatList(b.quote), b.payment.transactionId]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

const openDetails = new Set<string>();
let pendingStatus = "";

let query = "";
let statusFilter: StatusFilter = "all";

export const ticketsView: View = {
  title: "My tickets",
  render(root) {
    const user = getCurrentUser()!;
    const isAdmin = user.role === "admin";
    const all = bookingsVisibleTo(user);

    const toolbar = `
      <div class="toolbar" role="search">
        <label class="field toolbar__search">
          <span class="field__label">Search bookings</span>
          <input class="field__input" type="search" id="booking-search" placeholder="Booking ID, holder, account, seat…" value="">
        </label>
        <label class="field">
          <span class="field__label">Status</span>
          <select class="field__input" id="booking-status">
            <option value="all">All</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      </div>`;

    root.innerHTML = `<div id="tickets-page">
      <span class="eyebrow">${isAdmin ? "Administrator" : "Your bookings"}</span>
      <h1 class="page-title" tabindex="-1">${isAdmin ? "All bookings" : "My tickets"}</h1>
      ${
        isAdmin
          ? `<section class="panel seat-sales" aria-labelledby="sales-title">
               <div class="seat-sales__head">
                 <h2 class="panel__title" id="sales-title">Seat sales map</h2>
               </div>
               <div class="seat-sales__map" id="sales-map"><div class="seat-sales__tip" id="sales-tip" role="tooltip" hidden></div></div>
               <div class="legend"><span><i class="swatch swatch--front"></i>Available (by section)</span><span><i class="swatch swatch--taken"></i>Sold</span></div>
             </section>
             ${adminStats(all)}`
          : ""
      }
      <p class="page-status" role="status"${pendingStatus ? "" : " hidden"}>${esc(pendingStatus)}</p>
      <p class="form-error" data-error role="alert" hidden></p>
      ${
        all.length === 0
          ? `<div class="empty">
               <h2>No tickets yet</h2>
               <p class="muted">${isAdmin ? "No one has booked seats yet." : "Choose your seats to get your first ticket."}</p>
               ${isAdmin ? "" : `<a class="btn btn--gold" href="#${ROUTE.booking}">Choose seats</a>`}
             </div>`
          : `${isAdmin || all.length > 3 ? toolbar : ""}
             <p class="muted" id="result-count" aria-live="polite"></p>
             <div class="ticket-list" id="ticket-list"></div>`
      }
    </div>`;

    if (isAdmin) {
      wireSalesMap(root.querySelector<HTMLElement>("#sales-map")!, all);
    }

    const page = root.querySelector<HTMLElement>("#tickets-page")!;
    pendingStatus = "";
    const errorEl = root.querySelector<HTMLElement>("[data-error]")!;
    const listEl = root.querySelector<HTMLElement>("#ticket-list");
    const countEl = root.querySelector<HTMLElement>("#result-count");
    const searchEl = root.querySelector<HTMLInputElement>("#booking-search");
    const statusEl = root.querySelector<HTMLSelectElement>("#booking-status");

    const fail = (msg: string) => {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    };

    const renderList = () => {
      if (!listEl || !countEl) return;
      const shown = all.filter((b) => matches(b, query, statusFilter));
      listEl.innerHTML = shown.map((b) => ticketCard(b, { showOwner: isAdmin, actions: true, expanded: openDetails.has(b.id) })).join("");
      countEl.textContent =
        shown.length === all.length ? `${all.length} booking${all.length === 1 ? "" : "s"}` : `Showing ${shown.length} of ${all.length} bookings`;
      if (shown.length === 0) listEl.innerHTML = `<div class="empty"><p class="muted">No bookings match your search.</p></div>`;
    };

    if (searchEl && statusEl) {
      searchEl.value = query;
      statusEl.value = statusFilter;
      searchEl.addEventListener("input", () => {
        query = searchEl.value.trim();
        renderList();
      });
      statusEl.addEventListener("change", () => {
        statusFilter = statusEl.value as StatusFilter;
        renderList();
      });
    } else {
      query = "";
      statusFilter = "all";
    }
    renderList();

    page.addEventListener("click", async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-action]");
      if (!btn) return;
      const id = btn.dataset.id!;
      const booking = findBooking(id);
      if (!booking) return;

      try {
        switch (btn.dataset.action) {
          case "details": {
            if (openDetails.has(id)) openDetails.delete(id);
            else openDetails.add(id);
            renderList();
            page.querySelector<HTMLButtonElement>(`button[data-action="details"][data-id="${id}"]`)?.focus();
            return;
          }
          case "print":
            printBooking(booking);
            return;
          case "rename": {
            const name = await promptDialog("Change ticket holder", "Ticket holder name", booking.holderName);
            if (name === null) return;
            const err = validateHolderName(name);
            if (err) return fail(err);
            updateHolderName(user, id, name.trim());
            pendingStatus = `Ticket holder for ${id} changed to ${name.trim()}.`;
            break;
          }
          case "cancel": {
            const ok = await confirmDialog(
              `Cancel ${booking.id}?`,
              `Seats ${seatList(booking.quote)} will be released and ${formatPeso(booking.payment.amount)} refunded to ${booking.payment.maskedCard}.`,
              "Cancel booking",
            );
            if (!ok) return;
            cancelBooking(user, id);
            pendingStatus = `Booking ${id} cancelled. ${formatPeso(booking.payment.amount)} will be refunded.`;
            break;
          }
        }
        this.render(root);
      } catch (err) {
        fail((err as Error).message);
      }
    });
  },
};
