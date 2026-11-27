import { navigate, navigateAndWait } from "../router.js";

type DocumentWithVT = Document & {
  startViewTransition?: (update: () => Promise<void> | void) => { finished: Promise<void> };
};

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function softNavigate(path: string): Promise<void> {
  const doc = document as DocumentWithVT;
  if (!doc.startViewTransition || prefersReducedMotion()) {
    navigate(path);
    return;
  }
  const html = document.documentElement;
  html.dataset.vt = "soft";
  try {
    await doc.startViewTransition(() => navigateAndWait(path)).finished;
  } finally {
    delete html.dataset.vt;
  }
}

let curtainDownNext = false;

export function requestCurtainDown(): void {
  curtainDownNext = true;
}

export function consumeCurtainDown(): boolean {
  const v = curtainDownNext;
  curtainDownNext = false;
  return v;
}
