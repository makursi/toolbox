import { snapdom } from "@zumer/snapdom";
import { useState, type RefObject } from "react";

import type { UploadedFont } from "@/tools/cover-generator/core/fonts";
import {
  defaultCoverName,
  sanitizeFileName,
  uniqueCoverName,
} from "@/tools/cover-generator/core/naming";
import type { Ratio } from "@/tools/cover-generator/core/ratios";
import type { Composition } from "@/tools/cover-generator/core/state";

/**
 * The download: the off-screen composition at its full pixel size, captured by
 * SnapDOM and handed to the browser as a PNG named by the rule.
 *
 * The dependencies arrive as parameters — the element to capture, the
 * composition to capture from, and the uploaded face the page holds — the way
 * `useFileThumbnail` takes its file, so the hook has no reach back into the
 * editor. The `exporting` flag is this concern's own state: it disables the
 * download button while SnapDOM runs.
 */
export function useCoverExport(
  exportRef: RefObject<HTMLDivElement | null>,
  composition: Composition,
  ratio: Ratio,
  uploadedFont: UploadedFont | null,
) {
  const [exporting, setExporting] = useState(false);

  async function exportCover() {
    const element = exportRef.current;
    if (element === null) return;
    setExporting(true);
    try {
      const result = await snapdom(element, {
        width: ratio.width * composition.exportScale,
        height: ratio.height * composition.exportScale,
        format: "png",
        backgroundColor: composition.transparent ? null : undefined,
        // SnapDOM embeds only a face handed to it here or found in @font-face
        // (`apps/web/src/tools/cover-generator/rules.md`).
        localFonts:
          uploadedFont === null ? [] : [{ family: uploadedFont.family, src: uploadedFont.dataUrl }],
        // SnapDOM warns when inline/table-cell text may re-wrap under font
        // fallback; reconcile pins exact layout (see the #61 finding in the
        // README).
        reconcile: true,
      });
      const blob = await result.toBlob({ format: "png" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const base =
        composition.filename.trim() === ""
          ? defaultCoverName(
              composition.ratioId,
              composition.leftText,
              composition.rightText,
              composition.exportScale,
            )
          : sanitizeFileName(composition.filename);
      anchor.href = url;
      anchor.download = `${uniqueCoverName(base, new Set())}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return { exportCover, exporting };
}
