import { circleBackdrop, circleMask } from "../core/circle";
import {
  encoderQuality,
  exportFormatSpecs,
  flattenBackground,
  type ExportSettings,
} from "../core/formats";
import type { CropFrame, Size } from "../core/frame";
import { orientationTransform, type PictureOrientation } from "../core/orientation";

/**
 * Draw one crop frame out of the decoded picture and encode it in the chosen
 * format through the browser's own canvas encoder.
 */
export async function encodeImage(
  bitmap: ImageBitmap,
  frame: CropFrame,
  size: Size,
  settings: ExportSettings,
  orientation: PictureOrientation = 1,
  circle = false,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;

  const context = canvas.getContext("2d");
  if (context === null) throw new Error("the browser has no 2D canvas to export through");

  const spec = exportFormatSpecs[settings.format];
  const backdrop = circle ? circleBackdrop(settings.format) : spec.alpha ? null : flattenBackground;
  if (backdrop !== null) {
    context.fillStyle = backdrop;
    context.fillRect(0, 0, size.width, size.height);
  }

  if (circle) {
    const mask = circleMask(size);
    context.save();
    context.beginPath();
    context.arc(mask.cx, mask.cy, mask.radius, 0, Math.PI * 2);
    context.closePath();
    context.clip();
  }

  const transform = orientationTransform(orientation, {
    width: bitmap.width,
    height: bitmap.height,
  });
  const scaleX = size.width / frame.width;
  const scaleY = size.height / frame.height;
  context.setTransform(
    transform.a * scaleX,
    transform.b * scaleY,
    transform.c * scaleX,
    transform.d * scaleY,
    (transform.e - frame.x) * scaleX,
    (transform.f - frame.y) * scaleY,
  );
  context.drawImage(bitmap, 0, 0);
  if (circle) context.restore();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, spec.mime, spec.quality ? encoderQuality(settings.quality) : undefined),
  );
  if (blob === null) throw new Error(`the browser's ${spec.label} encoder returned no bytes`);

  return blob;
}
