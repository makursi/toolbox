import { cropOf, type CropView } from "./crop-view";
import { exportPlan } from "./export-size";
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
    samePlannedExport(a.view, a.width, b.view, b.width) &&
    a.format === b.format &&
    a.quality === b.quality &&
    a.circle === b.circle
  );
}

function samePlannedExport(
  a: CropView | null,
  widthA: string,
  b: CropView | null,
  widthB: string,
): boolean {
  if (a === null || b === null) return widthA === widthB;

  const planA = exportPlan(cropOf(a), widthA);
  const planB = exportPlan(cropOf(b), widthB);
  if (planA.reason !== planB.reason) return false;
  if (planA.size === null || planB.size === null) return planA.size === planB.size;

  return planA.size.width === planB.size.width && planA.size.height === planB.size.height;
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
