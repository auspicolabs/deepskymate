"use client";

import { useMemo } from "react";
import {
  IMAGEABLE_MIN_ALTITUDE_DEG,
  formatClock,
  moonAboveHorizonChunks,
  type NightTrack,
  type TimeInterval,
  type TrackSample,
} from "@dss/core";

const WIDTH = 640;
const HEIGHT = 240;
const PAD = { left: 36, right: 8, top: 18, bottom: 24 };
const Y_MIN = -20;
const Y_MAX = 90;

export type MultiAltitudeSeries = {
  id: string;
  label: string;
  color: string;
  track: NightTrack;
  highlightIntervals?: TimeInterval[];
  highlightColor?: string;
};

export function MultiAltitudeChart({
  series,
  timezone,
}: {
  series: MultiAltitudeSeries[];
  timezone: string;
}) {
  const baseSamples = useMemo(() => {
    const track = series[0]?.track;
    return darkSamples(track?.samples ?? [], {
      start: track?.solarNightStart ?? null,
      end: track?.solarNightEnd ?? null,
    });
  }, [series]);

  if (series.length === 0 || baseSamples.length === 0) {
    return <div className="multi-alt-empty" aria-hidden="true" />;
  }

  const start = baseSamples[0]!.time.getTime();
  const end = baseSamples[baseSamples.length - 1]!.time.getTime();
  const moonChunks = moonAboveHorizonChunks(
    baseSamples,
    (timeMs) => xAt(timeMs, start, end),
    yAt,
  );
  const labels = pickLabels(baseSamples);
  const up = baseSamples.filter((sample) => sample.moonAltitude >= 0);
  const moonPeak =
    up.length > 0 ? up.reduce((best, sample) => (sample.moonAltitude > best.moonAltitude ? sample : best), up[0]!) : null;
  const moonTrack = series[0]?.track;
  const moonEvents = [
    { kind: "rise" as const, at: moonTrack?.moonRise ?? null },
    { kind: "set" as const, at: moonTrack?.moonSet ?? null },
  ].filter((event): event is { kind: "rise" | "set"; at: Date } => {
    if (!event.at) return false;
    const t = event.at.getTime();
    return t >= start && t <= end;
  });

  return (
    <svg className="multi-alt-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Shared altitude chart">
      {[0, IMAGEABLE_MIN_ALTITUDE_DEG, 60, 90].map((altitude) => (
        <line
          key={altitude}
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={yAt(altitude)}
          y2={yAt(altitude)}
          stroke={altitude === 0 ? "var(--moon)" : "var(--line-strong)"}
          strokeDasharray={altitude === IMAGEABLE_MIN_ALTITUDE_DEG ? "4 4" : undefined}
        />
      ))}
      {moonEvents.map((event) => {
        const x = xAt(event.at.getTime(), start, end);
        return (
          <g key={`${event.kind}-${event.at.toISOString()}`}>
            <line x1={x} x2={x} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--moon)" strokeWidth={1} strokeDasharray="3 4" opacity={0.7} />
            <text x={x} y={PAD.top + 10} fill="var(--moon)" fontSize="10" textAnchor="middle">
              {event.kind === "rise" ? "Moon↑" : "Moon↓"}
            </text>
          </g>
        );
      })}
      {moonChunks.map((points, index) => (
        <polyline key={`moon-${index}`} points={points} fill="none" stroke="var(--moon)" strokeWidth={1.5} opacity={0.85} />
      ))}
      {moonPeak ? (
        <g transform={`translate(${xAt(moonPeak.time.getTime(), start, end)} ${clampY(yAt(moonPeak.moonAltitude))})`}>
          <circle r={9} fill="var(--bg-raised)" />
          <circle r={6} fill="var(--moon)" />
          <circle cx={2.8} r={4.8} fill="var(--bg-raised)" />
        </g>
      ) : null}
      {series.map((item) => {
        const samples = darkSamples(item.track.samples, {
          start: item.track.solarNightStart,
          end: item.track.solarNightEnd,
        });
        if (samples.length < 2) return null;
        const fullPoints = samples
          .map((sample) => `${xAt(sample.time.getTime(), start, end)},${yAt(sample.targetAltitude)}`)
          .join(" ");
        const highlight = item.highlightIntervals ?? [];
        const highlightChunks = polylineChunksInIntervals(samples, highlight, start, end);
        const labelSample = labelSampleForSeries(samples, highlight);
        const labelX = xAt(labelSample.time.getTime(), start, end);
        const labelY = Math.max(PAD.top + 11, yAt(labelSample.targetAltitude) - 8);
        return (
          <g key={item.id}>
            <polyline points={fullPoints} fill="none" stroke={item.color} strokeWidth={1.8} opacity={0.35} />
            {highlightChunks.map((points, index) => (
              <polyline
                key={`${item.id}-hi-${index}`}
                points={points}
                fill="none"
                stroke={item.highlightColor ?? "#fff2c8"}
                strokeWidth={3}
              />
            ))}
            <text x={labelX} y={labelY} fill={item.color} fontSize="11" fontWeight="600" textAnchor="middle">
              {item.label}
            </text>
          </g>
        );
      })}
      {labels.map((sample) => (
        <text
          key={sample.time.toISOString()}
          x={xAt(sample.time.getTime(), start, end)}
          y={HEIGHT - 6}
          fill="var(--faint)"
          fontSize="11"
          textAnchor="middle"
        >
          {formatClock(sample.time, timezone)}
        </text>
      ))}
    </svg>
  );
}

