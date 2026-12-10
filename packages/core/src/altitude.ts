import * as Astronomy from "astronomy-engine";
import { isImageableSample, type BandAdvice } from "./planning";
import { isMoonUp, isWithinSolarNight, solarNightBounds, type PanchangDay } from "./panchang";
import { type Site } from "./types";
import { nightInstants, parseIsoDate, zonedDateTimeToUtc } from "./time";

export type TrackSample = {
  time: Date;
  targetAltitude: number;
  moonAltitude: number;
  sunAltitude: number;
  moonSeparationDeg: number;
  usable: boolean;
};

export type TimeInterval = {
  start: Date;
  end: Date;
};

export type NightTrack = {
  samples: TrackSample[];
  usableIntervals: TimeInterval[];
  usableHours: number;
  maxTargetAltitude: number;
  maxTargetTime: Date | null;
  moonPhaseAngle: number;
  moonIlluminatedFraction: number;
  moonPhaseName: string;
  /** Panchang sunset→sunrise when provided; otherwise null (charts fall back to sun altitude). */
  solarNightStart: Date | null;
  solarNightEnd: Date | null;
  /** Moon rise/set in the noon→noon session (Panchang when set, else astronomy-engine). */
  moonRise: Date | null;
  moonSet: Date | null;
};

const DEG = 180 / Math.PI;

export function moonPhaseName(angleDeg: number): string {
  const angle = ((angleDeg % 360) + 360) % 360;
  if (angle < 22.5 || angle >= 337.5) return "New";
  if (angle < 67.5) return "Waxing crescent";
  if (angle < 112.5) return "First quarter";
  if (angle < 157.5) return "Waxing gibbous";
  if (angle < 202.5) return "Full";
  if (angle < 247.5) return "Waning gibbous";
  if (angle < 292.5) return "Last quarter";
  return "Waning crescent";
}

function observerFor(site: Site): Astronomy.Observer {
  return new Astronomy.Observer(site.latitude, site.longitude, 0);
}

function unitVector(raDeg: number, decDeg: number, time: Astronomy.AstroTime): Astronomy.Vector {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(dec);
  return new Astronomy.Vector(cosDec * Math.cos(ra), cosDec * Math.sin(ra), Math.sin(dec), time);
}

export type HorizontalCoords = {
  altitudeDeg: number;
  /** Degrees from north toward east, 0–360. */
  azimuthDeg: number;
};

export function horizontalCoords(
  raDeg: number,
  decDeg: number,
  time: Date,
  site: Site,
): HorizontalCoords {
  const observer = observerFor(site);
  const astroTime = Astronomy.MakeTime(time);
  const rotation = Astronomy.Rotation_EQJ_HOR(astroTime, observer);
  return horizontalFromRotation(raDeg, decDeg, astroTime, rotation);
}

/** One EQJ→HOR rotation for many targets (sky map). */
export function horizontalCoordsMany(
  objects: ReadonlyArray<{ id: string; raDeg: number; decDeg: number }>,
  time: Date,
  site: Site,
): Map<string, HorizontalCoords> {
  const observer = observerFor(site);
  const astroTime = Astronomy.MakeTime(time);
  const rotation = Astronomy.Rotation_EQJ_HOR(astroTime, observer);
  const map = new Map<string, HorizontalCoords>();
  for (const object of objects) {
    map.set(object.id, horizontalFromRotation(object.raDeg, object.decDeg, astroTime, rotation));
  }
  return map;
}

function horizontalFromRotation(
  raDeg: number,
  decDeg: number,
  astroTime: Astronomy.AstroTime,
  rotation: Astronomy.RotationMatrix,
): HorizontalCoords {
  const horizontal = Astronomy.RotateVector(rotation, unitVector(raDeg, decDeg, astroTime));
  const horizon = Astronomy.HorizonFromVector(horizontal, "normal");
  return {
    altitudeDeg: horizon.lat,
    azimuthDeg: ((horizon.lon % 360) + 360) % 360,
  };
}

export function apparentAltitude(
  raDeg: number,
  decDeg: number,
  time: Date,
  observer: Astronomy.Observer,
): number {
  const astroTime = Astronomy.MakeTime(time);
  const rotation = Astronomy.Rotation_EQJ_HOR(astroTime, observer);
  const horizontal = Astronomy.RotateVector(rotation, unitVector(raDeg, decDeg, astroTime));
  return Astronomy.HorizonFromVector(horizontal, "normal").lat;
}

