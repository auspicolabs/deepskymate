import { describe, expect, it } from "vitest";
import {
  SKY_PLATE_FOV_MAX_DEG,
  framingFitPlateFovDeg,
  framingPlateFovDeg,
  framingViewScale,
} from "../src/framing-view";

describe("framingFitPlateFovDeg", () => {
  it("keeps the plate wider than a wide-angle sensor", () => {
    const fov = framingFitPlateFovDeg(28, 19);
    expect(fov).toBeGreaterThan(28);
    expect(fov).toBeLessThanOrEqual(SKY_PLATE_FOV_MAX_DEG);
  });

  it("never caps below the longer sensor axis", () => {
    const fov = framingFitPlateFovDeg(45, 30);
    expect(fov).toBeGreaterThanOrEqual(45);
  });
});

describe("framingPlateFovDeg zoom", () => {
  it("widens the plate when zooming out and scales view when zooming in", () => {
    const fit = framingPlateFovDeg(2, 1.5, 1);
    expect(framingPlateFovDeg(2, 1.5, 0.5)).toBeCloseTo(fit / 0.5, 6);
    expect(framingPlateFovDeg(2, 1.5, 2)).toBeCloseTo(fit, 6);
    expect(framingViewScale(2)).toBe(2);
    expect(framingViewScale(0.5)).toBe(1);
  });
});
