// palette.ts: the 6 curve colours of Graph Lab, one set per theme.
// tests/lab/store.test.ts checks that each has at least 3:1 contrast (WCAG AA
// for graphics) against the canvas background of its theme.

export const PALETTE: { light: string[]; dark: string[] } = {
  light: ['#2563eb', '#c2410c', '#15803d', '#9333ea', '#be185d', '#0f766e'],
  dark: ['#60a5fa', '#fb923c', '#4ade80', '#c084fc', '#f472b6', '#2dd4bf'],
}

// The canvas backgrounds (the same values as --canvas-bg in style.css).
export const CANVAS_BG = { light: '#ffffff', dark: '#17233a' }
