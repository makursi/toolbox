/** A recognised image in a format this Tool does not take. */
export const unsupportedFormatSentence =
  "这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。";

/** A file whose bytes are not an image at all. */
export const notAnImageSentence = "这个文件不是图片，换一个再试。";

/** A recognised image whose header cannot be read or whose pixels cannot be decoded. */
export const damagedImageSentence = "这张图片已经损坏，读不出来，换一张再试。";

/** An animated WebP or APNG: this Tool takes only a still picture and never a first frame. */
export const animatedImageSentence = "这张图是动图，只能裁静态图。";
