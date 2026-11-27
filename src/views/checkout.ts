import { formatPeso } from "../../shared/pricing.js";
import type { Booking } from "../../shared/types.js";
import { type FieldErrors, hasErrors, validateEmail, validatePaymentFields } from "../../shared/validation.js";
import { salesClosed } from "../../shared/concert.js";
import { ROUTE, type View } from "../router.js";
import { salesClosedState } from "./booking.js";
import { submitPayment } from "../services/api.js";
import { createBooking, getCurrentUser, getDraft, isSeatTaken, setDraft } from "../state/store.js";
import { esc, formValues, showError } from "../ui/dom.js";
import { busy, clearErrorsOnInput, field, setFieldErrors } from "../ui/form.js";
import { steps } from "../ui/steps.js";
import { printBooking, quoteLines, reservationSummary } from "../ui/ticket.js";
import { celebrate } from "../ui/celebrate.js";

function formatCardInput(input: HTMLInputElement): void {
  const digits = input.value.replace(/\D/g, "").slice(0, 19);
  input.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiryInput(input: HTMLInputElement): void {
  const digits = input.value.replace(/\D/g, "").slice(0, 4);
  input.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

const randomDigit = () => Math.floor(Math.random() * 10);

function randomCardNumber(): string {
  const body = [4, ...Array.from({ length: 14 }, randomDigit)];
  let sum = 0;
  for (let i = body.length - 1, double = true; i >= 0; i--, double = !double) {
    let d = body[i];
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  const digits = [...body, (10 - (sum % 10)) % 10].join("");
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function randomExpiry(): string {
  const month = 1 + Math.floor(Math.random() * 12);
  const year = (new Date().getFullYear() + 1 + Math.floor(Math.random() * 5)) % 100;
  return `${String(month).padStart(2, "0")}/${String(year).padStart(2, "0")}`;
}

const randomCvv = () => Array.from({ length: 3 }, randomDigit).join("");

function confirmation(root: HTMLElement, booking: Booking): void {
  root.innerHTML = `
    ${steps(3)}
    <span class="eyebrow">Booking confirmed</span>
    <h1 class="page-title" tabindex="-1">You're going!</h1>
    <p class="lead">Your seats are reserved. Your ticket and receipt were sent to <strong>${esc(booking.contactEmail)}</strong>.
      Show booking <strong>${esc(booking.id)}</strong> at the door.</p>
    ${reservationSummary(booking)}
    <div class="hero__actions" style="margin-top:32px">
      <button type="button" class="btn btn--gold" id="print-ticket">Print ticket</button>
      <a class="btn btn--primary" href="#${ROUTE.tickets}">Go to My tickets</a>
      <a class="btn btn--ghost" href="#${ROUTE.home}">Back to concert</a>
    </div>
  `;
  root.querySelector("#print-ticket")!.addEventListener("click", () => printBooking(booking));
  window.scrollTo(0, 0);
  root.querySelector<HTMLElement>("h1")!.focus();
}

export const checkoutView: View = {
  title: "Payment",
  render(root) {
    if (salesClosed()) {
      root.innerHTML = salesClosedState();
      return;
    }
    const draft = getDraft();
    if (!draft) {
      root.innerHTML = `
        ${steps(2)}
        <div class="empty">
          <h1 class="page-title" style="font-size:28px">No seats selected</h1>
          <p class="muted">Pick your seats first, then come back to pay.</p>
          <a class="btn btn--gold" href="#${ROUTE.booking}">Choose seats</a>
        </div>`;
      return;
    }
    const user = getCurrentUser()!;

    root.innerHTML = `
      ${steps(2)}
      <div class="grid-halves">
        <section class="panel">
          <h1 class="page-title" style="font-size:32px">Payment</h1>
          <p class="muted">Card details are never stored. Only the last 4 digits appear on your ticket.</p>
          <form id="payment-form" novalidate>
            ${field({ form: "pay", name: "contactEmail", label: "Send tickets to", type: "email", autocomplete: "email", placeholder: "e.g. name@example.com", value: user.email ?? "", hint: "We'll email your ticket and receipt here." })}
            <hr class="divider">
            ${field({ form: "pay", name: "cardholderName", label: "Name on card", autocomplete: "cc-name" })}
            ${field({ form: "pay", name: "cardNumber", label: "Card number", inputmode: "numeric", autocomplete: "cc-number", value: randomCardNumber() })}
            <div class="field-row">
              ${field({ form: "pay", name: "expiry", label: "Expiry", inputmode: "numeric", autocomplete: "cc-exp", placeholder: "MM/YY", value: randomExpiry() })}
              ${field({ form: "pay", name: "cvv", label: "CVV", inputmode: "numeric", autocomplete: "cc-csc", maxlength: 4, value: randomCvv() })}
            </div>
            <label class="check">
              <input type="checkbox" name="agree" id="agree">
              <span>I have read and agree to the <a href="#${ROUTE.policies}" target="_blank" rel="noopener">Policies</a>, including the cancellation and refund terms.</span>
            </label>
            <p class="form-error" data-error role="alert" hidden></p>
            <button class="btn btn--gold btn--block" type="submit" disabled>Pay ${formatPeso(draft.quote.total)}</button>
          </form>
        </section>

        <aside class="panel panel--soft sticky">
          <h2 class="panel__title">Order summary</h2>
          <p><span class="muted">Ticket holder</span><br><strong>${esc(draft.holderName)}</strong></p>
          ${quoteLines(draft.quote)}
          <a class="link-btn" href="#${ROUTE.booking}">Change seats</a>
        </aside>
      </div>
    `;

    const form = root.querySelector<HTMLFormElement>("#payment-form")!;
    const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
    const agree = form.querySelector<HTMLInputElement>("#agree")!;
    const card = form.querySelector<HTMLInputElement>("[name=cardNumber]")!;
    const expiry = form.querySelector<HTMLInputElement>("[name=expiry]")!;
    card.addEventListener("input", () => formatCardInput(card));
    expiry.addEventListener("input", () => formatExpiryInput(expiry));
    clearErrorsOnInput(form);

    agree.addEventListener("change", () => {
      button.disabled = !agree.checked;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError(form, null);
      if (!agree.checked) return showError(form, "Please agree to the Policies to continue.");

      const { quote, holderName } = draft;
      const taken = quote.lines.find((l) => isSeatTaken(l.seatId));
      if (taken) return showError(form, `Seat ${taken.seatId} is no longer available. Please change your seats.`);

      const v = formValues(form);
      const payment = { cardholderName: v.cardholderName, cardNumber: v.cardNumber, expiry: v.expiry, cvv: v.cvv };
      const errors: FieldErrors = validatePaymentFields(payment);
      const emailError = validateEmail(v.contactEmail);
      if (emailError) errors.contactEmail = emailError;
      setFieldErrors(form, errors);
      if (hasErrors(errors)) return;

      const restore = busy(button, "Processing payment…");
      const receipt = await submitPayment(
        quote.lines.map((l) => l.seatId),
        payment,
      );
      restore();
      if (!receipt.ok) return showError(form, receipt.error);

      let booking: Booking;
      try {
        booking = createBooking(user, { holderName, contactEmail: v.contactEmail.trim(), quote, payment: receipt.data });
      } catch (err) {
        return showError(form, `${(err as Error).message} Your payment was voided.`);
      }
      setDraft(null);
      confirmation(root, booking);
      celebrate(booking);
    });
  },
};