function labelSampleForSeries(samples: TrackSample[], highlight: TimeInterval[]): TrackSample {
  if (highlight.length > 0) {
    const mid = highlight[0]!.start.getTime() + (highlight[0]!.end.getTime() - highlight[0]!.start.getTime()) / 2;
    let best = samples[0]!;
    let bestDist = Math.abs(best.time.getTime() - mid);
    for (const sample of samples) {
      const dist = Math.abs(sample.time.getTime() - mid);
      if (dist < bestDist) {
        best = sample;
        bestDist = dist;
      }
    }
    return best;
  }
  return samples.reduce((best, sample) => (sample.targetAltitude > best.targetAltitude ? sample : best), samples[0]!);
}

function polylineChunksInIntervals(
  samples: TrackSample[],
  intervals: TimeInterval[],
  start: number,
  end: number,
): string[] {
  if (intervals.length === 0 || samples.length < 2) return [];
  const chunks: string[] = [];
  let current: string[] = [];
  for (const sample of samples) {
    const t = sample.time.getTime();
    if (inAnyInterval(t, intervals)) {
      current.push(`${xAt(t, start, end)},${yAt(sample.targetAltitude)}`);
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

function inAnyInterval(timeMs: number, intervals: TimeInterval[]): boolean {
  return intervals.some((interval) => timeMs >= interval.start.getTime() && timeMs <= interval.end.getTime());
}

function darkSamples(samples: TrackSample[], night?: { start: Date | null; end: Date | null }): TrackSample[] {
  if (night?.start && night.end) {
    const start = night.start.getTime();
    const end = night.end.getTime();
    const dark = samples.filter((sample) => {
      const t = sample.time.getTime();
      return t >= start && t <= end;
    });
    return dark.length >= 2 ? dark : samples;
  }
  const dark = samples.filter((sample) => sample.sunAltitude <= 0);
  return dark.length >= 2 ? dark : samples;
}

function pickLabels(samples: TrackSample[]): TrackSample[] {
  if (samples.length <= 5) return samples;
  const step = Math.max(1, Math.floor(samples.length / 4));
  const labels: TrackSample[] = [];
  for (let index = 0; index < samples.length; index += step) {
    labels.push(samples[index]!);
  }
  const last = samples[samples.length - 1]!;
  if (labels[labels.length - 1] !== last) labels.push(last);
  return labels;
}

function xAt(time: number, start: number, end: number): number {
  const span = Math.max(1, end - start);
  return PAD.left + ((time - start) / span) * (WIDTH - PAD.left - PAD.right);
}

function yAt(altitude: number): number {
  const clamped = Math.min(Y_MAX, Math.max(Y_MIN, altitude));
  return PAD.top + ((Y_MAX - clamped) / (Y_MAX - Y_MIN)) * (HEIGHT - PAD.top - PAD.bottom);
}

function clampY(y: number): number {
  return Math.min(HEIGHT - PAD.bottom - 10, Math.max(PAD.top + 10, y));
}
