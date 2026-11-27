import { syncMapColors } from "./seatMap.js";
import { syncPovColors } from "./seatPov.js";

export type Theme = "light" | "dark";

const DROP_MS = 680;
const REVEAL_MS = 1000;

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

const SUN = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>`;
const MOON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z" fill="currentColor"/></svg>`;

const label = (t: Theme) => (t === "dark" ? "Switch to light mode" : "Switch to dark mode");

export function themeToggleButton(extraClass = ""): string {
  const t = currentTheme();
  return `<button type="button" class="theme-toggle ${extraClass}" data-theme-toggle aria-label="${label(t)}" title="${label(t)}">${t === "dark" ? SUN : MOON}</button>`;
}

function updateToggles(): void {
  const t = currentTheme();
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
    b.innerHTML = t === "dark" ? SUN : MOON;
    b.setAttribute("aria-label", label(t));
    b.title = label(t);
  }
}

export function applyTheme(t: Theme): void {
  if (t === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  syncMapColors();
  syncPovColors();
  updateToggles();
  window.dispatchEvent(new CustomEvent("themechange", { detail: t }));
}

type DocumentWithVT = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

let switching = false;

const NOTES = ["♪", "♫", "♩", "♬"];
let lastNote = "";
function nextNote(): string {
  const choices = NOTES.filter((n) => n !== lastNote);
  lastNote = choices[Math.floor(Math.random() * choices.length)];
  return lastNote;
}

function dropNote(): Promise<HTMLElement> {
  const note = document.createElement("div");
  note.className = "theme-drop";
  note.setAttribute("aria-hidden", "true");
  note.textContent = nextNote();
  document.body.append(note);
  const fall = window.innerHeight / 2 + 90;
  const anim = note.animate(
    [
      { transform: "translate(-50%, -50%) translateY(0) scale(0.9, 0.95)", opacity: 0, offset: 0 },
      { opacity: 0.55, offset: 0.15 },
      { transform: `translate(-50%, -50%) translateY(${fall * 0.85}px) scale(0.9, 1.12)`, opacity: 0.55, offset: 0.8 },
      { transform: `translate(-50%, -50%) translateY(${fall}px) scale(1.06, 0.92)`, opacity: 0, offset: 1 },
    ],
    { duration: DROP_MS, easing: "cubic-bezier(0.55, 0, 0.85, 0.35)", fill: "forwards" },
  );
  return anim.finished.then(() => note);
}

export async function toggleTheme(): Promise<void> {
  if (switching) return;
  const next: Theme = currentTheme() === "dark" ? "light" : "dark";
  const doc = document as DocumentWithVT;
  const html = document.documentElement;
  if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches || html.dataset.vt) {
    applyTheme(next);
    return;
  }
  switching = true;
  try {
    const note = await dropNote();
    html.dataset.vt = "theme";
    const vt = doc.startViewTransition(() => {
      note.remove();
      applyTheme(next);
    });
    await Promise.race([vt.finished, new Promise((r) => window.setTimeout(r, REVEAL_MS + 400))]);
  } finally {
    if (html.dataset.vt === "theme") delete html.dataset.vt;
    document.querySelectorAll(".theme-drop").forEach((n) => n.remove());
    switching = false;
  }
}

document.addEventListener("click", (e) => {
  if ((e.target as Element).closest?.("[data-theme-toggle]")) void toggleTheme();
});
