"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FRAMING_ZOOM_STEP,
  centerAfterSensorDrag,
  clampFramingZoom,
  equatorialToPixel,
  framingPlateFovDeg,
  framingViewScale,
  objectTitle,
} from "@dss/core";
import { usePlannerState } from "./planner-context";
import { Section } from "./section";

const PLATE = 520;

export function FramingPreview() {
  const { selected, pointing, setPointing, optics } = usePlannerState();
  const stageRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [plate, setPlate] = useState<{ key: string; url: string; source: string | null } | null>(null);
  const [failureFor, setFailureFor] = useState<string | null>(null);
  const drag = useRef<
    | { mode: "pan"; id: number; x: number; y: number; baseX: number; baseY: number }
    | { mode: "rotate"; id: number; startAngle: number; startRotation: number }
    | null
  >(null);

  const fieldKey = optics
    ? `${optics.field.widthDeg.toFixed(4)}x${optics.field.heightDeg.toFixed(4)}`
    : null;

  useEffect(() => {
    setZoom(1);
  }, [fieldKey]);

  const zoomFactor = clampFramingZoom(zoom);
  const plateFov = optics
    ? framingPlateFovDeg(optics.field.widthDeg, optics.field.heightDeg, Math.min(1, zoomFactor))
    : null;
  const viewScale = framingViewScale(zoomFactor);

  const plateRa = pointing?.raDeg;
  const plateDec = pointing?.decDeg;
  const requestKey =
    plateRa == null || plateDec == null || plateFov == null
      ? null
      : new URLSearchParams({
          ra: plateRa.toFixed(5),
          dec: plateDec.toFixed(5),
          fov: plateFov.toFixed(4),
          size: String(PLATE),
        }).toString();

  useEffect(() => {
    if (requestKey == null) return;
    const controller = new AbortController();
    void fetch(`/api/sky?${requestKey}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("plate");
        const source = response.headers.get("x-sky-source");
        setFailureFor((current) => (current === requestKey ? null : current));
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setPlate((previous) => {
          if (previous) URL.revokeObjectURL(previous.url);
          return { key: requestKey, url, source };
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFailureFor(requestKey);
      });
    return () => controller.abort();
  }, [requestKey]);

  const imageUrl = plate && requestKey != null && plate.key === requestKey ? plate.url : null;
  const failed = requestKey != null && failureFor === requestKey;

  const virtual = useMemo(() => {
    if (!pointing || plateFov == null) return null;
    return {
      raDeg: pointing.raDeg,
      decDeg: pointing.decDeg,
      fovDeg: plateFov,
      widthPx: 1000,
      heightPx: 1000,
    };
  }, [pointing, plateFov]);

  if (!selected || !pointing || !optics || !virtual || plateFov == null) {
    return (
      <Section index="09" title="Frame" hideHeading>
        <p className="note">Choose a target and a rig to preview the sensor on the sky.</p>
      </Section>
    );
  }

  const objectPoint = equatorialToPixel(virtual, selected.raDeg, selected.decDeg);
  const major = selected.majorArcmin == null ? 0 : ((selected.majorArcmin / 60) / plateFov) * 100;
  const minor =
    selected.minorArcmin == null ? major : ((selected.minorArcmin / 60) / plateFov) * 100;
  const widthPct = (optics.field.widthDeg / plateFov) * 100;
  const heightPct = (optics.field.heightDeg / plateFov) * 100;

  function commitPan(dx: number, dy: number) {
    const stage = stageRef.current;
    if (!stage || !pointing || plateFov == null) return;
    const bounds = stage.getBoundingClientRect();
    const scale = Math.max(0.01, viewScale);
    const next = centerAfterSensorDrag(
      {
        raDeg: pointing.raDeg,
        decDeg: pointing.decDeg,
        fovDeg: plateFov,
        widthPx: bounds.width,
        heightPx: bounds.height,
      },
      dx / scale,
      dy / scale,
    );
    const decDeg = Math.min(85, Math.max(-85, next.decDeg));
    setPointing({ ...pointing, raDeg: next.raDeg, decDeg });
    setOffset({ x: 0, y: 0 });
  }

  return (
    <Section index="09" title="Frame" hideHeading>
      <div
        ref={stageRef}
        className="stage"
        tabIndex={0}
        aria-label="Framing preview. Drag the sensor to pan. Drag the handle to rotate. Use zoom to see around the frame."
        onKeyDown={(event) => {
          const step = 28;
          if (event.key === "ArrowLeft") commitPan(-step, 0);
          else if (event.key === "ArrowRight") commitPan(step, 0);
          else if (event.key === "ArrowUp") commitPan(0, -step);
          else if (event.key === "ArrowDown") commitPan(0, step);
          else if (event.key === "[") setPointing({ ...pointing, rotationDeg: pointing.rotationDeg - 5 });
          else if (event.key === "]") setPointing({ ...pointing, rotationDeg: pointing.rotationDeg + 5 });
          else if (event.key === "-" || event.key === "_") setZoom((prev) => clampFramingZoom(prev - FRAMING_ZOOM_STEP));
          else if (event.key === "=" || event.key === "+") setZoom((prev) => clampFramingZoom(prev + FRAMING_ZOOM_STEP));
          else return;
          event.preventDefault();
        }}
      >
        <div className="framing-zoom-scale" style={{ transform: `scale(${viewScale})` }}>
          {imageUrl && !failed ? (
            <img className="plate" src={imageUrl} alt={`DSS2 colour field around ${objectTitle(selected)}`} />
          ) : null}
          <span className="compass n">N</span>
          <span className="compass e">E</span>
          {major > 0 ? (
            <span
              className="ellipse"
              style={{
                left: `${objectPoint.x / 10}%`,
                top: `${objectPoint.y / 10}%`,
                width: `${minor}%`,
                height: `${major}%`,
                ["--pa" as string]: `${-(selected.positionAngleDeg ?? 0)}deg`,
              }}
            />
          ) : null}
          <div
            className="sensor"
            style={{
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              ["--dx" as string]: `${offset.x / viewScale}px`,
              ["--dy" as string]: `${offset.y / viewScale}px`,
              ["--rot" as string]: `${pointing.rotationDeg}deg`,
            }}
            onPointerDown={(event) => {
              if ((event.target as HTMLElement).dataset.handle === "rotate") return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {
                mode: "pan",
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                baseX: offset.x,
                baseY: offset.y,
              };
            }}
            onPointerMove={(event) => {
              const current = drag.current;
              if (!current || current.id !== event.pointerId) return;
              if (current.mode === "pan") {
                setOffset({
                  x: current.baseX + event.clientX - current.x,
                  y: current.baseY + event.clientY - current.y,
                });
              } else if (stageRef.current) {
                const bounds = stageRef.current.getBoundingClientRect();
                const angle = Math.atan2(
                  event.clientY - (bounds.top + bounds.height / 2),
                  event.clientX - (bounds.left + bounds.width / 2),
                );
                const degrees = (angle * 180) / Math.PI;
                setPointing({ ...pointing, rotationDeg: current.startRotation + degrees - current.startAngle });
              }
            }}
            onPointerUp={(event) => {
              const current = drag.current;
              drag.current = null;
              if (current?.mode === "pan" && current.id === event.pointerId) {
                commitPan(current.baseX + event.clientX - current.x, current.baseY + event.clientY - current.y);
              }
            }}
          >
            <button
              type="button"
              className="handle"
              data-handle="rotate"
              aria-label="Rotate the sensor"
              onPointerDown={(event) => {
                event.stopPropagation();
                const stage = stageRef.current;
                if (!stage) return;
                const bounds = stage.getBoundingClientRect();
                const angle = Math.atan2(
                  event.clientY - (bounds.top + bounds.height / 2),
                  event.clientX - (bounds.left + bounds.width / 2),
                );
                drag.current = {
                  mode: "rotate",
                  id: event.pointerId,
                  startAngle: (angle * 180) / Math.PI,
                  startRotation: pointing.rotationDeg,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const current = drag.current;
                const stage = stageRef.current;
                if (!current || current.mode !== "rotate" || current.id !== event.pointerId || !stage) return;
                const bounds = stage.getBoundingClientRect();
                const angle = Math.atan2(
                  event.clientY - (bounds.top + bounds.height / 2),
                  event.clientX - (bounds.left + bounds.width / 2),
                );
                setPointing({
                  ...pointing,
                  rotationDeg: current.startRotation + (angle * 180) / Math.PI - current.startAngle,
                });
              }}
              onPointerUp={(event) => {
                if (drag.current?.id === event.pointerId) drag.current = null;
              }}
            />
          </div>
        </div>
      </div>
      <div className="framing-tools">
        <div className="tools framing-zoom" role="group" aria-label="Framing zoom">
          <button
            type="button"
            className="ghost"
            aria-label="Zoom out"
            onClick={() => setZoom((prev) => clampFramingZoom(prev - FRAMING_ZOOM_STEP))}
          >
            −
          </button>
          <span className="framing-zoom-value">{Math.round(zoomFactor * 100)}%</span>
          <button
            type="button"
            className="ghost"
            aria-label="Zoom in"
            onClick={() => setZoom((prev) => clampFramingZoom(prev + FRAMING_ZOOM_STEP))}
          >
            +
          </button>
          <button type="button" className="ghost" aria-label="Reset zoom" onClick={() => setZoom(1)}>
            Fit
          </button>
        </div>
        <div className="tools rotate-steps" role="group" aria-label="Frame rotation">
          {([-45, -5, 0, 5, 45] as const).map((step) => (
            <button
              key={step}
              type="button"
              className="ghost"
              aria-label={step === 0 ? "Reset frame rotation" : `Rotate ${step > 0 ? "+" : ""}${step} degrees`}
              onClick={() => {
                if (step === 0) {
                  setPointing({ ...pointing, rotationDeg: 0 });
                  return;
                }
                setPointing({ ...pointing, rotationDeg: pointing.rotationDeg + step });
              }}
            >
              {step > 0 ? `+${step}` : String(step)}
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}
