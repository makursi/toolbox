import { initialView, type CropView } from "./crop-view";
import { DEFAULT_FORMAT, DEFAULT_QUALITY, type ExportFormat } from "./formats";
import type { Size } from "./frame";
import { DEFAULT_RATIO, type Ratio } from "./ratios";

/** The picture's view and the export choices a fresh import resets. */
export type EditorState = {
  view: CropView | null;
  format: ExportFormat;
  quality: number;
  width: string;
  circle: boolean;
  ratioBeforeCircle: Ratio;
};

/** The editor before any picture is accepted, and after 移除 clears it. */
export const EMPTY_EDITOR: EditorState = {
  view: null,
  format: DEFAULT_FORMAT,
  quality: DEFAULT_QUALITY,
  width: "",
  circle: false,
  ratioBeforeCircle: DEFAULT_RATIO,
};

/** The one state an accepted picture starts from: the whole new picture, every edit cleared. */
export function freshImport(picture: Size): EditorState & { view: CropView } {
  return { ...EMPTY_EDITOR, view: initialView(picture) };
}
