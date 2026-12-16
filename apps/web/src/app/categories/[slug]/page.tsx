import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolCard } from "@/components/tool-card/tool-card";
import { siteDescription, shareMetadata } from "@/lib/site";
import { categories, categoryBySlug, toolsInCategory } from "@/tools/categories";

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

function categoryFor(slug: string) {
  const category = categoryBySlug(slug);
  if (category === undefined) notFound();
  return category;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = categoryFor(slug);

  return {
    title: category.title,
    description: siteDescription,
    ...shareMetadata(category.title, siteDescription),
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = categoryFor(slug);
  const tools = toolsInCategory(category.slug);

  return (
    <div
      className="mx-auto w-full max-w-[960px] px-4 py-12 sm:py-24 xl:max-w-none"
      data-slot="category-page"
    >
      <div className="flex flex-col gap-10 sm:gap-14">
        <header className="reveal">
          <h1 className="text-[34px] leading-[1.3] font-semibold">{category.title}</h1>
        </header>

        <section className="reveal reveal-second">
          {tools.length === 0 ? (
            <p className="text-sm leading-[1.45] text-muted-foreground" data-slot="category-empty">
              这个分类还没有工具。
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fill,minmax(480px,1fr))]">
              {tools.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
