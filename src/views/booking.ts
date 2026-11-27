import { CONCERT, MAX_TICKETS_PER_BOOKING, SALES_CLOSED_MESSAGE, salesClosed, tierRows } from "../../shared/concert.js";
import { calculateQuote, formatPeso, formatPesoShort } from "../../shared/pricing.js";
import { validateHolderName } from "../../shared/validation.js";
import { navigate, ROUTE, type View } from "../router.js";
import { requestQuote } from "../services/api.js";
import { getDraft, getSelection, isSeatTaken, seatsLeftInTier, setDraft, setSelection } from "../state/store.js";
import { esc, showError } from "../ui/dom.js";
import { busy, clearErrorsOnInput, field, setFieldErrors } from "../ui/form.js";
import { createSeatMap, describeSeat } from "../ui/seatMap.js";
import { createSeatPov, distanceToStage, prefersReducedMotion } from "../ui/seatPov.js";
import { steps } from "../ui/steps.js";

export function salesClosedState(): string {
  return `
    <div class="empty">
      <h1 class="page-title" tabindex="-1" style="font-size:32px">Ticket sales have closed</h1>
      <p class="muted">${SALES_CLOSED_MESSAGE}</p>
      <a class="btn btn--primary" href="#${ROUTE.tickets}">Your tickets</a>
    </div>`;
}

let fastSwitchOn = false;

let arrivalTier: string | null = null;
export function focusSectionOnArrival(tierId: string): void {
  arrivalTier = tierId;
}

