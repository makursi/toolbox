import Image from "next/image";
import Link from "next/link";

export type EditorialVariant = "lead" | "feature" | "portrait" | "square" | "compact" | "text";

export type EditorialContent = {
  href: string;
  title: string;
  body: readonly string[];
  section?: string;
  image?: { src: string; position?: string };
};

export function EditorialCard({
  content,
  variant = "feature",
  eager = false,
}: {
  content: EditorialContent;
  variant?: EditorialVariant;
  eager?: boolean;
}) {
  return (
    <Link
      href={content.href}
      data-slot="tool-card"
      data-variant={variant}
      className={"editorial-card" + (variant === "lead" ? " lead" : "")}
    >
      <div className="editorial-copy">
        {content.section && <span className="editorial-section">{content.section}</span>}
        <h2 data-slot="tool-card-title">{content.title}</h2>
        <div data-slot="tool-card-description" className="editorial-body">
          {content.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>
      {content.image && variant !== "text" && (
        <div data-slot="tool-card-cover" className="editorial-image">
          <Image
            src={content.image.src}
            alt=""
            fill
            unoptimized
            loading={eager ? "eager" : "lazy"}
            className="story-photo object-cover"
            style={{ objectPosition: content.image.position ?? "50% 50%" }}
          />
        </div>
      )}
    </Link>
  );
}
