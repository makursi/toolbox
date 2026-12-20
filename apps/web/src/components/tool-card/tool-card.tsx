"use client";

import Image from "next/image";
import Link from "next/link";

import { useLocale } from "@/lib/locale/locale-provider";
import { categoryBySlug } from "@/tools/categories";
import { toolPath } from "@/tools/registry";
import type { ToolMeta } from "@/tools/types";

export function ToolCard({
  tool,
  front = false,
  lead = false,
}: {
  tool: ToolMeta;
  front?: boolean;
  lead?: boolean;
}) {
  const { t } = useLocale();
  return (
    <Link
      href={toolPath(tool.slug)}
      data-slot="tool-card"
      className={lead ? "notice lead" : "notice"}
    >
      {front && <span className="department">{t(categoryBySlug(tool.category)?.title)}</span>}
      <h2 data-slot="tool-card-title">{t(tool.headline ?? tool.title)}</h2>
      {tool.cover && (
        <div data-slot="tool-card-cover" className="plate">
          <Image
            alt=""
            src={tool.cover}
            unoptimized
            fill
            loading={front ? "eager" : "lazy"}
            className="story-photo object-cover"
          />
        </div>
      )}
      <p data-slot="tool-card-description">{t(tool.story ?? tool.description)}</p>
    </Link>
  );
}
