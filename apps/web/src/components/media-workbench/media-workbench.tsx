import { cn } from "cn";
import type { ReactNode } from "react";

import { leftToolbarLabel, rightToolbarLabel, workspaceLabel } from "./labels";

/**
 * The shared three-column desktop workbench: equal fixed rails beside a flexible
 * centre that fits the remaining viewport at 1280×900 and up.
 */
export function MediaWorkbench({
  left,
  centre,
  right,
  railClassName,
  className,
  leftClassName,
  rightClassName,
}: {
  left: ReactNode;
  centre: ReactNode;
  right: ReactNode;
  railClassName: string;
  className?: string;
  leftClassName?: string;
  rightClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-8 xl:flex-row xl:items-stretch xl:gap-5",
        "[@media(min-width:1280px)_and_(min-height:900px)]:min-h-0 [@media(min-width:1280px)_and_(min-height:900px)]:flex-1",
        className,
      )}
      data-slot="media-workbench"
    >
      <aside
        aria-label={leftToolbarLabel}
        className={cn(
          "flex min-w-0 flex-col gap-8 xl:flex-none xl:shrink-0 xl:gap-4 xl:px-1.5",
          railClassName,
          leftClassName,
        )}
        data-slot="media-workbench-left"
      >
        {left}
      </aside>
      <section
        aria-label={workspaceLabel}
        className="order-first flex min-w-0 flex-col xl:order-none xl:min-h-0 xl:flex-1"
        data-slot="media-workbench-centre"
      >
        {centre}
      </section>
      <aside
        aria-label={rightToolbarLabel}
        className={cn(
          "flex min-w-0 flex-col gap-8 xl:flex-none xl:shrink-0 xl:gap-4 xl:px-1.5",
          railClassName,
          rightClassName,
        )}
        data-slot="media-workbench-right"
      >
        {right}
      </aside>
    </div>
  );
}
