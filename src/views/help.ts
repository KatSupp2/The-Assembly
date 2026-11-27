import { FAQ_MORE } from "../content/show.js";
import { ROUTE, type View } from "../router.js";
import { esc } from "../ui/dom.js";

export const helpView: View = {
  title: "Help",
  public: true,
  render(root) {
    root.innerHTML = `
      <div class="help">
        <span class="eyebrow">Support</span>
        <h1 class="page-title">Help</h1>

        <div class="help-grid help-grid--2">
          <section class="panel">
            <h2>How to book</h2>
            <ol>
              <li>Sign in, or create an account if you don't have one yet.</li>
              <li>Open <strong>Book seats</strong> and tap seats on the hall map. Each seat shows its price.</li>
              <li>Enter the ticket holder's name and continue to payment.</li>
              <li>Pay by card. Your booking is confirmed right away.</li>
              <li>Find your tickets under <strong>My tickets</strong>. You can change the holder name or cancel from there.</li>
            </ol>
            <p class="muted">For fees, refunds, and seat limits, see our <a href="#${ROUTE.policies}">Policies</a>.</p>
            <p class="muted">Still need help? <a href="#${ROUTE.contact}">Contact us</a>. We reply within 1 business day.</p>
          </section>

          <section>
            <h2>Frequently asked questions</h2>
            <div class="faq">
              <details>
                <summary>Why do I need an account to book?</summary>
                <p>Signing in links your bookings and payments to you, so only you can view, change, or cancel them.</p>
              </details>
              <details>
                <summary>Is my card information stored?</summary>
                <p>No. Card details are used only to process the payment. Your ticket shows only the last 4 digits.</p>
              </details>
              <details>
                <summary>Can I choose seats in different sections?</summary>
                <p>Yes. You can mix Front, Middle, and Rear seats in one booking. Each seat is charged at its section's price.</p>
              </details>
              <details>
                <summary>Can I change the name on my ticket?</summary>
                <p>Yes. Open My tickets and choose "Change holder" on the booking.</p>
              </details>
              <details>
                <summary>How do I cancel a booking?</summary>
                <p>Open My tickets and choose "Cancel booking". Your seats are released and the payment is refunded to your card.</p>
              </details>
              <details>
                <summary>A seat I wanted is greyed out. Why?</summary>
                <p>Greyed-out seats have already been booked. Pick another available seat on the map.</p>
              </details>
              ${FAQ_MORE.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
            </div>
          </section>
        </div>
      </div>
    `;
  },
};
