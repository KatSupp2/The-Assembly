export function logo(size: "md" | "lg" = "md"): string {
  return `
    <span class="logo logo--${size}">
      <svg class="logo__mark" viewBox="0 0 32 32" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
          <path d="M10 11a6 6 0 0 0 12 0" />
          <path d="M5 11a11 11 0 0 0 22 0" />
        </g>
        <circle cx="16" cy="11" r="2.6" fill="currentColor" />
      </svg>
      <span class="logo__name"><span class="logo__the">The</span> Assembly</span>
    </span>`;
}
