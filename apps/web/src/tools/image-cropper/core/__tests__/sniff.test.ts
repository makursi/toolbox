import { describe, expect, it } from "vitest";

import {
  isAcceptedFormat,
  mimeType,
  sniffByteLength,
  sniffFormat,
} from "@/tools/image-cropper/core/sniff";

function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values);
}

function ascii(text: string): number[] {
  return text.split("").map((character) => character.charCodeAt(0));
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** An ISO-BMFF `ftyp` box: the container AVIF and HEIC share. */
function isoBmff(majorBrand: string, compatibleBrands: string[]): Uint8Array {
  const body = [
    ...ascii("ftyp"),
    ...ascii(majorBrand),
    0,
    0,
    0,
    0,
    ...compatibleBrands.flatMap((brand) => ascii(brand)),
  ];
  const size = body.length + 4;

  return bytes((size >> 24) & 0xff, (size >> 16) & 0xff, (size >> 8) & 0xff, size & 0xff, ...body);
}

function bmp(width: number, height: number, planes = 1, bpp = 24): Uint8Array {
  const header = new Uint8Array(54);
  const view = new DataView(header.buffer);
  header[0] = 0x42;
  header[1] = 0x4d;
  view.setUint32(2, header.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, planes, true);
  view.setUint16(28, bpp, true);

  return header;
}

describe("sniffFormat", () => {
  it("reads a JPEG, a PNG and a WebP from their own signatures", () => {
    expect(sniffFormat(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(sniffFormat(bytes(...PNG_SIGNATURE, 0, 0, 0, 13))).toBe("png");
    expect(sniffFormat(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")))).toBe("webp");
  });

  it("recognises the formats this Tool does not take as images", () => {
    expect(sniffFormat(bytes(...ascii("GIF87a")))).toBe("gif");
    expect(sniffFormat(bytes(...ascii("GIF89a")))).toBe("gif");
    expect(sniffFormat(bmp(64, 48))).toBe("bmp");
    expect(sniffFormat(bmp(64, -48, 1, 32))).toBe("bmp");
    expect(sniffFormat(isoBmff("avif", ["avif", "mif1"]))).toBe("avif");
    expect(sniffFormat(isoBmff("heic", ["heic", "mif1"]))).toBe("heic");
    expect(sniffFormat(isoBmff("mif1", ["mif1"]))).toBe("heic");
  });

  it("answers null for anything that is not an image", () => {
    expect(sniffFormat(bytes())).toBeNull();
    expect(sniffFormat(bytes(...ascii("this is text, renamed to .png")))).toBeNull();
    expect(sniffFormat(bytes(...ascii("BM is only text, not a bitmap")))).toBeNull();
    expect(sniffFormat(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WAVE")))).toBeNull();
    expect(sniffFormat(isoBmff("mp42", ["isom", "mp42"]))).toBeNull();
  });

  it("answers null for a signature cut short before it is complete", () => {
    expect(sniffFormat(bytes(0x89, 0x50, 0x4e))).toBeNull();
    expect(sniffFormat(bytes(0xff, 0xd8))).toBeNull();
    expect(sniffFormat(bmp(64, 48).subarray(0, 28))).toBeNull();
  });

  it("rejects a BMP-like header whose DIB fields do not describe a bitmap", () => {
    expect(sniffFormat(bmp(0, 48))).toBeNull();
    expect(sniffFormat(bmp(64, 0))).toBeNull();
    expect(sniffFormat(bmp(64, 48, 2))).toBeNull();
    expect(sniffFormat(bmp(64, 48, 1, 0))).toBeNull();
    expect(sniffFormat(bmp(64, 48, 1, 7))).toBeNull();
  });

  it("reads the whole ftyp brand list within the declared byte length", () => {
    const avif = isoBmff("mif1", ["mif1", "miaf", "avif"]);
    expect(avif.length).toBeLessThanOrEqual(sniffByteLength);
    expect(sniffFormat(avif)).toBe("avif");
  });
});

describe("isAcceptedFormat", () => {
  it("takes exactly JPEG, PNG and WebP", () => {
    expect(isAcceptedFormat("jpeg")).toBe(true);
    expect(isAcceptedFormat("png")).toBe(true);
    expect(isAcceptedFormat("webp")).toBe(true);
  });

  it("refuses every recognised format this Tool does not take", () => {
    expect(isAcceptedFormat("avif")).toBe(false);
    expect(isAcceptedFormat("bmp")).toBe(false);
    expect(isAcceptedFormat("gif")).toBe(false);
    expect(isAcceptedFormat("heic")).toBe(false);
  });
});

describe("mimeType", () => {
  it("names the MIME type the bytes promised, not the file's declared type", () => {
    expect(mimeType("jpeg")).toBe("image/jpeg");
    expect(mimeType("png")).toBe("image/png");
    expect(mimeType("webp")).toBe("image/webp");
  });
});
