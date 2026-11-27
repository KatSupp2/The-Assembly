import { getCurrentUser } from "./state/store.js";

export interface View {
  title: string;
  render(root: HTMLElement): void | Promise<void>;
  public?: boolean;
  guestOnly?: boolean;
}

export type Routes = Record<string, View>;

export const ROUTE = {
  login: "/login",
  home: "/",
  help: "/help",
  policies: "/policies",
  contact: "/contact",
  booking: "/booking",
  checkout: "/checkout",
  tickets: "/tickets",
  account: "/account",
} as const;

export function navigate(path: string): void {
  if (location.hash === `#${path}`) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = path;
}

const renderWaiters: (() => void)[] = [];

export function navigateAndWait(path: string): Promise<void> {
  return new Promise((resolve) => {
    const timeout = window.setTimeout(resolve, 2000);
    renderWaiters.push(() => {
      window.clearTimeout(timeout);
      resolve();
    });
    navigate(path);
  });
}

export function currentPath(): string {
  return location.hash.replace(/^#/, "") || ROUTE.home;
}

const notFoundView: View = {
  title: "Page not found",
  public: true,
  render(root) {
    const home = getCurrentUser() ? ROUTE.home : ROUTE.login;
    root.innerHTML = `
      <div class="empty">
        <span class="eyebrow">Error 404</span>
        <h1 class="page-title" tabindex="-1">Page not found</h1>
        <p class="muted">The page you're looking for doesn't exist or has moved.</p>
        <a class="btn btn--gold" href="#${home}">${getCurrentUser() ? "Back to the concert" : "Go to sign in"}</a>
      </div>`;
  },
};

export function startRouter(routes: Routes, root: HTMLElement, onRender: () => void): void {
  let firstRender = true;
  let lastPath = "";

  const render = async () => {
    const path = currentPath();
    const view = routes[path] ?? notFoundView;
    const user = getCurrentUser();

    if (!view.public && !view.guestOnly && !user) return navigate(ROUTE.login);
    if (view.guestOnly && user) return navigate(ROUTE.home);

    const swap = async () => {
      document.title = "The Assembly";
      root.replaceChildren();
      await view.render(root);
      onRender();
      renderWaiters.splice(0).forEach((done) => done());

      if (!firstRender) root.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
      firstRender = false;
    };

    const html = document.documentElement;
    const doc = document as Document & {
      startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> };
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const samePage = path === lastPath;
    lastPath = path;
    if (firstRender || samePage || !doc.startViewTransition || reduced || html.dataset.vt) return swap();

    html.dataset.vt = "page";
    const vt = doc.startViewTransition(swap);
    vt.finished.finally(() => {
      if (html.dataset.vt === "page") delete html.dataset.vt;
    });
  };

  window.addEventListener("hashchange", render);
  void render();
}
