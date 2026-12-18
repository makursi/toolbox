import type { CropFrame, Size } from "../core/frame";

/**
 * Draw one crop frame out of the decoded picture and encode it as PNG through
 * the browser's own canvas encoder.
 */
export async function encodePng(bitmap: ImageBitmap, frame: CropFrame, size: Size): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;

  const context = canvas.getContext("2d");
  if (context === null) throw new Error("the browser has no 2D canvas to export through");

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

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (blob === null) throw new Error("the browser's PNG encoder returned no bytes");

  return blob;
}
