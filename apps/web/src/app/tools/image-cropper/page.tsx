import { ToolPage, toolMetadata } from "@/components/tool-page/tool-page";
import { ImageCropper } from "@/tools/image-cropper/ImageCropper";
import { meta } from "@/tools/image-cropper/meta";

export async function generateMetadata() {
  return toolMetadata(meta);
}

export default function ImageCropperPage() {
  return (
    <ToolPage fill meta={meta}>
      <ImageCropper />
    </ToolPage>
  );
}
