import type { CropView } from "./crop-view";
import type { ExportFormat } from "./formats";

/**
 * Everything a produced export is drawn and encoded from. `picture` is compared
 * by identity: a new import is a new picture even with the same name and size.
 */
export type OutputState = {
  picture: object | null;
  view: CropView | null;
  format: ExportFormat;
  quality: number;
  width: string;
  circle: boolean;
};

/** Whether two output snapshots describe the same file. */
export function sameOutput(a: OutputState, b: OutputState): boolean {
  return (
    a.picture === b.picture &&
    sameView(a.view, b.view) &&
    a.format === b.format &&
    a.quality === b.quality &&
    a.width === b.width &&
    a.circle === b.circle
  );
}

function sameView(a: CropView | null, b: CropView | null): boolean {
  if (a === null || b === null) return a === b;

  return (
    a.orientation === b.orientation &&
    a.ratio === b.ratio &&
    a.scale === b.scale &&
    a.picture.width === b.picture.width &&
    a.picture.height === b.picture.height &&
    a.frame.x === b.frame.x &&
    a.frame.y === b.frame.y &&
    a.frame.width === b.frame.width &&
    a.frame.height === b.frame.height &&
    a.offset.x === b.offset.x &&
    a.offset.y === b.offset.y
  );
}
