import { CONCERT } from "../../shared/concert.js";

export function startCountdown(el: HTMLElement, onDone?: () => void): void {
  const target = new Date(CONCERT.dateTime).getTime();
  const unit = (n: number, label: string) =>
    `<div class="countdown__unit"><span class="countdown__num">${n}</span><span class="countdown__label">${label}</span></div>`;

  const tick = () => {
    if (!el.isConnected) return window.clearInterval(timer);
    const ms = target - Date.now();
    if (ms <= 0) {
      window.clearInterval(timer);
      onDone?.();
      return;
    }
    const minutes = Math.floor(ms / 60000);
    el.innerHTML = `
      ${unit(Math.floor(minutes / 1440), "days")}
      ${unit(Math.floor((minutes % 1440) / 60), "hours")}
      ${unit(minutes % 60, "minutes")}
      <span class="sr-only">until the show</span>`;
  };
  const timer = window.setInterval(tick, 30_000);
  tick();
}