function bodyAltitude(body: Astronomy.Body, time: Date, observer: Astronomy.Observer): number {
  const astroTime = Astronomy.MakeTime(time);
  const equatorial = Astronomy.Equator(body, astroTime, observer, true, true);
  return Astronomy.Horizon(astroTime, observer, equatorial.ra, equatorial.dec, "normal").altitude;
}

function localMidnight(dateIso: string, timeZone: string): Date {
  const next = parseIsoDate(dateIso);
  if (!next) return new Date();
  const noon = zonedDateTimeToUtc(next.year, next.month, next.day, 12, 0, timeZone);
  return new Date(noon.getTime() + 12 * 60 * 60 * 1000);
}

export function buildNightTrack(input: {
  raDeg: number;
  decDeg: number;
  site: Site;
  dateIso: string;
  stepMinutes?: number;
  /** Target band — broadband windows exclude bright-Moon time. */
  band?: BandAdvice;
  /** Optional Panchang rise/set — drives solar night + moon-up gates when present. */
  panchang?: PanchangDay | null;
}): NightTrack {
  const step = input.stepMinutes ?? 5;
  const band = input.band ?? "broadband";
  const panchang = input.panchang ?? null;
  const nightBounds = panchang ? solarNightBounds(panchang) : null;
  const instants = nightInstants(input.dateIso, input.site.timezone, step);
  const observer = observerFor(input.site);
  const samples: TrackSample[] = [];
  let maxTargetAltitude = -90;
  let maxTargetTime: Date | null = null;

  const midnight = localMidnight(input.dateIso, input.site.timezone);
  const phaseAngle = Astronomy.MoonPhase(midnight);
  const illumination = Astronomy.Illumination(Astronomy.Body.Moon, midnight);
  const illuminatedFraction = illumination.phase_fraction;

  const targetVector = equatorialUnit(input.raDeg, input.decDeg);
  for (const time of instants) {
    const astroTime = Astronomy.MakeTime(time);
    const targetAltitude = apparentAltitude(input.raDeg, input.decDeg, time, observer);
    const moonEq = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, false, true);
    const moonVector = equatorialUnit(moonEq.ra * 15, moonEq.dec);
    const moonAltitude = bodyAltitude(Astronomy.Body.Moon, time, observer);
    const sunAltitude = bodyAltitude(Astronomy.Body.Sun, time, observer);
    const moonSeparationDeg = angularSeparationDeg(targetVector, moonVector);
    const geometric = geometricAltitude(targetVector, Astronomy.Rotation_EQJ_HOR(astroTime, observer).rot);
    const withinSolarNight = panchang ? isWithinSolarNight(time, panchang) : null;
    const moonUp = panchang ? isMoonUp(time, panchang) : null;
    const usable = isImageableSample({
      band,
      targetAltitudeDeg: geometric,
      sunAltitudeDeg: sunAltitude,
      moonAltitudeDeg: moonAltitude,
      illuminatedFraction,
      moonSeparationDeg,
      withinSolarNight,
      moonUp,
    });
    samples.push({ time, targetAltitude, moonAltitude, sunAltitude, moonSeparationDeg, usable });
    if (targetAltitude > maxTargetAltitude) {
      maxTargetAltitude = targetAltitude;
      maxTargetTime = time;
    }
  }

  const usableIntervals = mergeUsable(samples, step);
  const usableHours = hoursInIntervals(usableIntervals);
  const moonEvents = resolveMoonEvents({
    site: input.site,
    dateIso: input.dateIso,
    panchang,
    windowStart: instants[0] ?? midnight,
    windowEnd: instants[instants.length - 1] ?? midnight,
  });

  return {
    samples,
    usableIntervals,
    usableHours,
    maxTargetAltitude,
    maxTargetTime,
    moonPhaseAngle: phaseAngle,
    moonIlluminatedFraction: illuminatedFraction,
    moonPhaseName: moonPhaseName(phaseAngle),
    solarNightStart: nightBounds?.start ?? null,
    solarNightEnd: nightBounds?.end ?? null,
    moonRise: moonEvents.rise,
    moonSet: moonEvents.set,
  };
}

function parsePanchangInstant(value: string | undefined): Date | null {
  if (!value?.trim()) return null;
  const parsed = new Date(value.trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function resolveMoonEvents(input: {
  site: Site;
  dateIso: string;
  panchang: PanchangDay | null;
  windowStart: Date;
  windowEnd: Date;
}): { rise: Date | null; set: Date | null } {
  if (input.panchang) {
    const rise = parsePanchangInstant(input.panchang.moonrise);
    const set = parsePanchangInstant(input.panchang.moonset);
    if (rise || set) return { rise, set };
  }
  const observer = observerFor(input.site);
  const spanDays = Math.max(1.1, (input.windowEnd.getTime() - input.windowStart.getTime()) / 86_400_000 + 0.1);
  const rise = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, input.windowStart, spanDays);
  const set = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, input.windowStart, spanDays);
  return {
    rise: rise ? rise.date : null,
    set: set ? set.date : null,
  };
}

