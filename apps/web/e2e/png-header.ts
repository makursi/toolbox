import { expect } from "@playwright/test";

/** The PNG signature as lowercase hex. */
export const PNG_SIGNATURE = "89504e470d0a1a0a";

/** The PNG signature and IHDR dimensions, asserted in Node. */
export function readPngHeader(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString("hex"), "the download is not a PNG").toBe(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("latin1"), "the PNG has no IHDR first").toBe("IHDR");

  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}
