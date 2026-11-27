import { CONCERT, MAX_TICKETS_PER_BOOKING, SERVICE_FEE_RATE, tierRows } from "../../shared/concert.js";
import { formatPesoShort } from "../../shared/pricing.js";
import type { View } from "../router.js";
import { esc, formatDate, formatTime } from "../ui/dom.js";

export const policiesView: View = {
  title: "Policies",
  public: true,
  render(root) {
    const prices = CONCERT.tiers
      .map((t) => `<li><strong>${esc(t.name)}</strong> (rows ${tierRows(t.id)}): ${formatPesoShort(t.price)} per seat</li>`)
      .join("");

    root.innerHTML = `
      <div class="help">
        <span class="eyebrow">The fine print</span>
        <h1 class="page-title">Policies</h1>

        <div class="help-grid">
          <section class="panel panel--soft">
            <h2>Pricing and fees</h2>
            <ul>${prices}</ul>
            <p class="muted">A ${SERVICE_FEE_RATE * 100}% service fee is added to every booking. All prices are in Philippine pesos.</p>
          </section>

          <section class="panel">
            <h2>Booking</h2>
            <ul>
              <li>Up to ${MAX_TICKETS_PER_BOOKING} seats per booking.</li>
              <li>Seats are assigned first come, first served.</li>
              <li>A booking is confirmed only after payment succeeds.</li>
              <li>Doors open at ${esc(formatTime(CONCERT.doorsOpen))}. The concert begins at ${esc(formatTime(CONCERT.dateTime))} on ${esc(formatDate(CONCERT.dateTime))}.</li>
            </ul>
          </section>

          <section class="panel">
            <h2>Cancellations and refunds</h2>
            <ul>
              <li>You can cancel a booking from My tickets at any time before the concert begins.</li>
              <li>Cancelled bookings are refunded in full to the card used.</li>
              <li>Cancelled seats are released for others to book.</li>
            </ul>
          </section>

          <section class="panel">
            <h2>Payment and privacy</h2>
            <ul>
              <li>Card details are used only to process your payment and are never stored.</li>
              <li>Your ticket and receipts show only the last 4 digits of your card.</li>
              <li>Passwords are stored in hashed form, never as plain text.</li>
            </ul>
          </section>

          <section class="panel">
            <h2>Accounts</h2>
            <ul>
              <li>An account is required to book and pay.</li>
              <li>You can only view and manage bookings made with your own account.</li>
              <li>Administrators can view and manage all bookings.</li>
            </ul>
          </section>

          <section class="panel">
            <h2>Ticket holders</h2>
            <ul>
              <li>Each booking has one named ticket holder.</li>
              <li>The holder name can be changed from My tickets until the booking is cancelled.</li>
              <li>Present your booking ID at the door.</li>
            </ul>
          </section>
        </div>
      </div>
    `;
  },
};
