import { ToolPage, toolMetadata } from "@/components/tool-page/tool-page";
import { CoverGenerator } from "@/tools/cover-generator/CoverGenerator";
import { meta } from "@/tools/cover-generator/meta";

export async function generateMetadata() {
  return toolMetadata(meta);
}

export default function CoverGeneratorPage() {
  return (
    <ToolPage fill meta={meta}>
      <CoverGenerator />
    </ToolPage>
  );
}
