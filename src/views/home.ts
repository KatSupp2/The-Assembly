import { CONCERT, SALES_CLOSED_MESSAGE, SEATS, salesClosed, tierRows } from "../../shared/concert.js";
import { formatPesoShort } from "../../shared/pricing.js";
import { ABOUT_THE_SET, FAQ, PROGRAMME } from "../content/show.js";
import { navigate, ROUTE, type View } from "../router.js";
import { bookingsVisibleTo, getCurrentUser, isSeatTaken, seatsLeftInTier, seatsLeftTotal } from "../state/store.js";
import { startCountdown } from "../ui/countdown.js";
import { esc, formatDate, formatTime } from "../ui/dom.js";
import { createSeatMap } from "../ui/seatMap.js";
import { seatList } from "../ui/ticket.js";
import { focusSectionOnArrival } from "./booking.js";

export const homeView: View = {
  title: "Concert",
  render(root) {
    const user = getCurrentUser()!;
    const left = seatsLeftTotal();
    const closed = salesClosed();

    const tiers = CONCERT.tiers
      .map((t) => {
        const tierLeft = seatsLeftInTier(t.id);
        if (closed) {
          return `<div class="tier">
            <div class="tier__head"><span class="swatch swatch--${t.id}"></span><span class="tier__name">${esc(t.name)}</span><span class="tier__rows">Rows ${tierRows(t.id)}</span></div>
            <div class="tier__price">${formatPesoShort(t.price)}</div>
            <p class="muted">${esc(t.description)}</p>
            <div class="tier__foot"><span class="tier__left">Sales closed</span></div>
          </div>`;
        }
        return `
          <a class="tier tier--link" href="#${ROUTE.booking}" data-tier="${t.id}" aria-label="${esc(t.name)} section, ${formatPesoShort(t.price)}, ${tierLeft} seats left. Choose seats in this section.">
            <div class="tier__head"><span class="swatch swatch--${t.id}"></span><span class="tier__name">${esc(t.name)}</span><span class="tier__rows">Rows ${tierRows(t.id)}</span></div>
            <div class="tier__price">${formatPesoShort(t.price)}</div>
            <p class="muted">${esc(t.description)}</p>
            <div class="tier__foot">
              <span class="tier__left">${tierLeft === 0 ? "Sold out" : `${tierLeft} left`}</span>
              <span class="tier__go">Choose seats →</span>
            </div>
          </a>`;
      })
      .join("");

    const mine = bookingsVisibleTo(user).filter((b) => b.owner === user.username && b.status === "confirmed");
    const myTickets = mine.length
      ? `<section class="home-mine" aria-label="Your tickets">
          <span class="home-mine__label">You're going!</span>
          <ul class="home-mine__list">
            ${mine.map((b) => `<li><strong>${esc(b.id)}</strong> · ${esc(seatList(b.quote))}</li>`).join("")}
          </ul>
          <a class="btn btn--primary" href="#${ROUTE.tickets}">View ${mine.length === 1 ? "ticket" : "tickets"}</a>
        </section>`
      : "";

    const programme = PROGRAMME.map((p) =>
      p
        ? `<li class="programme__item">
            <span class="programme__composer">${esc(p.composer)}</span>
            <span class="programme__work">${esc(p.work)}</span>
            <span class="programme__time">${esc(p.duration)}</span>
          </li>`
        : `<li class="programme__interval">Interval</li>`,
    ).join("");

    const faq = FAQ.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("");

    root.innerHTML = `
      <div class="home-top">
        <section class="hero">
          <span class="eyebrow">A string quartet · One night only</span>
          <h1 class="hero__title" tabindex="-1">${esc(CONCERT.title)}</h1>
          <p class="lead hero__lead">${esc(CONCERT.description)}</p>
          <p class="hero__when">${esc(formatDate(CONCERT.dateTime))} · ${esc(formatTime(CONCERT.dateTime))} · ${esc(CONCERT.venue)}</p>
          ${
            closed
              ? `<p class="hero__closed">${SALES_CLOSED_MESSAGE}</p>`
              : `<div class="hero__countdown">
                  <span class="hero__countdown-label">Starts in</span>
                  <div class="countdown countdown--inline" id="countdown" aria-live="off"></div>
                </div>
                <div class="hero__actions">
                  ${
                    left === 0
                      ? `<span class="hero__left">Sold out</span>`
                      : `<a class="btn btn--gold" href="#${ROUTE.booking}">Choose your seats</a><span class="hero__left"><strong>${left}</strong> of ${SEATS.length} seats left</span>`
                  }
                </div>`
          }
        </section>

        ${
          closed
            ? `<div class="home-hall"><div id="home-map"></div></div>`
            : `<a class="home-hall" href="#${ROUTE.booking}" aria-label="Open the seat map, ${left} of ${SEATS.length} seats left">
                <div id="home-map"></div>
                <span class="home-hall__open">Open the seat map →</span>
              </a>`
        }
      </div>

      ${myTickets}

      <section class="home-section">
        <div class="section-head"><h2>Tickets</h2></div>
        <div class="tiers">${tiers}</div>
      </section>

      <section class="home-section home-split">
        <div>
          <span class="eyebrow">The evening</span>
          <h2 class="home-h2">Four players. One room.</h2>
          <p class="lead">${esc(ABOUT_THE_SET)}</p>
        </div>
        <div>
          <h3 class="programme__title">Programme</h3>
          <ol class="programme">${programme}</ol>
        </div>
      </section>

      <section class="home-section home-section--last">
        <div class="section-head">
          <h2>Good to know</h2>
          <a class="link-arrow" href="#${ROUTE.help}">More questions →</a>
        </div>
        <div class="faq faq--2col">${faq}</div>
      </section>
    `;

    root.querySelector("#home-map")!.append(createSeatMap({ isTaken: isSeatTaken, readOnly: true }).element);
    const countdown = root.querySelector<HTMLElement>("#countdown");
    if (countdown) startCountdown(countdown, () => navigate(ROUTE.home));

    for (const card of root.querySelectorAll<HTMLAnchorElement>(".tier--link")) {
      card.addEventListener("click", () => focusSectionOnArrival(card.dataset.tier!));
    }
  },
};
