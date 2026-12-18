import type { Ratio } from "./ratios";

export const pickLabel = "选择图片";
export const dropHint = "拖入图片，或粘贴剪贴板里的图片。";
export const changePictureLabel = "换一张";
export const removeLabel = "移除";
export const readingLabel = "正在读取…";
export const multipleFilesNotice = "一次只能裁一张，已取第一张。";
export const exportLabel = "导出裁切图片";
export const exportingLabel = "正在导出…";
export const downloadLabel = "下载";
export const needPicture = "先选择图片。";
export const exportFailed = "导出失败，请再试一次。";
export const zoomOutLabel = "缩小";
export const zoomInLabel = "放大";
export const cropFrameLabel = "裁切框";
export const zoomReadoutLabel = "缩放比例";
export const orientationHeading = "旋转与翻转";
export const rotateLeftLabel = "向左旋转 90°";
export const rotateRightLabel = "向右旋转 90°";
export const flipHorizontalLabel = "水平翻转";
export const flipVerticalLabel = "垂直翻转";
export const thirdsLabel = "三分线";
export const circleAvatarLabel = "圆形头像";
export const resetCropLabel = "重置裁切";
export const formatHeading = "导出格式";
export const exportHeading = "导出";
export const ratioHeading = "常用比例";
export const ratioLabels: Record<Ratio, string> = {
  free: "自由",
  "1:1": "1:1 头像",
  "3:4": "3:4 小红书",
  "4:3": "4:3 横图",
  "16:9": "16:9 封面",
  "9:16": "9:16 竖屏",
  "2:3": "2:3 海报",
  "5:7": "5:7 证件",
};
export const qualityLabel = "质量";
export const widthLabel = "导出宽度（像素）";
export const widthHint = "留空用裁切框的原尺寸。";
export const widthRange = "宽度要在 1 到 8192 之间。";
export const exportSideLimit = "导出图的边长不能超过 8192 像素。";
export const exportPixelLimit = "导出图不能超过 4000 万像素。";

/** The file row's reading of the picture's original, upright pixel size. */
export function originalSize(width: number, height: number): string {
  return `原图 ${width} × ${height}`;
}

/** The result row's sentence for a finished export: name, pixel size and byte count. */
export function generatedLine(name: string, width: number, height: number, bytes: number): string {
  return `已生成 ${name}，${width} × ${height} 像素，${kilobytes(bytes)} KB。`;
}

/** The crop frame's size readout in upright original pixels. */
export function cropReadout(width: number, height: number): string {
  return `裁切框 ${width} × ${height} 像素`;
}

/** The zoom readout: a whole percent, with 100% where the picture exactly covers the frame. */
export function zoomReadout(percent: number): string {
  return `${percent}%`;
}

function kilobytes(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024));
}
