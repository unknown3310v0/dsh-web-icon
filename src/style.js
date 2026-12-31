import { SURFACE_SELECTORS } from './engine.js';

/**
 * Styles for the plugin-owned favicon glyph. DSH's native <svg> remains in
 * place for layout measurement and the forced-colors fallback, but is hidden
 * while the favicon paints on our own span. A host theme that hides or
 * restyles the native link icon therefore cannot hide the favicon. The
 * native icon's margins, vertical alignment and flex behavior are copied at
 * decoration time.
 */
const SURFACE = `:is(
  ${SURFACE_SELECTORS.join(',\n  ')}
)`;
const NATIVE_ICON_SELECTOR = `${SURFACE} a[data-dsh-web-icon="ok"] > svg:first-child`;
const GLYPH_SELECTOR = `${SURFACE} a[data-dsh-web-icon="ok"] > [data-dsh-web-icon-glyph]`;

export const LINK_ICON_CSS = `
${NATIVE_ICON_SELECTOR} {
  display: none !important;
}

${GLYPH_SELECTOR} {
  display: inline-block !important;
  visibility: visible !important;
  opacity: 1 !important;
  width: 1.1em !important;
  height: 1.1em !important;
  background-color: color-mix(
    in srgb,
    var(--dsw-alias-label-primary, #6b7280) 12%,
    transparent
  ) !important;
  background-image: var(--dsh-web-icon-favicon) !important;
  background-position: center !important;
  background-repeat: no-repeat !important;
  background-size: contain !important;
  border-radius: 2px !important;
}

@media (forced-colors: active) {
  ${GLYPH_SELECTOR} {
    display: none !important;
    background-image: none !important;
  }

  ${NATIVE_ICON_SELECTOR} {
    display: inline-block !important;
  }
}
`;
