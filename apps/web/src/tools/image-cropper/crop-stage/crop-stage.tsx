"use client";

import {
  useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
} from "react";

import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";
import { useLocale } from "@/lib/locale/locale-provider";

import {
  HANDLES,
  type CropView,
  type Handle,
  type Point,
  cropOf,
  moveFrame,
  orientedPicture,
  resizeFrame,
} from "../core/crop-view";
import { exportSize } from "../core/export-size";
import type { CropFrame, Size } from "../core/frame";
import { cropFrameLabel, cropReadout } from "../core/hints";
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
    };

type CropStageProps = {
  desktop: boolean;
  file: File;
  format: ImageFormat;
  grid: boolean;
  circle: boolean;
  name: string;
  view: CropView;
  onViewChange: (view: CropView) => void;
};

/**
 * The stage draws the picture under a movable frame and owns the pointer drags
 * that move or resize the frame.
 */
export function CropStage({
  desktop,
  file,
  format,
  grid,
  circle,
  name,
  view,
  onViewChange,
}: CropStageProps) {
  const { t } = useLocale();
  const url = useObjectUrl(file, mimeType(format));
  const stage = useRef<HTMLDivElement | null>(null);
  const frame = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Set<number>());
  const gesture = useRef<Gesture | null>(null);

  const oriented = orientedPicture(view);
  const size = exportSize(cropOf(view));
  const transform = orientationTransform(view.orientation, view.picture);
  const pictureStyle: CSSProperties = {
    left: `${(transform.e / oriented.width) * 100}%`,
    top: `${(transform.f / oriented.height) * 100}%`,
    width: `${(view.picture.width / oriented.width) * 100}%`,
    height: `${(view.picture.height / oriented.height) * 100}%`,
    transform: `matrix(${transform.a}, ${transform.b}, ${transform.c}, ${transform.d}, 0, 0)`,
    transformOrigin: "0 0",
  };
  const frameBox = percentBox(view.frame, oriented);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.add(event.pointerId);
    if (pointers.current.size > 1) {
      gesture.current = null;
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
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current === null || event.pointerId !== current.pointerId) return;

    const rect = stage.current?.getBoundingClientRect();
    if (rect === undefined || rect.width === 0) return;
    const units = orientedPicture(current.startView).width / rect.width;
    const delta = {
      x: (event.clientX - current.startClientX) * units,
      y: (event.clientY - current.startClientY) * units,
    };

    if (current.kind === "move") {
      onViewChange(moveFrame(current.startView, delta));
      return;
    }

    onViewChange(resizeFrame(current.startView, current.handle, delta));
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const current = gesture.current;
    if (current !== null && current.pointerId === event.pointerId) gesture.current = null;
  };

  const arrowStep = (event: ReactKeyboardEvent<HTMLElement>): Point | null => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
    const width = stage.current?.getBoundingClientRect().width ?? 0;
    return arrowDelta(event.key, event.shiftKey, oriented.width, width);
  };

  const handleFrameKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const delta = arrowStep(event);
    if (delta === null) return;
    event.preventDefault();
    onViewChange(moveFrame(view, delta));
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, handle: Handle) => {
    const delta = arrowStep(event);
    if (delta === null) return;
    event.preventDefault();
    event.stopPropagation();
    onViewChange(resizeFrame(view, handle, delta));
  };

  const stageView = (
    <div
      className={
        desktop
          ? "media-fitted relative mx-auto w-full max-w-[604px] touch-none select-none xl:max-w-none"
          : "relative mx-auto w-full max-w-[604px] touch-none select-none xl:max-w-none"
      }
      data-slot="cropper-stage-view"
      onPointerCancel={handlePointerEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      ref={stage}
      style={{
        aspectRatio: `${oriented.width} / ${oriented.height}`,
        ...(desktop ? { "--media-aspect": oriented.width / oriented.height } : {}),
      }}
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

      {/* The frame is a focusable application surface: its arrow keys move the frame, so the generic-div a11y rules cannot describe it. */}
      {/* oxlint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- see above. */}
      <div
        aria-label={t(cropFrameLabel)}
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
              aria-label={t(HANDLE_LABELS[handle])}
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
  );

  return (
    <section
      className={
        desktop
          ? "flex flex-col gap-6 xl:gap-3 [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:900px)]:flex-1"
          : "flex flex-col gap-6"
      }
      data-slot="cropper-stage"
    >
      {/* The 6px side inset below 1280 and the 8px desktop inset, plus the page's 16px padding, keep the 44px handle overlays inside the viewport. */}
      {desktop ? (
        <div
          className="media-fit flex items-center justify-center px-1.5 xl:px-2 xl:py-2 [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:900px)]:flex-1"
          data-slot="cropper-stage-fit"
        >
          {stageView}
        </div>
      ) : (
        <div className="px-1.5">{stageView}</div>
      )}

      <p className="text-sm leading-[1.45] text-muted-foreground" data-slot="cropper-crop-readout">
        {t(cropReadout(size.width, size.height))}
      </p>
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
