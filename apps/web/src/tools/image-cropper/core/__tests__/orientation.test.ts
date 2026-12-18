import { describe, expect, it } from "vitest";

import {
  displaySize,
  ORIENTATIONS,
  readExifOrientation,
  swapsSides,
} from "@/tools/image-cropper/core/orientation";

/** Build the APP1 payload an Exif segment carries: "Exif", then a TIFF directory. */
function exifPayload(orientation: number | null, order: "II" | "MM" = "II"): Uint8Array {
  const little = order === "II";
  const short = (value: number): number[] =>
    little ? [value & 0xff, (value >> 8) & 0xff] : [(value >> 8) & 0xff, value & 0xff];
  const long = (value: number): number[] =>
    little
      ? [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff]
      : [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];

  const bytes = [
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00,
    ...(little ? [0x49, 0x49] : [0x4d, 0x4d]),
    ...short(42),
    ...long(8),
  ];

  bytes.push(...(orientation === null ? short(0) : short(1)));
  if (orientation !== null) {
    bytes.push(...short(0x0112), ...short(3), ...long(1), ...short(orientation), ...short(0));
  }
  bytes.push(...long(0));

  return new Uint8Array(bytes);
}

describe("the orientation table", () => {
  it("has exactly the eight values EXIF defines", () => {
    expect(ORIENTATIONS).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("swaps the sides only for the four quarter-turn values", () => {
    expect(ORIENTATIONS.map((orientation) => swapsSides(orientation))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
  });

  it("answers the dimensions the picture is viewed at", () => {
    const stored = { width: 96, height: 128 };

    expect(displaySize(stored, 1)).toEqual({ width: 96, height: 128 });
    expect(displaySize(stored, 2)).toEqual({ width: 96, height: 128 });
    expect(displaySize(stored, 3)).toEqual({ width: 96, height: 128 });
    expect(displaySize(stored, 4)).toEqual({ width: 96, height: 128 });
    expect(displaySize(stored, 5)).toEqual({ width: 128, height: 96 });
    expect(displaySize(stored, 6)).toEqual({ width: 128, height: 96 });
    expect(displaySize(stored, 7)).toEqual({ width: 128, height: 96 });
    expect(displaySize(stored, 8)).toEqual({ width: 128, height: 96 });
  });
});

describe("reading the orientation from an Exif segment", () => {
  it("reads each of the eight values", () => {
    for (const orientation of ORIENTATIONS) {
      expect(readExifOrientation(exifPayload(orientation))).toBe(orientation);
    }
  });

  it("reads a big-endian value", () => {
    expect(readExifOrientation(exifPayload(8, "MM"))).toBe(8);
  });

  it("is null when the segment has no orientation tag", () => {
    expect(readExifOrientation(exifPayload(null))).toBeNull();
  });

  it("is null for an undefined value, a foreign payload or a cut segment", () => {
    expect(readExifOrientation(exifPayload(9))).toBeNull();
    expect(readExifOrientation(exifPayload(0))).toBeNull();
    expect(readExifOrientation(new Uint8Array([0x4a, 0x46, 0x49, 0x46]))).toBeNull();
    expect(readExifOrientation(exifPayload(6).subarray(0, 12))).toBeNull();
  });
});
