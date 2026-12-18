"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";

import {
  HANDLES,
  type CropView,
  type Handle,
  type Point,
  cropOf,
  movePicture,
  resizeFrame,
  zoomIn,
  zoomOf,
  zoomPercent,
  zoomOut,
  zoomTo,
} from "../core/crop-view";
import { exportSize } from "../core/export-size";
import type { CropFrame, Size } from "../core/frame";
import {
  cropFrameLabel,
  cropReadout,
  zoomInLabel,
  zoomOutLabel,
  zoomReadout,
  zoomReadoutLabel,
} from "../core/hints";
import { arrowDelta } from "../core/keyboard";
import { orientationTransform } from "../core/orientation";
import { mimeType, type ImageFormat } from "../core/sniff";

const HANDLE_LABELS: Record<Handle, string> = {
  nw: "左上角手柄",
  n: "上边手柄",
  ne: "右上角手柄",
  e: "右边手柄",
  se: "右下角手柄",
  s: "下边手柄",
  sw: "左下角手柄",
  w: "左边手柄",
};

const HANDLE_PLACEMENT: Record<Handle, string> = {
  nw: "top-0 left-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  n: "top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  ne: "top-0 right-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  e: "top-1/2 right-0 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  s: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  sw: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  w: "top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

type Gesture =
  | {
      kind: "move";
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startView: CropView;
    }
  | {
      kind: "handle";
      pointerId: number;
      handle: Handle;
      startClientX: number;
      startClientY: number;
      startView: CropView;
    }
  | {
      kind: "pinch";
      pointerIds: [number, number];
      startDistance: number;
      startMid: Point;
      startView: CropView;
    };

type CropStageProps = {
  file: File;
  format: ImageFormat;
  grid: boolean;
  circle: boolean;
  name: string;
  view: CropView;
  onViewChange: (view: CropView) => void;
};

/**
 * The stage draws the picture under a fixed frame and owns the gestures that
 * change the shared crop view: handle drags, picture drags, pinch, wheel and
 * the visible zoom controls.
 */
export function CropStage({
  file,
  format,
  grid,
  circle,
  name,
  view,
  onViewChange,
}: CropStageProps) {
  const url = useObjectUrl(file, mimeType(format));
  const stage = useRef<HTMLDivElement | null>(null);
  const frame = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  const size = exportSize(cropOf(view));
  const transform = orientationTransform(view.orientation, view.picture);
  const pictureStyle: CSSProperties = {
    left: `${((view.offset.x + view.scale * transform.e) / view.picture.width) * 100}%`,
    top: `${((view.offset.y + view.scale * transform.f) / view.picture.height) * 100}%`,
    width: `${view.scale * 100}%`,
    height: `${view.scale * 100}%`,
    transform: `matrix(${transform.a}, ${transform.b}, ${transform.c}, ${transform.d}, 0, 0)`,
    transformOrigin: "0 0",
  };
  const frameBox = percentBox(view.frame, view.picture);

  useEffect(() => {
    const element = stage.current;
    if (element === null) return undefined;

    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      if (event.deltaY === 0) return;
      onViewChange(event.deltaY < 0 ? zoomIn(view) : zoomOut(view));
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [onViewChange, view]);

  const stagePoint = (clientX: number, clientY: number, from: CropView): Point => {
    const rect = stage.current?.getBoundingClientRect();
    if (rect === undefined || rect.width === 0) return { x: 0, y: 0 };
    const units = from.picture.width / rect.width;
    return { x: (clientX - rect.left) * units, y: (clientY - rect.top) * units };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size > 2) return;

    if (pointers.current.size === 2) {
      const [firstId, secondId] = [...pointers.current.keys()];
      if (firstId === undefined || secondId === undefined) return;
      const first = pointers.current.get(firstId);
      const second = pointers.current.get(secondId);
      if (first === undefined || second === undefined) return;
      gesture.current = {
        kind: "pinch",
        pointerIds: [firstId, secondId],
        startDistance: Math.max(1, distance(first, second)),
        startMid: stagePoint((first.x + second.x) / 2, (first.y + second.y) / 2, view),
        startView: view,
      };
      return;
    }

    const handleElement =
      event.target instanceof Element ? event.target.closest("[data-handle]") : null;
    if (handleElement !== null) {
      const handle = HANDLES.find(
        (candidate) => candidate === handleElement.getAttribute("data-handle"),
      );
      if (handle === undefined) return;
      gesture.current = {
        kind: "handle",
        pointerId: event.pointerId,
        handle,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startView: view,
      };
      return;
    }

    if (event.target instanceof Node && frame.current?.contains(event.target) === true) {
      gesture.current = {
        kind: "move",
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startView: view,
      };
      return;
    }

    gesture.current = null;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const point = pointers.current.get(event.pointerId);
    if (point === undefined) return;
    point.x = event.clientX;
    point.y = event.clientY;

    const current = gesture.current;
    if (current === null) return;

    const rect = stage.current?.getBoundingClientRect();
    if (rect === undefined || rect.width === 0) return;
    const units = current.startView.picture.width / rect.width;

    if (current.kind === "move") {
      if (event.pointerId === current.pointerId) {
        onViewChange(
          movePicture(current.startView, {
            x: (event.clientX - current.startClientX) * units,
            y: (event.clientY - current.startClientY) * units,
          }),
        );
      }
      return;
    }

    if (current.kind === "handle") {
      if (event.pointerId === current.pointerId) {
        onViewChange(
          resizeFrame(current.startView, current.handle, {
            x: (event.clientX - current.startClientX) * units,
            y: (event.clientY - current.startClientY) * units,
          }),
        );
      }
      return;
    }

    const first = pointers.current.get(current.pointerIds[0]);
    const second = pointers.current.get(current.pointerIds[1]);
    if (first === undefined || second === undefined) return;
    const mid = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    const midView = stagePoint(mid.x, mid.y, current.startView);
    const zoomed = zoomTo(
      current.startView,
      zoomOf(current.startView) * (distance(first, second) / current.startDistance),
      current.startMid,
    );
    onViewChange(
      movePicture(zoomed, { x: midView.x - current.startMid.x, y: midView.y - current.startMid.y }),
    );
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const current = gesture.current;
    if (current === null) return;
    if (current.kind === "pinch") {
      if (current.pointerIds.includes(event.pointerId)) gesture.current = null;
    } else if (current.pointerId === event.pointerId) {
      gesture.current = null;
    }
  };

  const arrowStep = (event: ReactKeyboardEvent<HTMLElement>): Point | null => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
    const width = stage.current?.getBoundingClientRect().width ?? 0;
    return arrowDelta(event.key, event.shiftKey, view.picture.width, width);
  };

  const handleFrameKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const delta = arrowStep(event);
    if (delta === null) return;
    event.preventDefault();
    onViewChange(movePicture(view, delta));
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, handle: Handle) => {
    const delta = arrowStep(event);
    if (delta === null) return;
    event.preventDefault();
    event.stopPropagation();
    onViewChange(resizeFrame(view, handle, delta));
  };

  return (
    <section className="flex flex-col gap-6" data-slot="cropper-stage">
      {/* The 6px side inset and 24px gap keep the 44px handle overlays inside the viewport and clear of the zoom row. */}
      <div className="px-1.5">
        <div
          className="relative mx-auto w-full max-w-[604px] touch-none select-none"
          data-slot="cropper-stage-view"
          onPointerCancel={handlePointerEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          ref={stage}
          style={{ aspectRatio: `${view.picture.width} / ${view.picture.height}` }}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {
              // oxlint-disable-next-line nextjs/no-img-element -- the source is a `blob:` URL minted in this tab, so there is no optimizer that could fetch it.
              <img
                alt={name}
                className="pointer-events-none absolute max-w-none select-none"
                data-slot="cropper-picture"
                draggable={false}
                src={url}
                style={pictureStyle}
              />
            }
            <div
              aria-hidden="true"
              className="pointer-events-none absolute"
              data-slot="cropper-frame-mask"
              style={{
                ...frameBox,
                ...(circle ? { borderRadius: "50%" } : {}),
                boxShadow: "0 0 0 9999px color-mix(in srgb, var(--site-text) 45%, transparent)",
              }}
            />
          </div>

          {/*
          The frame is a focusable application surface: its arrow keys move the
          picture, so the generic-div a11y rules cannot describe it
          (`docs/agents/design-notes.md` → Image cropper, branch 12).
        */}
          {/* oxlint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- see above. */}
          <div
            aria-label={cropFrameLabel}
            className="absolute cursor-move rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            data-slot="cropper-frame"
            onKeyDown={handleFrameKeyDown}
            ref={frame}
            role="application"
            style={frameBox}
            tabIndex={0}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 border-2 border-primary"
              data-slot="cropper-frame-outline"
              style={circle ? { borderRadius: "50%" } : undefined}
            />
            {grid && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                data-slot="cropper-grid"
                style={circle ? { borderRadius: "50%", overflow: "hidden" } : undefined}
              >
                <span className="absolute top-0 bottom-0 left-1/3 w-px -translate-x-1/2 bg-white mix-blend-difference" />
                <span className="absolute top-0 bottom-0 left-2/3 w-px -translate-x-1/2 bg-white mix-blend-difference" />
                <span className="absolute top-1/3 right-0 left-0 h-px -translate-y-1/2 bg-white mix-blend-difference" />
                <span className="absolute top-2/3 right-0 left-0 h-px -translate-y-1/2 bg-white mix-blend-difference" />
              </div>
            )}
            {HANDLES.map((handle) => (
              <span className={`absolute ${HANDLE_PLACEMENT[handle]}`} key={handle}>
                <button
                  aria-label={HANDLE_LABELS[handle]}
                  className="touch-target block size-4 touch-none rounded-sm border-2 border-background bg-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                  data-handle={handle}
                  onKeyDown={(event) => handleKeyDown(event, handle)}
                  type="button"
                />
              </span>
            ))}
          </div>
          {/* oxlint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <Button
            className="touch-target h-11 px-4"
            onClick={() => onViewChange(zoomOut(view))}
            type="button"
            variant="outline"
          >
            {zoomOutLabel}
          </Button>
          <output
            aria-label={zoomReadoutLabel}
            aria-live="polite"
            className="min-w-14 text-center text-sm tabular-nums"
            data-slot="cropper-zoom-readout"
          >
            {zoomReadout(zoomPercent(view))}
          </output>
          <Button
            className="touch-target h-11 px-4"
            onClick={() => onViewChange(zoomIn(view))}
            type="button"
            variant="outline"
          >
            {zoomInLabel}
          </Button>
        </div>
        <p
          className="text-sm leading-[1.45] text-muted-foreground"
          data-slot="cropper-crop-readout"
        >
          {cropReadout(size.width, size.height)}
        </p>
      </div>
    </section>
  );
}

function percentBox(rect: CropFrame, picture: Size): CSSProperties {
  return {
    left: `${(rect.x / picture.width) * 100}%`,
    top: `${(rect.y / picture.height) * 100}%`,
    width: `${(rect.width / picture.width) * 100}%`,
    height: `${(rect.height / picture.height) * 100}%`,
  };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
