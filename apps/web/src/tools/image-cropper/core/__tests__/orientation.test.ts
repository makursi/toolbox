import { describe, expect, it } from "vitest";

import {
  ACTION_ORIENTATIONS,
  applyOrientationAction,
  displaySize,
  ORIENTATIONS,
  orientPoint,
  orientationTransform,
  readExifOrientation,
  swapsSides,
  type OrientationAction,
  type PictureOrientation,
} from "@/tools/image-cropper/core/orientation";

const actions: readonly OrientationAction[] = [
  "rotate-left",
  "rotate-right",
  "flip-horizontal",
  "flip-vertical",
];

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

describe("the picture orientation of a crop", () => {
  const size = { width: 320, height: 200 };
  const corners = [
    { x: 0, y: 0 },
    { x: 320, y: 0 },
    { x: 320, y: 200 },
    { x: 0, y: 200 },
  ];
  const expected: Record<PictureOrientation, { x: number; y: number }[]> = {
    1: [
      { x: 0, y: 0 },
      { x: 320, y: 0 },
      { x: 320, y: 200 },
      { x: 0, y: 200 },
    ],
    2: [
      { x: 320, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 200 },
      { x: 320, y: 200 },
    ],
    3: [
      { x: 320, y: 200 },
      { x: 0, y: 200 },
      { x: 0, y: 0 },
      { x: 320, y: 0 },
    ],
    4: [
      { x: 0, y: 200 },
      { x: 320, y: 200 },
      { x: 320, y: 0 },
      { x: 0, y: 0 },
    ],
    5: [
      { x: 0, y: 0 },
      { x: 0, y: 320 },
      { x: 200, y: 320 },
      { x: 200, y: 0 },
    ],
    6: [
      { x: 200, y: 0 },
      { x: 200, y: 320 },
      { x: 0, y: 320 },
      { x: 0, y: 0 },
    ],
    7: [
      { x: 200, y: 320 },
      { x: 200, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 320 },
    ],
    8: [
      { x: 0, y: 320 },
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 320 },
    ],
  };

  it("maps all eight states onto their oriented corners", () => {
    for (const orientation of ORIENTATIONS) {
      expect(
        corners.map((corner) => orientPoint(orientation, corner, size)),
        `orientation ${orientation}`,
      ).toEqual(expected[orientation]);
    }
  });

  it("transforms any point by the same affine map, in its oriented box", () => {
    const point = { x: 123.5, y: 56.25 };
    for (const orientation of ORIENTATIONS) {
      const transform = orientationTransform(orientation, size);
      const mapped = orientPoint(orientation, point, size);
      expect({
        x: transform.a * point.x + transform.c * point.y + transform.e,
        y: transform.b * point.x + transform.d * point.y + transform.f,
      }).toEqual(mapped);

      const oriented = displaySize(size, orientation);
      expect(mapped.x).toBeGreaterThanOrEqual(0);
      expect(mapped.x).toBeLessThanOrEqual(oriented.width);
      expect(mapped.y).toBeGreaterThanOrEqual(0);
      expect(mapped.y).toBeLessThanOrEqual(oriented.height);
    }
  });

  it("starts upright and applies each control as the matching screen transform", () => {
    expect(ACTION_ORIENTATIONS).toEqual({
      "rotate-left": 8,
      "rotate-right": 6,
      "flip-horizontal": 2,
      "flip-vertical": 4,
    });
    for (const action of actions) {
      expect(applyOrientationAction(1, action)).toBe(ACTION_ORIENTATIONS[action]);
    }
  });

  it("composes actions in any order on the mapped pixels", () => {
    const point = { x: 123.5, y: 56.25 };
    for (const orientation of ORIENTATIONS) {
      for (const action of actions) {
        const next = applyOrientationAction(orientation, action);
        const oldOriented = displaySize(size, orientation);
        const before = orientPoint(orientation, point, size);
        const after = orientPoint(ACTION_ORIENTATIONS[action], before, oldOriented);
        expect(after, `${orientation} then ${action}`).toEqual(orientPoint(next, point, size));
      }
    }
  });

  it("returns the pixels to their original direction after four turns or two flips", () => {
    let turned: PictureOrientation = 1;
    const right: PictureOrientation[] = [];
    for (let count = 0; count < 4; count += 1) {
      turned = applyOrientationAction(turned, "rotate-right");
      right.push(turned);
    }
    expect(right).toEqual([6, 3, 8, 1]);
    expect(turned).toBe(1);

    let left: PictureOrientation = 1;
    for (let count = 0; count < 4; count += 1) {
      left = applyOrientationAction(left, "rotate-left");
    }
    expect(left).toBe(1);

    for (const orientation of ORIENTATIONS) {
      expect(
        applyOrientationAction(
          applyOrientationAction(orientation, "flip-horizontal"),
          "flip-horizontal",
        ),
      ).toBe(orientation);
      expect(
        applyOrientationAction(
          applyOrientationAction(orientation, "flip-vertical"),
          "flip-vertical",
        ),
      ).toBe(orientation);
      expect(
        applyOrientationAction(applyOrientationAction(orientation, "rotate-right"), "rotate-left"),
      ).toBe(orientation);
    }

    expect(
      applyOrientationAction(applyOrientationAction(1, "flip-horizontal"), "flip-vertical"),
    ).toBe(3);
    expect(
      applyOrientationAction(applyOrientationAction(1, "flip-vertical"), "flip-horizontal"),
    ).toBe(3);
    expect(
      applyOrientationAction(applyOrientationAction(1, "flip-horizontal"), "rotate-right"),
    ).toBe(7);
    expect(
      applyOrientationAction(applyOrientationAction(1, "rotate-right"), "flip-horizontal"),
    ).toBe(5);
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
