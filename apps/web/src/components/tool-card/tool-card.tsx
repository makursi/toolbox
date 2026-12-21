"use client";

import { EditorialCard, type EditorialVariant } from "@/components/editorial-card/editorial-card";
import { useLocale } from "@/lib/locale/locale-provider";
import { categoryBySlug } from "@/tools/categories";
import { toolPath } from "@/tools/registry";
import type { ToolMeta } from "@/tools/types";

export function ToolCard({
  tool,
  variant = "feature",
  front = false,
  eager = false,
  imagePosition,
  continuation = [],
}: {
  tool: ToolMeta;
  variant?: EditorialVariant;
  front?: boolean;
  eager?: boolean;
  imagePosition?: string;
  continuation?: readonly string[];
}) {
  const { t } = useLocale();
  return (
    <EditorialCard
      variant={variant}
      eager={eager}
      content={{
        href: toolPath(tool.slug),
        title: t(tool.title),
        body: [t(tool.story ?? tool.description), ...continuation.map((paragraph) => t(paragraph))],
        section: front ? t(categoryBySlug(tool.category)?.title) : undefined,
        image: tool.cover ? { src: tool.cover, position: imagePosition } : undefined,
      }}
    />
  );
}
