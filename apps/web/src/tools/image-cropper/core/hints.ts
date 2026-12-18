export const pickLabel = "选择图片";
export const exportLabel = "导出裁切图片";
export const exportingLabel = "正在导出…";
export const downloadLabel = "下载";
export const needPicture = "先选择图片。";
export const exportFailed = "导出失败，请再试一次。";
export const formatHeading = "导出格式";
export const qualityLabel = "质量";

/** The file row's reading of the picture's original, upright pixel size. */
export function originalSize(width: number, height: number): string {
  return `原图 ${width} × ${height}`;
}

/** The result row's sentence for a finished export: name, pixel size and byte count. */
export function generatedLine(name: string, width: number, height: number, bytes: number): string {
  return `已生成 ${name}，${width} × ${height} 像素，${kilobytes(bytes)} KB。`;
}

function kilobytes(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024));
}
