import {
  encoderQuality,
  exportFormatSpecs,
  flattenBackground,
  type ExportSettings,
} from "../core/formats";
import type { CropFrame, Size } from "../core/frame";

/**
 * Draw one crop frame out of the decoded picture and encode it in the chosen
 * format through the browser's own canvas encoder.
 */
export async function encodeImage(
  bitmap: ImageBitmap,
  frame: CropFrame,
  size: Size,
  settings: ExportSettings,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;

  const context = canvas.getContext("2d");
  if (context === null) throw new Error("the browser has no 2D canvas to export through");

  const spec = exportFormatSpecs[settings.format];
  if (!spec.alpha) {
    context.fillStyle = flattenBackground;
    context.fillRect(0, 0, size.width, size.height);
  }

  context.drawImage(
    bitmap,
    frame.x,
    frame.y,
    frame.width,
    frame.height,
    0,
    0,
    size.width,
    size.height,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, spec.mime, spec.quality ? encoderQuality(settings.quality) : undefined),
  );
  if (blob === null) throw new Error(`the browser's ${spec.label} encoder returned no bytes`);

  return blob;
}
