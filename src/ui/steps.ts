const STEPS = ["Choose seats", "Payment", "Confirmed"];

export function steps(current: 1 | 2 | 3): string {
  const items = STEPS.map((label, i) => {
    const n = i + 1;
    const state = n < current ? "is-done" : n === current ? "is-current" : "";
    return `<li class="${state}" data-n="${n}"${n === current ? ' aria-current="step"' : ""}>${label}</li>`;
  }).join("");
  return `<ol class="steps">${items}</ol>`;
}
