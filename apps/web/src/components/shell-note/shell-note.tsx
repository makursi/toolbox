"use client";

import { usePathname } from "next/navigation";

import { useSidebar } from "@/components/ui/sidebar";

/**
 * The shell note at the sidebar's bottom: the route picks its sentence and
 * icon (`apps/web/docs/design/components.md`).
 */

const DEFAULT_SENTENCE = "本地运行";

const EDITOR_SENTENCE = "文档在本机，插入的图片上传到本站。";

const EDITOR_PATH = "/tools/rich-text-editor";

const DEFAULT_ICON = "icon-[ph--shield-check-bold]";

const EDITOR_ICON = "icon-[ph--cloud-arrow-up-bold]";

export function ShellNote({ touchTarget = true }: { touchTarget?: boolean } = {}) {
  const pathname = usePathname();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const editor = pathname === EDITOR_PATH;
  const sentence = editor ? EDITOR_SENTENCE : DEFAULT_SENTENCE;
  const icon = editor ? EDITOR_ICON : DEFAULT_ICON;

  return (
    <p
      aria-label={sentence}
      className={`${touchTarget ? "touch-target " : ""}shrink-0 border-t border-t-border bg-background px-3 py-4 text-xs leading-[1.4] text-muted-foreground group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:text-center`}
      data-slot="shell-note"
      role="note"
      title={collapsed ? sentence : undefined}
    >
      <span
        aria-hidden="true"
        className={`icon mr-1.5 text-[14px] ${icon} group-data-[collapsible=icon]:mr-0`}
      />
      <span aria-hidden="true" className={`shell-note-label ${collapsed ? "hidden" : ""}`}>
        {sentence}
      </span>
    </p>
  );
}
