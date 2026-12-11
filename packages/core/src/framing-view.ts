/**
 * Shared sky-plate FOV + preview zoom for framing windows (Tonight frame, mosaic, collage).
 * Zoom > 1 = CSS zoom-in on a fit plate; zoom < 1 = fetch a wider plate.
 */

/** Hard cap for DSS /api/sky plate requests (degrees on the sky). */
export const SKY_PLATE_FOV_MAX_DEG = 120;

export const FRAMING_ZOOM_MIN = 0.5;
export const FRAMING_ZOOM_MAX = 4;
export const FRAMING_ZOOM_STEP = 0.25;

export function clampFramingZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const stepped = Math.round(value / FRAMING_ZOOM_STEP) * FRAMING_ZOOM_STEP;
  return Math.min(FRAMING_ZOOM_MAX, Math.max(FRAMING_ZOOM_MIN, Number(stepped.toFixed(2))));
}

/**
 * Fit plate FOV that always leaves margin around the sensor so wide-angle
 * frames stay fully on-screen (never smaller than the longer sensor axis).
 */
export function framingFitPlateFovDeg(
  widthDeg: number,
  heightDeg: number,
  margin = 1.45,
): number {
  const w = Math.max(0.05, widthDeg);
  const h = Math.max(0.05, heightDeg);
  const longest = Math.max(w, h);
  const diag = Math.hypot(w, h);
  const needed = Math.max(longest * margin, diag * 1.15);
  return Math.min(SKY_PLATE_FOV_MAX_DEG, Math.max(0.08, needed));
}

/**
 * Plate FOV for a user zoom factor.
 * Zoom-out (<1) widens the fetched plate; zoom-in (>1) keeps fit FOV (scale in UI).
 */
export function framingPlateFovDeg(widthDeg: number, heightDeg: number, zoom = 1): number {
  const fit = framingFitPlateFovDeg(widthDeg, heightDeg);
  const plateZoom = Math.min(1, clampFramingZoom(zoom));
  return Math.min(SKY_PLATE_FOV_MAX_DEG, Math.max(0.08, fit / plateZoom));
}

export function framingViewScale(zoom = 1): number {
  return Math.max(1, clampFramingZoom(zoom));
}
