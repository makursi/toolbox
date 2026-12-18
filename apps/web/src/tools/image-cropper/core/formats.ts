/** The formats the export row offers, in its order: PNG first. */
export const exportFormats = ["png", "jpeg", "webp"] as const;

export type ExportFormat = (typeof exportFormats)[number];

/** Everything the UI, the file name and the canvas encoder need to know about one format. */
export type ExportFormatSpec = {
  label: string;
  mime: string;
  extension: string;
  /** Whether the encoded file carries an alpha channel. */
  alpha: boolean;
  /** Whether the canvas encoder takes the quality the slider reports. */
  quality: boolean;
};

export const exportFormatSpecs: Record<ExportFormat, ExportFormatSpec> = {
  png: { label: "PNG", mime: "image/png", extension: "png", alpha: true, quality: false },
  jpeg: { label: "JPEG", mime: "image/jpeg", extension: "jpeg", alpha: false, quality: true },
  webp: { label: "WebP", mime: "image/webp", extension: "webp", alpha: true, quality: true },
};

/** The format a fresh picture starts with. */
export const DEFAULT_FORMAT: ExportFormat = "png";

/** The slider's range, and the value a fresh picture starts with. */
export const QUALITY_MIN = 0;
export const QUALITY_MAX = 100;
export const DEFAULT_QUALITY = 90;

/** What transparent pixels become when a format cannot carry alpha. */
export const flattenBackground = "#ffffff";

/** Whether the format keeps transparent pixels; the others flatten them to white. */
export function keepsAlpha(format: ExportFormat): boolean {
  return exportFormatSpecs[format].alpha;
}

/** The canvas encoder's quality: the slider's 0 to 100 divided by 100. */
export function encoderQuality(quality: number): number {
  return quality / 100;
}

/** The export choices one run is drawn and encoded with. */
export type ExportSettings = { format: ExportFormat; quality: number };
