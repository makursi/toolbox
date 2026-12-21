import { ToolCard } from "@/components/tool-card/tool-card";
import type { ToolMeta } from "@/tools/types";

import { defaultPlacement, frontPageLayout } from "./front-page-layout";
import { frontPageStories } from "./front-page-stories";

export function FrontPageLayout({ tools }: { tools: ToolMeta[] }) {
  return (
    <div className="front-page" data-slot="front-page">
      {tools.map((tool, index) => {
        const placement = frontPageLayout[tool.slug] ?? defaultPlacement;
        return (
          <div
            className="editorial-cell"
            key={tool.slug}
            style={{
              "--desktop-span": placement.desktop,
              "--tablet-span": placement.tablet,
            }}
          >
            <ToolCard
              tool={tool}
              variant={placement.variant}
              front
              eager={index < 2}
              imagePosition={placement.imagePosition}
              continuation={frontPageStories[tool.slug]}
            />
          </div>
        );
      })}
    </div>
  );
}
