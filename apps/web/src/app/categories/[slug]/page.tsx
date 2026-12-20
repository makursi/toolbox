import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolCard } from "@/components/tool-card/tool-card";
import { translate } from "@/lib/locale/locale";
import { getLocale } from "@/lib/locale/server-locale";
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

  const locale = await getLocale();
  const title = translate(locale, category.title);
  const description = translate(locale, siteDescription);
  return {
    title,
    description,
    ...shareMetadata(title, description, locale),
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = categoryFor(slug);
  const tools = toolsInCategory(category.slug);
  const locale = await getLocale();

  return (
    <div className="section-page" data-slot="category-page">
      <div className="flex flex-col gap-10 sm:gap-14">
        <header className="reveal">
          <h1 className="leading-[1.3]">{translate(locale, category.title)}</h1>
        </header>

        <section className="reveal reveal-second">
          {tools.length === 0 ? (
            <p
              className="section-empty text-sm leading-[1.45] text-muted-foreground"
              data-slot="category-empty"
            >
              {translate(locale, "这个分类还没有工具。")}
            </p>
          ) : (
            <div className="section-grid">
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
