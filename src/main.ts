import "./styles.css";
import { currentPath, ROUTE, startRouter, type Routes } from "./router.js";
import { signOut } from "./services/auth.js";
import { getCurrentUser, hasUnsavedWork } from "./state/store.js";
import { esc } from "./ui/dom.js";
import { logo } from "./ui/logo.js";
import { requestCurtainDown, softNavigate } from "./ui/pageTransition.js";
import { applyTheme, themeToggleButton } from "./ui/theme.js";
import { accountView } from "./views/account.js";
import { bookingView } from "./views/booking.js";
import { checkoutView } from "./views/checkout.js";
import { contactView } from "./views/contact.js";
import { helpView } from "./views/help.js";
import { homeView } from "./views/home.js";
import { loginView } from "./views/login.js";
import { policiesView } from "./views/policies.js";
import { ticketsView } from "./views/tickets.js";

const routes: Routes = {
  [ROUTE.login]: loginView,
  [ROUTE.home]: homeView,
  [ROUTE.help]: helpView,
  [ROUTE.policies]: policiesView,
  [ROUTE.contact]: contactView,
  [ROUTE.booking]: bookingView,
  [ROUTE.checkout]: checkoutView,
  [ROUTE.tickets]: ticketsView,
  [ROUTE.account]: accountView,
};

document.querySelector<HTMLElement>("#brand")!.innerHTML = logo("md");

const nav = document.querySelector<HTMLElement>("#nav")!;
const app = document.querySelector<HTMLElement>("#app")!;

function link(path: string, label: string): string {
  const path_ = currentPath();
  const active = path_ === path || (path === ROUTE.booking && path_ === ROUTE.checkout);
  return `<a href="#${path}"${active ? ' aria-current="page"' : ""}>${label}</a>`;
}

function renderNav(): void {
  const user = getCurrentUser();
  const ticketsLabel = user?.role === "admin" ? "All bookings" : "My tickets";
  nav.innerHTML = user
    ? `
      <div class="nav__links">
        ${link(ROUTE.home, "Concert")}
        ${link(ROUTE.booking, "Book seats")}
        ${link(ROUTE.tickets, ticketsLabel)}
      </div>
      <div class="nav__tools">
      ${themeToggleButton("nav__theme")}
      <details class="menu" id="account-menu">
        <summary class="menu__trigger" aria-label="Account menu for ${esc(user.username)}">
          <span class="menu__avatar" aria-hidden="true">${esc(user.username.charAt(0).toUpperCase())}</span>
          <span class="menu__name">${esc(user.username)}</span>
        </summary>
        <div class="menu__list" role="menu">
          <div class="menu__meta">${user.email ? esc(user.email) : user.role === "admin" ? "Administrator" : ""}</div>
          <a role="menuitem" href="#${ROUTE.account}">Account</a>
          <a role="menuitem" href="#${ROUTE.tickets}">${ticketsLabel}</a>
          <button role="menuitem" type="button" id="signout">Sign out</button>
        </div>
      </details>
      </div>`
    : `<div class="nav__links">${link(ROUTE.login, "Sign in")}</div><div class="nav__tools">${themeToggleButton("nav__theme")}</div>`;

  nav.querySelector("#signout")?.addEventListener("click", async () => {
    nav.querySelector<HTMLDetailsElement>("#account-menu")!.open = false;
    signOut();
    requestCurtainDown();
    await softNavigate(ROUTE.login);
  });
}

document.addEventListener("click", (e) => {
  const menu = document.querySelector<HTMLDetailsElement>("#account-menu");
  if (menu?.open && !menu.contains(e.target as Node)) menu.open = false;
});
document.addEventListener("keydown", (e) => {
  const menu = document.querySelector<HTMLDetailsElement>("#account-menu");
  if (e.key === "Escape" && menu?.open) {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
});

document.querySelector(".skip-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  (app.querySelector<HTMLElement>("h1") ?? app).focus();
});

window.addEventListener("beforeunload", (e) => {
  if (!hasUnsavedWork()) return;
  e.preventDefault();
  e.returnValue = "";
});

const PUBLIC_ON_LOAD = [`#${ROUTE.help}`, `#${ROUTE.policies}`, `#${ROUTE.contact}`];
if (location.hash && !PUBLIC_ON_LOAD.includes(location.hash)) history.replaceState(null, "", `#${ROUTE.login}`);

applyTheme("light");

startRouter(routes, app, () => {
  document.body.classList.toggle("is-auth", currentPath() === ROUTE.login);
  renderNav();
  window.scrollTo(0, 0);
});
