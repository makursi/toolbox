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
