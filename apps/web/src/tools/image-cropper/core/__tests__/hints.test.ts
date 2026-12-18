import { describe, expect, it } from "vitest";

import {
  changePictureLabel,
  circleAvatarLabel,
  cropFrameLabel,
  cropReadout,
  downloadLabel,
  dropHint,
  exportHeading,
  exportFailed,
  exportLabel,
  exportPixelLimit,
  exportSideLimit,
  exportingLabel,
  flipHorizontalLabel,
  flipVerticalLabel,
  formatHeading,
  generatedLine,
  multipleFilesNotice,
  needPicture,
  orientationHeading,
  originalSize,
  pickLabel,
  qualityLabel,
  ratioHeading,
  ratioLabels,
  readingLabel,
  removeLabel,
  resetCropLabel,
  rotateLeftLabel,
  rotateRightLabel,
  thirdsLabel,
  widthHint,
  widthLabel,
  widthRange,
  zoomInLabel,
  zoomOutLabel,
  zoomReadout,
  zoomReadoutLabel,
} from "../hints";
import { fileTooLargeSentence, imageTooManyPixelsSentence } from "../limits";
import {
  animatedImageSentence,
  damagedImageSentence,
  notAnImageSentence,
  unsupportedFormatSentence,
} from "../refusal";

describe("the Image cropper's visitor copy", () => {
  it("uses the approved control labels and reasons", () => {
    expect(pickLabel).toBe("选择图片");
    expect(exportLabel).toBe("导出裁切图片");
    expect(exportingLabel).toBe("正在导出…");
    expect(downloadLabel).toBe("下载");
    expect(needPicture).toBe("先选择图片。");
    expect(exportFailed).toBe("导出失败，请再试一次。");
    expect(zoomOutLabel).toBe("缩小");
    expect(zoomInLabel).toBe("放大");
    expect(formatHeading).toBe("导出格式");
    expect(exportHeading).toBe("导出");
    expect(ratioHeading).toBe("常用比例");
    expect(ratioLabels).toEqual({
      free: "自由",
      "1:1": "1:1 头像",
      "3:4": "3:4 小红书",
      "4:3": "4:3 横图",
      "16:9": "16:9 封面",
      "9:16": "9:16 竖屏",
      "2:3": "2:3 海报",
      "5:7": "5:7 证件",
    });
    expect(qualityLabel).toBe("质量");
    expect(changePictureLabel).toBe("换一张");
    expect(removeLabel).toBe("移除");
    expect(dropHint).toBe("拖入图片，或粘贴剪贴板里的图片。");
    expect(readingLabel).toBe("正在读取…");
    expect(multipleFilesNotice).toBe("一次只能裁一张，已取第一张。");
    expect(widthLabel).toBe("导出宽度（像素）");
    expect(widthHint).toBe("留空用裁切框的原尺寸。");
    expect(widthRange).toBe("宽度要在 1 到 8192 之间。");
    expect(exportSideLimit).toBe("导出图的边长不能超过 8192 像素。");
    expect(exportPixelLimit).toBe("导出图不能超过 4000 万像素。");
    expect(orientationHeading).toBe("旋转与翻转");
    expect(rotateLeftLabel).toBe("向左旋转 90°");
    expect(rotateRightLabel).toBe("向右旋转 90°");
    expect(flipHorizontalLabel).toBe("水平翻转");
    expect(flipVerticalLabel).toBe("垂直翻转");
    expect(thirdsLabel).toBe("三分线");
    expect(circleAvatarLabel).toBe("圆形头像");
    expect(resetCropLabel).toBe("重置裁切");
  });

  it("reads the original size with the multiplication sign and its spaces", () => {
    expect(originalSize(2284, 1280)).toBe("原图 2284 × 1280");
  });

  it("states the generated name, dimensions and byte count in one sentence", () => {
    expect(generatedLine("photo-裁切.png", 1628, 1053, 142 * 1024)).toBe(
      "已生成 photo-裁切.png，1628 × 1053 像素，142 KB。",
    );
  });

  it("reads the crop frame's source-pixel size and the zoom percentage", () => {
    expect(cropReadout(1628, 1053)).toBe("裁切框 1628 × 1053 像素");
    expect(zoomReadout(100)).toBe("100%");
    expect(zoomReadout(125)).toBe("125%");
  });

  it("names the focusable crop frame and the zoom percentage readout", () => {
    expect(cropFrameLabel).toBe("裁切框");
    expect(zoomReadoutLabel).toBe("缩放比例");
  });

  it("rounds the byte count to the nearest KB and never says 0 KB", () => {
    expect(generatedLine("a-裁切.png", 10, 10, 512)).toBe(
      "已生成 a-裁切.png，10 × 10 像素，1 KB。",
    );
    expect(generatedLine("a-裁切.png", 10, 10, 145 * 1024)).toBe(
      "已生成 a-裁切.png，10 × 10 像素，145 KB。",
    );
  });

  it("uses no em dash, en dash or middle dot", () => {
    const copy = [
      pickLabel,
      exportLabel,
      exportingLabel,
      downloadLabel,
      needPicture,
      exportFailed,
      formatHeading,
      exportHeading,
      ratioHeading,
      ...Object.values(ratioLabels),
      qualityLabel,
      widthLabel,
      widthHint,
      widthRange,
      exportSideLimit,
      exportPixelLimit,
      originalSize(2284, 1280),
      generatedLine("photo-裁切.png", 1628, 1053, 142 * 1024),
      zoomOutLabel,
      zoomInLabel,
      zoomReadoutLabel,
      cropFrameLabel,
      zoomReadout(100),
      cropReadout(1628, 1053),
      orientationHeading,
      rotateLeftLabel,
      rotateRightLabel,
      flipHorizontalLabel,
      flipVerticalLabel,
      thirdsLabel,
      circleAvatarLabel,
      resetCropLabel,
      changePictureLabel,
      removeLabel,
      dropHint,
      readingLabel,
      multipleFilesNotice,
      unsupportedFormatSentence,
      notAnImageSentence,
      damagedImageSentence,
      animatedImageSentence,
      fileTooLargeSentence(25 * 1024 * 1024),
      imageTooManyPixelsSentence(2284, 1280),
    ];

    for (const sentence of copy) {
      expect(sentence).not.toMatch(/[—–·]/);
    }
  });
});