/** Split samples into polylines for times when the Moon is at/above the horizon. */
export function moonAboveHorizonChunks(
  samples: { time: Date; moonAltitude: number }[],
  xAt: (timeMs: number) => number,
  yAt: (altitude: number) => number,
): string[] {
  const chunks: string[] = [];
  let current: string[] = [];
  for (const sample of samples) {
    if (sample.moonAltitude >= 0) {
      current.push(`${xAt(sample.time.getTime())},${yAt(sample.moonAltitude)}`);
    } else if (current.length >= 2) {
      chunks.push(current.join(" "));
      current = [];
    } else {
      current = [];
    }
  }
  if (current.length >= 2) chunks.push(current.join(" "));
  return chunks;
}

export function imageableWindowHours(samples: { time: Date; usable: boolean }[], stepMinutes: number): number {
  return hoursInIntervals(mergeUsable(samples, stepMinutes));
}

function hoursInIntervals(intervals: TimeInterval[]): number {
  return intervals.reduce((sum, interval) => sum + (interval.end.getTime() - interval.start.getTime()) / 3_600_000, 0);
}

function mergeUsable(samples: { time: Date; usable: boolean }[], stepMinutes: number): TimeInterval[] {
  const intervals: TimeInterval[] = [];
  let start: Date | null = null;
  let last: Date | null = null;
  const stepMs = stepMinutes * 60_000;
  for (const sample of samples) {
    if (sample.usable) {
      if (!start) start = sample.time;
      last = sample.time;
    } else if (start && last) {
      intervals.push({ start, end: new Date(last.getTime() + stepMs) });
      start = null;
      last = null;
    }
  }
  if (start && last) intervals.push({ start, end: new Date(last.getTime() + stepMs) });
  return intervals;
}

export type HorizonRotation = {
  time: Date;
  sunAltitude: number;
  moonAltitude: number;
  moonIlluminatedFraction: number;
  moonVector: { x: number; y: number; z: number };
  matrix: number[][];
  withinSolarNight: boolean | null;
  moonUp: boolean | null;
};

/** Shared sun altitudes and EQJ→horizon matrices for scoring many targets. */
export function nightHorizonGrid(
  site: Site,
  dateIso: string,
  stepMinutes: number,
  panchang?: PanchangDay | null,
): HorizonRotation[] {
  const observer = observerFor(site);
  const instants = nightInstants(dateIso, site.timezone, stepMinutes);
  const mid = instants[Math.floor(instants.length / 2)] ?? new Date();
  const moonIlluminatedFraction = Astronomy.Illumination(Astronomy.Body.Moon, Astronomy.MakeTime(mid)).phase_fraction;
  return instants.map((time) => {
    const astroTime = Astronomy.MakeTime(time);
    const sun = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
    const sunAltitude = Astronomy.Horizon(astroTime, observer, sun.ra, sun.dec, "normal").altitude;
    const matrix = Astronomy.Rotation_EQJ_HOR(astroTime, observer).rot.map((row) => [...row]);
    const moonEq = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, false, true);
    const moonVector = equatorialUnit(moonEq.ra * 15, moonEq.dec);
    return {
      time,
      sunAltitude,
      moonAltitude: geometricAltitude(moonVector, matrix),
      moonIlluminatedFraction,
      withinSolarNight: panchang ? isWithinSolarNight(time, panchang) : null,
      moonUp: panchang ? isMoonUp(time, panchang) : null,
      moonVector,
      matrix,
    };
  });
}

export function angularSeparationDeg(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  return Math.acos(Math.min(1, Math.max(-1, dot))) * DEG;
}

export function geometricAltitude(vector: { x: number; y: number; z: number }, matrix: number[][]): number {
  // astronomy-engine stores rot such that the zenith axis is column 2, matching RotateVector.
  const z =
    (matrix[0]?.[2] ?? 0) * vector.x +
    (matrix[1]?.[2] ?? 0) * vector.y +
    (matrix[2]?.[2] ?? 0) * vector.z;
  return Math.asin(Math.min(1, Math.max(-1, z))) * DEG;
}

export function equatorialUnit(raDeg: number, decDeg: number): { x: number; y: number; z: number } {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(dec);
  return { x: cosDec * Math.cos(ra), y: cosDec * Math.sin(ra), z: Math.sin(dec) };
}
