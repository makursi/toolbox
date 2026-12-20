import { ToolCard } from "@/components/tool-card/tool-card";
import { categories, toolsInCategory } from "@/tools/categories";
import { tools } from "@/tools/registry";

export default function FrontPage() {
  const [lead] = tools;
  const groups = categories.map((category) =>
    toolsInCategory(category.slug).filter((tool) => tool !== lead),
  );
  const left: typeof tools = [];
  const right: typeof tools = [];
  for (const group of groups) {
    const shorter = left.length < right.length ? left : right;
    shorter.push(...group);
  }
  return (
    <div className="front-page" data-slot="front-page">
      {lead && <ToolCard tool={lead} front lead />}
      {[left, right]
        .filter((column) => column.length > 0)
        .map((column, index) => (
          <div
            key={column[0]?.slug}
            className={index === 0 ? "dispatches first-column" : "dispatches"}
          >
            {column.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} front />
            ))}
          </div>
        ))}
    </div>
  );
}
