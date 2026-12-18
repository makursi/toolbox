import { describe, expect, it } from "vitest";

import { outputName } from "../naming";

describe("outputName", () => {
  it("replaces the source extension with the crop suffix and png", () => {
    expect(outputName("photo.jpg", "png")).toBe("photo-裁切.png");
    expect(outputName("photo.jpg")).toBe("photo-裁切.png");
  });

  it("keeps dots that belong to the source name", () => {
    expect(outputName("holiday.photo.jpeg", "png")).toBe("holiday.photo-裁切.png");
  });

  it("appends the suffix to a name that has no extension", () => {
    expect(outputName("photo", "png")).toBe("photo-裁切.png");
  });

  it("keeps the source's own case and takes the requested extension", () => {
    expect(outputName("PHOTO.JPG", "png")).toBe("PHOTO-裁切.png");
    expect(outputName("海边.webp", "jpeg")).toBe("海边-裁切.jpeg");
  });
});
