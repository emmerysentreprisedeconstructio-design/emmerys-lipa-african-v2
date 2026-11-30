import type { CSSProperties } from 'react';

// Motif losanges inspiré des tissus africains (bogolan), jaune très discret sur noir.
const PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='none' stroke='%23FFC800' stroke-opacity='.16' stroke-width='2'%3E%3Cpath d='M0 24 L12 12 L24 24 L36 12 L48 24'/%3E%3Cpath d='M0 44 L12 32 L24 44 L36 32 L48 44'/%3E%3Cpath d='M0 4 L12 -8 L24 4 L36 -8 L48 4'/%3E%3C/g%3E%3C/svg%3E\")";

export const patternStyle: CSSProperties = {
  backgroundImage: PATTERN,
  backgroundSize: '48px 48px',
};