export const bookingView: View = {
  title: "Choose seats",
  render(root) {
    if (salesClosed()) {
      root.innerHTML = salesClosedState();
      return;
    }
    const selected = new Set(getSelection());
    const holderDefault = getDraft()?.holderName ?? "";

    const legend = CONCERT.tiers
      .map(
        (t) => `<button type="button" class="legend__item" data-tier="${t.id}" aria-pressed="false" title="Highlight ${esc(t.name)} section">
          <i class="swatch swatch--${t.id}"></i>${esc(t.name)} (${tierRows(t.id)}) · ${formatPesoShort(t.price)}
          <span class="legend__count">${seatsLeftInTier(t.id)} left</span></button>`,
      )
      .join("");

    root.innerHTML = `
      ${steps(1)}
      <div class="grid-2">
        <section>
          <h1 class="page-title" tabindex="-1">Choose your seats</h1>
          <p class="muted">Tap a seat to see the view from it and add it. Up to ${MAX_TICKETS_PER_BOOKING} seats per booking. Select a section below to highlight it.</p>
          <div class="fast-bar">
            <button type="button" class="fast-toggle" id="fast-toggle" role="switch" aria-checked="false">
              <span class="fast-toggle__track" aria-hidden="true"><span class="fast-toggle__knob"></span></span>
              Fast selection
            </button>
            <span class="fast-bar__hint">Pick several seats at once, without the seat view.<span class="fast-bar__shift"> Or hold <kbd>Left Shift</kbd> while clicking.</span></span>
          </div>
          <div class="hall" id="hall" data-view="map">
            <div id="map"></div>
            <span class="hall__fast" aria-hidden="true">Fast selection</span>
            <div class="hall__pov" aria-label="View from the selected seat">
              <canvas class="hall__canvas" aria-hidden="true"></canvas>
              <p class="hall__seat" id="pov-caption" aria-live="polite"></p>
              <button type="button" class="btn btn--primary hall__back" id="back-to-map">← Back to seat map</button>
            </div>
          </div>
          <div class="legend">
            ${legend}
            <span><i class="swatch swatch--selected"></i>Selected</span>
            <span><i class="swatch swatch--taken"></i>Taken</span>
          </div>
        </section>

        <aside class="panel sticky">
          <div class="seat-info" id="seat-info" aria-live="polite"></div>
          <div class="panel__head">
            <h2 class="panel__title">Your seats</h2>
            <button type="button" class="link-btn" id="clear-seats" hidden>Clear all</button>
          </div>
          <ul class="lines" id="selected-list"></ul>
          <div class="totals" id="totals"></div>
          <form id="booking-form" novalidate>
            ${field({ form: "book", name: "holderName", label: "Ticket holder name", value: holderDefault, autocomplete: "name", hint: "The name on the ticket. You can change it later." })}
            <p class="form-error" data-error role="alert" hidden></p>
            <button class="btn btn--primary btn--block" type="submit" id="continue">Continue to payment</button>
          </form>
        </aside>
      </div>
    `;

    const form = root.querySelector<HTMLFormElement>("#booking-form")!;
    const info = root.querySelector<HTMLElement>("#seat-info")!;
    const list = root.querySelector<HTMLElement>("#selected-list")!;
    const totals = root.querySelector<HTMLElement>("#totals")!;
    const continueBtn = root.querySelector<HTMLButtonElement>("#continue")!;
    const clearBtn = root.querySelector<HTMLButtonElement>("#clear-seats")!;
    clearErrorsOnInput(form);

    const showSeat = (seatId: string | null) => {
      const d = seatId ? describeSeat(seatId) : null;
      if (!d) {
        info.innerHTML = `<div class="seat-info__label">Hover or tap a seat</div><div class="seat-info__price">—</div>`;
        return;
      }
      const state = isSeatTaken(seatId!) ? " · Taken" : selected.has(seatId!) ? " · Selected" : "";
      info.innerHTML = `
        <div class="seat-info__label">${esc(d.label)} · ${esc(d.tierName)}${state}</div>
        <div class="seat-info__price">${formatPeso(d.price)}</div>
        <div class="seat-info__label">${Math.round(distanceToStage(seatId!))} m from the stage</div>`;
    };

    const hall = root.querySelector<HTMLElement>("#hall")!;
    const povCaption = root.querySelector<HTMLElement>("#pov-caption")!;
    const backBtn = root.querySelector<HTMLButtonElement>("#back-to-map")!;
    const povCanvas = root.querySelector<HTMLCanvasElement>(".hall__canvas")!;
    const pov = createSeatPov(povCanvas, {
      isTaken: isSeatTaken,
      isSelected: (id) => selected.has(id),
      mapFrame: () => {
        const svg = map.element.querySelector("svg");
        if (!svg) return null;
        const r = svg.getBoundingClientRect();
        const c = povCanvas.getBoundingClientRect();
        const vb = svg.viewBox.baseVal;
        const s = Math.min(r.width / vb.width, r.height / vb.height);
        return {
          ox: r.left - c.left + (r.width - vb.width * s) / 2,
          oy: r.top - c.top + (r.height - vb.height * s) / 2,
          s,
        };
      },
    });
    const reduceMotion = prefersReducedMotion();
    const HANDOVER_MS = 260;
    let viewing: string | null = null;
    const pause = (ms: number) => new Promise((r) => window.setTimeout(r, reduceMotion ? 0 : ms));

    const enterSeatView = async (seatId: string) => {
      viewing = seatId;
      povCaption.textContent = describeSeat(seatId)!.label;
      hall.dataset.view = "pov";
      pov.overhead();
      await pause(HANDOVER_MS);
      await pov.flyToSeat(seatId);
      backBtn.focus({ preventScroll: true });
    };

    const backToMap = async () => {
      if (hall.dataset.view !== "pov") return;
      const seat = viewing;
      await pov.flyToOverhead();
      hall.dataset.view = "map";
      await pause(HANDOVER_MS);
      viewing = null;
      if (seat) map.element.querySelector<SVGElement>(`[data-seat="${seat}"]`)?.focus({ preventScroll: true });
    };

    backBtn.addEventListener("click", backToMap);
    hall.addEventListener("keydown", (e) => {
      if (e.key === "Escape") backToMap();
    });

    const backToOverview = () => {
      const ids = [...selected];
      showSeat(ids.length ? ids[ids.length - 1] : null);
    };

    const fastToggle = root.querySelector<HTMLButtonElement>("#fast-toggle")!;
    let shiftHeld = false;
    let fastSelect = false;
    const updateFast = () => {
      fastSelect = fastSwitchOn || shiftHeld;
      hall.classList.toggle("is-fast", fastSelect);
      fastToggle.setAttribute("aria-checked", String(fastSwitchOn));
    };
    fastToggle.addEventListener("click", () => {
      fastSwitchOn = !fastSwitchOn;
      updateFast();
    });
    const onKey = (e: KeyboardEvent) => {
      if (!hall.isConnected) {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("keyup", onKey);
        window.removeEventListener("blur", onBlur);
        return;
      }
      if (e.code !== "ShiftLeft") return;
      shiftHeld = e.type === "keydown";
      updateFast();
    };
    const onBlur = () => {
      shiftHeld = false;
      updateFast();
    };
    updateFast();
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);

    const renderSummary = () => {
      const ids = [...selected];
      setSelection(ids);
      continueBtn.disabled = ids.length === 0;
      clearBtn.hidden = ids.length === 0;

      if (ids.length === 0) {
        list.innerHTML = `<li class="muted">No seats selected yet.</li>`;
        totals.innerHTML = "";
        return;
      }
      list.innerHTML = ids
        .map((id) => {
          const d = describeSeat(id)!;
          return `<li class="selected-seat"><span>${esc(d.label)} <span class="muted">· ${esc(d.tierName)}</span></span>
            <span>${formatPesoShort(d.price)}<button type="button" class="link-btn" data-remove="${esc(id)}" aria-label="Remove ${esc(d.label)}">Remove</button></span></li>`;
        })
        .join("");

      const q = calculateQuote(ids);
      if (q.ok) {
        totals.innerHTML = `
          <div><span>Subtotal (${q.data.quantity})</span><span>${formatPeso(q.data.subtotal)}</span></div>
          <div><span>Service fee</span><span>${formatPeso(q.data.serviceFee)}</span></div>
          <div class="totals__grand"><span>Total</span><span>${formatPeso(q.data.total)}</span></div>`;
      }
    };

    const map = createSeatMap({
      isTaken: isSeatTaken,
      isSelected: (id) => selected.has(id),
      onToggle: (id) => {
        showError(form, null);
        if (selected.has(id)) {
          selected.delete(id);
          map.refresh();
          renderSummary();
          return backToOverview();
        }
        if (selected.size >= MAX_TICKETS_PER_BOOKING) {
          return showError(form, `You can book up to ${MAX_TICKETS_PER_BOOKING} seats at a time.`);
        }
        selected.add(id);
        map.refresh();
        renderSummary();
        showSeat(id);
        if (!fastSelect) void enterSeatView(id);
      },
      onInspect: showSeat,
    });
    root.querySelector("#map")!.append(map.element);
    map.element.scrollLeft = (map.element.scrollWidth - map.element.clientWidth) / 2;

    clearBtn.addEventListener("click", () => {
      selected.clear();
      showError(form, null);
      map.refresh();
      renderSummary();
      backToOverview();
    });

    const legendButtons = [...root.querySelectorAll<HTMLButtonElement>(".legend__item")];
    const highlightTier = (tierId: string | null) => {
      legendButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tier === tierId)));
      map.highlight(tierId);
    };
    for (const btn of legendButtons) {
      btn.addEventListener("click", () => {
        const on = btn.getAttribute("aria-pressed") !== "true";
        highlightTier(on ? btn.dataset.tier! : null);
      });
    }
    if (arrivalTier) highlightTier(arrivalTier);
    arrivalTier = null;

    list.addEventListener("click", (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>("[data-remove]")?.dataset.remove;
      if (!id) return;
      selected.delete(id);
      map.refresh();
      renderSummary();
      backToOverview();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const holderName = (new FormData(form).get("holderName") as string).trim();
      const ids = [...selected];

      showError(form, null);
      if (ids.length === 0) return showError(form, "Select at least one seat.");
      const nameError = validateHolderName(holderName);
      setFieldErrors(form, nameError ? { holderName: nameError } : {});
      if (nameError) return;
      const taken = ids.find(isSeatTaken);
      if (taken) return showError(form, `Seat ${taken} is no longer available.`);

      const restore = busy(continueBtn, "Checking seats…");
      const quote = await requestQuote(ids);
      restore();
      if (!quote.ok) return showError(form, quote.error);

      setDraft({ holderName, quote: quote.data });
      navigate(ROUTE.checkout);
    });

    renderSummary();
    backToOverview();
  },
};
