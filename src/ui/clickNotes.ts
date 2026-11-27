const GLYPHS = ["♪", "♫", "♩", "♬"];
const COLORS = ["#6e6c68", "#6e6c68", "#c9a227"];
const DURATION_MS = 650;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function burst(x: number, y: number): void {
  const count = Math.random() < 0.5 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const note = document.createElement("span");
    note.className = "click-note";
    note.setAttribute("aria-hidden", "true");
    note.textContent = pick(GLYPHS);
    note.style.left = `${x}px`;
    note.style.top = `${y}px`;
    note.style.color = pick(COLORS);
    note.style.fontSize = `${Math.round(rand(11, 15))}px`;
    document.body.append(note);

    const dx = rand(-18, 18);
    const dy = rand(22, 38);
    const tilt = rand(-25, 25);
    note
      .animate(
        [
          { transform: "translate(-50%, -50%) scale(0.6) rotate(0deg)", opacity: 0 },
          { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 0.85, offset: 0.2 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% - ${dy}px)) scale(0.9) rotate(${tilt}deg)`, opacity: 0 },
        ],
        { duration: DURATION_MS + rand(-80, 80), delay: i * 40, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "both" },
      )
      .finished.finally(() => note.remove());
  }
}

export function startClickNotes(anchor: HTMLElement): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const onPointerDown = (e: PointerEvent) => {
    if (!anchor.isConnected) {
      document.removeEventListener("pointerdown", onPointerDown);
      return;
    }
    if (e.button !== 0 && e.pointerType === "mouse") return;
    burst(e.clientX, e.clientY);
  };
  document.addEventListener("pointerdown", onPointerDown);
}
