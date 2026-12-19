"use client";

import { cn } from "cn";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { MediaWorkbench } from "@/components/media-workbench/media-workbench";
import { Button as PrimitiveButton } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Switch as PrimitiveSwitch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { CompositionCanvas } from "./composition-canvas/composition-canvas";
import { matchesFont, type UploadedFont } from "./core/fonts";
import { backgroundProcessingReason, iconColorReason, systemFontPickerReason } from "./core/hints";
import { resolveLucideIcon } from "./core/icons";
import { pixelCaption, ratioByKey, ratios } from "./core/ratios";
import { EXPORT_SCALES, proportionalSizes, type ShadowScope } from "./core/state";
import { useCoverComposition } from "./hooks/use-cover-composition/use-cover-composition";
import { useCoverExport } from "./hooks/use-cover-export/use-cover-export";
import { useCoverFonts } from "./hooks/use-cover-fonts/use-cover-fonts";
import { useFitScale } from "./hooks/use-fit-scale/use-fit-scale";
import { useLucideIcons } from "./hooks/use-lucide-icons/use-lucide-icons";
import { readAsDataUrl } from "./read-data-url";

/**
 * The Cover Generator: compose two texts around a centre icon on a background,
 * at one of four ratios, and download it as a PNG.
 *
 * The state lives in five single-responsibility hooks (composition, export,
 * icons, fonts, fit) and the composition itself is one component shared by the
 * preview and the off-screen export. This component is the editor: it wires the
 * hooks to the controls and bridges the read-side hooks back into the
 * composition through `set`.
 */
/**
 * A label and the control it names, in the arrangement the 样式 panel uses.
 *
 * Every control in that panel is a **native element rather than a Primitive**, and
 * the reason is measured rather than preferred. The incoming layer's
 * `Slider` renders its own thumb and passes it no props, and Radix's thumb falls
 * back to `getLabel(index, totalValues)` — which returns `undefined` for a single
 * thumb, so a one-value slider ships with **no accessible name at all**
 * (`@radix-ui/react-slider`'s `SliderThumbTrigger`, read on 2026-10-05). This repo
 * already decided once that a slider's name has to be supplied explicitly; the
 * platform takes it from a `<label for>`, which is this Tool's own visible copy,
 * and it also supplies the keyboard, the pointer drag and the disabled state
 * without a second implementation of any of them. The Primitive generated for the
 * job was removed rather than left standing unused.
 *
 * `input[type=range]` and `input[type=color]` are replaced elements and paint no
 * `::after`, so their 44px comes from `h-11` and the hit-area class on them is the
 * Instrument's marker rather than an overlay — the same finding the export panel's
 * filename field carries (`apps/web/docs/design/components.md`).
 */
function Field({
  align = "start",
  children,
  className,
  htmlFor,
  label,
  labelClassName,
}: {
  align?: "start" | "center";
  children: ReactNode;
  className?: string;
  htmlFor: string;
  label: string;
  labelClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 xl:gap-1",
        align === "center" && "items-center",
        className,
      )}
    >
      <Label
        className={cn("xl:text-xs", align === "center" && "text-center", labelClassName)}
        htmlFor={htmlFor}
      >
        {label}
      </Label>
      {children}
    </div>
  );
}

function UploadField({
  accept,
  buttonClassName,
  centered = false,
  fileName,
  id,
  inputClassName,
  label,
  labelHidden = false,
  onPick,
  pickLabel,
}: {
  accept: string;
  buttonClassName?: string;
  centered?: boolean;
  fileName: string | null;
  id: string;
  inputClassName?: string;
  label: string;
  labelHidden?: boolean;
  onPick: (file: File | null) => void | Promise<void>;
  pickLabel: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <Field
      align={centered ? "center" : "start"}
      className={cn(
        labelHidden
          ? "xl:grid xl:grid-cols-1 xl:gap-1"
          : "xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2",
      )}
      htmlFor={id}
      label={label}
      labelClassName={labelHidden ? "xl:sr-only" : undefined}
    >
      <PrimitiveButton
        className={cn("cover-field touch-target h-11 w-full", buttonClassName)}
        onClick={() => inputRef.current?.click()}
        type="button"
        variant="outline"
      >
        {pickLabel}
      </PrimitiveButton>
      <input
        accept={accept}
        className={`sr-only ${inputClassName ?? ""}`}
        id={id}
        onChange={(event) => {
          const picked = event.currentTarget.files?.[0] ?? null;
          // Clearing the value lets the same file fire a second pick.
          event.currentTarget.value = "";
          void onPick(picked);
        }}
        ref={inputRef}
        type="file"
      />
      {fileName !== null && (
        <p
          className={cn(
            "w-full truncate text-sm text-muted-foreground xl:col-span-full",
            centered && "text-center",
          )}
        >
          {fileName}
        </p>
      )}
    </Field>
  );
}

const DESKTOP_WORKBENCH_QUERY = "(min-width: 1280px)";

function subscribeToDesktopWorkbench(onChange: () => void): () => void {
  const query = window.matchMedia(DESKTOP_WORKBENCH_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isDesktopWorkbench(): boolean {
  return window.matchMedia(DESKTOP_WORKBENCH_QUERY).matches;
}

function isDesktopWorkbenchOnServer(): boolean {
  return false;
}

function useDesktopWorkbench(): boolean {
  return useSyncExternalStore(
    subscribeToDesktopWorkbench,
    isDesktopWorkbench,
    isDesktopWorkbenchOnServer,
  );
}

export function CoverGenerator() {
  const { composition, set, bgRefusal, uploadBackground, clearBackground } = useCoverComposition();
  const { iconSet, iconQuery, setIconQuery, results: iconResults } = useLucideIcons();
  const { fontRefusal, sysFonts, sysHint, uploadFont, fetchSystemFonts } = useCoverFonts();
  const ratio = ratioByKey(composition.ratioId) ?? ratios[2];
  const { fit, paneHeight, wrapperRef } = useFitScale(ratio.width);
  // The pane's shape, in one number. `aspectRatio` is what gets drawn; the same
  // number goes to the stylesheet as a custom property, because the narrow-screen
  // cap there has to turn a maximum height into a maximum width
  // (`.cover-preview-pane` in `globals.css`).
  const aspect = ratio.width / ratio.height;
  const desktopWorkbench = useDesktopWorkbench();
  const exportRef = useRef<HTMLDivElement | null>(null);
  const [uploadedFont, setUploadedFont] = useState<UploadedFont | null>(null);
  const { exportCover, exporting } = useCoverExport(exportRef, composition, ratio, uploadedFont);

  /*
   * A disabled control says which step is missing, in a sentence that changes with
   * the state; the sentences live in `core/hints.ts`
   * (`apps/web/docs/design/components.md`).
   */
  const backgroundReason = backgroundProcessingReason({
    hasBackground: composition.backgroundImage !== null,
    transparent: composition.transparent,
  });
  const iconReason = iconColorReason(composition.colorSync);
  const fontReason = systemFontPickerReason({ hasList: sysFonts.length > 0, hint: sysHint });

  /*
   * The font picker's own state: whether its list is open, and the query the Tool's
   * pure filter (`matchesFont`, `core/fonts.ts`) reads. The filter is deliberately
   * ours rather than the registry's fuzzy match — the rule for what "matches" means
   * is this Tool's, and it is unit-tested there.
   */
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [fontQuery, setFontQuery] = useState("");
  const fontSearchRef = useRef<HTMLInputElement | null>(null);
  const [iconFileName, setIconFileName] = useState<string | null>(null);
  const [backgroundFileName, setBackgroundFileName] = useState<string | null>(null);
  const [fontFileName, setFontFileName] = useState<string | null>(null);
  const chosenFont =
    composition.fontFamily !== null && sysFonts.includes(composition.fontFamily)
      ? composition.fontFamily
      : null;
  const filteredFonts = sysFonts.filter((family) => matchesFont(family, fontQuery));

  async function uploadIcon(file: File | null): Promise<boolean> {
    if (file === null) return false;
    const url = await readAsDataUrl(file);
    set({ icon: { source: "upload", url } });
    setIconQuery("");
    return true;
  }

  async function pickIcon(file: File | null) {
    if (file === null) return;
    if (await uploadIcon(file)) setIconFileName(file.name);
  }

  async function pickBackground(file: File | null) {
    if (file === null) return;
    if (await uploadBackground(file)) setBackgroundFileName(file.name);
  }

  async function pickFont(file: File | null) {
    if (file === null) return;
    const uploaded = await uploadFont(file);
    if (uploaded === null) return;
    setUploadedFont(uploaded);
    set({ fontFamily: uploaded.family });
    setFontFileName(file.name);
  }

  function onClearBackground() {
    clearBackground();
    setBackgroundFileName(null);
  }

  const contentFields = (
    <>
      <div
        className="cover-panel-content flex flex-col gap-4 xl:min-h-0 xl:flex-1 xl:gap-1"
        data-slot="cover-panel-content"
      >
        {/* The two fields sit side by side from the same width the outgoing
                  layer switched at — its `md` is 992px, and Tailwind's `lg` is the
                  nearest whole breakpoint — and stack below it. */}
        <div className="grid gap-4 lg:grid-cols-2 xl:gap-2">
          <Field htmlFor="cover-left-text" label="左侧文字">
            <Input
              className="cover-field touch-target h-11"
              id="cover-left-text"
              onChange={(event) => set({ leftText: event.currentTarget.value })}
              value={composition.leftText}
            />
          </Field>
          <Field htmlFor="cover-right-text" label="右侧文字">
            <Input
              className="cover-field touch-target h-11"
              id="cover-right-text"
              onChange={(event) => set({ rightText: event.currentTarget.value })}
              value={composition.rightText}
            />
          </Field>
        </div>
        {/* The weight is a native range for the reason #128 measured and
                  recorded: the incoming layer's `Slider` renders its own thumb and
                  gives it no name, so a named slider cannot be built from it. */}
        <Field
          className="xl:grid xl:grid-cols-[44px_1fr] xl:items-center xl:gap-2"
          htmlFor="cover-weight"
          label="字重"
        >
          <input
            className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
            id="cover-weight"
            max={900}
            min={100}
            onChange={(event) => set({ weight: Number(event.currentTarget.value) })}
            step={100}
            type="range"
            value={composition.weight}
          />
        </Field>

        <hr className="border-t border-[var(--site-hairline)] xl:hidden" />
        {/* `gap-8` between the two switch rows rather than the panel's own
                  rhythm, and it is arithmetic: a `.touch-target` overlay reaches
                  `(overlay - box) / 2` beyond its own box, so two 18px switches need
                  28px between them or each takes the other's outer sample points.
                  Measured at the panel's 16px as `hit-testable 43x23` — the Instrument
                  reporting a real encroachment, which is the failure it exists for,
                  rather than a number to explain away. */}
        <div className="flex flex-col gap-8 xl:flex-row xl:gap-4">
          <div className="flex items-center gap-2 xl:min-h-11">
            <PrimitiveSwitch
              checked={composition.iconVisible}
              className="cover-field touch-target"
              id="cover-icon-visible"
              onCheckedChange={(iconVisible) => set({ iconVisible })}
            />
            <Label htmlFor="cover-icon-visible">显示图标</Label>
          </div>
          {/* 图标背景 comes with 显示图标 rather than with the icon batches:
                    they are the same two rows, and leaving one of them on the
                    outgoing layer between two on the incoming one would leave this
                    section straddling both layers for no reason. The ticket's list is
                    one control short, which is recorded here rather than read as
                    licence. */}
          <div className="flex items-center gap-2 xl:min-h-11">
            <PrimitiveSwitch
              checked={composition.iconBackground}
              className="cover-field touch-target"
              id="cover-icon-background"
              onCheckedChange={(iconBackground) => set({ iconBackground })}
            />
            <Label htmlFor="cover-icon-background">图标背景</Label>
          </div>
        </div>
        <UploadField
          accept="image/*"
          fileName={iconFileName}
          id="cover-icon-upload"
          label="上传图标"
          onPick={pickIcon}
          pickLabel="选择图标"
        />
        {/* The search is a synchronous filter over the bundled icon index, so
                  there is no debounce to preserve here — what the ticket's sentence
                  protects is the *gate's* waiting discipline, and that is what the
                  re-derived test does: it waits for a matching row (a state
                  transition) before it asserts anything about a query that matches
                  nothing. Waiting for the absence of rows passes before the lazily
                  imported icon set has landed, which is the recorded failure mode. */}
        <Field
          className="xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2"
          htmlFor="cover-icon-search"
          label="搜索图标"
        >
          <Input
            className="cover-field touch-target h-11"
            id="cover-icon-search"
            onChange={(event) => setIconQuery(event.currentTarget.value)}
            placeholder="例如 image"
            value={iconQuery}
          />
        </Field>
        {iconSet !== null && iconResults.length > 0 && (
          /* The grid, and the fattest declaration in the Instrument: ~50 rows
                   whose names it cannot know in advance, held by the
                   `.cover-icon-option` carrier instead (#131, the mechanism #106
                   added).

                   The height is the lesson this exact row taught (#29, the
                   thirteenth round, 406 failures): inside a capped scrolling stack,
                   flex shrinking pulls a row back to its minimum content height, and
                   **flex shrinking does not read a height** — 44px measured 20px, and
                   the neighbouring rows' 44px overlays then took each other's sample
                   points. So the height is granted by the layout (`h-11`) *and* the
                   row refuses to shrink (`shrink-0`); either one alone was measured
                   not to be enough. The stack is the incoming layer's own box rather
                   than the outgoing layer's `Stack`, which is the rest of this ticket:
                   no row here comes from the library that is leaving. */
          <div
            className="flex max-h-[220px] flex-col gap-1 overflow-y-auto xl:max-h-[120px]"
            data-slot="cover-icon-results"
          >
            {iconResults.map((name) => {
              const resolved = resolveLucideIcon(iconSet, name);
              const selected =
                composition.icon?.source === "lucide" && composition.icon.name === name;
              return (
                <PrimitiveButton
                  className="cover-icon-option touch-target h-11 shrink-0 justify-start"
                  key={name}
                  onClick={() => {
                    set({ icon: { source: "lucide", name } });
                    setIconFileName(null);
                  }}
                  variant={selected ? "secondary" : "ghost"}
                >
                  {resolved === undefined ? null : (
                    <IconGlyph
                      body={resolved.body}
                      height={resolved.height}
                      size={18}
                      width={resolved.width}
                    />
                  )}
                  {name}
                </PrimitiveButton>
              );
            })}
          </div>
        )}
        {iconQuery.trim() !== "" &&
          iconResults.length === 0 && (
            // The search's own empty state, so it moves with the search field
            // rather than with the grid the icon picker takes.
            <p className="text-sm text-muted-foreground">换个关键词。</p>
          )}

        <hr className="border-t border-[var(--site-hairline)] xl:hidden" />
        {/* The background image, in the shape the Image Converter's drop zone
                  already uses (`apps/web/src/app/globals.css`): the dashed box is the
                  drop target while there is a pointer to drag with, and on a touch
                  pointer the box goes — `.dropzone-touch-flat` is the site's own rule
                  for exactly that, written before this page had a drop zone of its
                  own — which leaves the file button inside it as the whole of "add
                  files", grown to a thumb target. */}
        <div
          className="cover-dropzone dropzone-touch-flat flex flex-col gap-3 rounded-lg border border-dashed border-input p-4 xl:gap-2 xl:p-2"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void pickBackground(event.dataTransfer.files[0] ?? null);
          }}
        >
          <UploadField
            accept="image/*"
            buttonClassName="add-files-button"
            centered
            fileName={backgroundFileName}
            id="cover-background-image"
            inputClassName="cover-background-input"
            label="背景图"
            onPick={pickBackground}
            pickLabel="选择图片"
          />
        </div>
        {bgRefusal !== null && <p className="text-sm text-destructive">{bgRefusal}</p>}
        {composition.backgroundImage !== null && (
          /* The last control on this page that the outgoing layer drew. Its
                   height is its own `h-11` rather than a 36px box with a 44px
                   overlay: a target the layout grants is one every pointer can use
                   rather than one that has to be probed for, which is the rule the
                   tab row already follows. */
          <PrimitiveButton
            className="touch-target h-11 self-start"
            onClick={onClearBackground}
            variant="ghost"
          >
            清除
          </PrimitiveButton>
        )}

        <hr className="border-t border-[var(--site-hairline)] xl:hidden" />
        <div className="flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:gap-1">
          <div className="xl:order-1">
            <UploadField
              accept=".woff2,.woff,.ttf,.otf"
              fileName={fontFileName}
              id="cover-font-upload"
              label="上传字体"
              labelHidden
              onPick={pickFont}
              pickLabel="选择字体"
            />
          </div>
          {fontRefusal !== null && (
            <p className="text-sm text-destructive xl:order-3 xl:col-span-2">{fontRefusal}</p>
          )}
          <PrimitiveButton
            className="touch-target h-11 self-start xl:order-2"
            onClick={() => void fetchSystemFonts()}
            variant="outline"
          >
            获取系统字体
          </PrimitiveButton>
          {sysHint !== null && (
            <p className="text-sm text-muted-foreground xl:order-4 xl:col-span-2">{sysHint}</p>
          )}
        </div>
        {/* The picker is the registry's `Popover` + `Command`, with the
                  substring filter left to this Tool's pure `matchesFont`
                  (`apps/web/src/tools/cover-generator/rules.md`). */}
        <Field
          className="xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2"
          htmlFor="cover-font"
          label="系统字体"
        >
          <Popover onOpenChange={setFontPickerOpen} open={fontPickerOpen}>
            <PopoverAnchor asChild>
              <div className="relative">
                {/* `role="combobox"` is what this control *is*, and the a11y rule
                          that prefers a native tag cannot see through the Primitive
                          (`Input` renders a real `<input>`), so the rule is disabled
                          for this one element rather than the semantics dropped. */}
                {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- see above. */}
                <Input
                  aria-controls={fontPickerOpen ? "cover-font-list" : undefined}
                  aria-expanded={fontPickerOpen}
                  className="cover-field touch-target h-11 cursor-pointer pr-9"
                  disabled={sysFonts.length === 0}
                  id="cover-font"
                  onClick={() => setFontPickerOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "Enter") {
                      event.preventDefault();
                      setFontPickerOpen(true);
                    }
                  }}
                  placeholder={sysFonts.length === 0 ? "先获取系统字体" : "选择字体"}
                  readOnly
                  role="combobox"
                  value={chosenFont ?? ""}
                />
                {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3 icon-[ph--caret-down-bold] -translate-y-1/2 opacity-60"
                />
              </div>
            </PopoverAnchor>
            <PopoverContent
              align="start"
              className="w-[var(--radix-popover-trigger-width)] p-1"
              id="cover-font-list"
              // The search field is what gets typed into, so it takes the focus
              // the popover would otherwise give the list itself — by ref rather
              // than by `autoFocus`, which the accessibility rules here refuse.
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                fontSearchRef.current?.focus();
              }}
            >
              <Command shouldFilter={false}>
                <CommandInput
                  onValueChange={setFontQuery}
                  placeholder="搜索字体"
                  ref={fontSearchRef}
                  value={fontQuery}
                />
                <CommandList>
                  <CommandEmpty>换个关键词。</CommandEmpty>
                  {filteredFonts.map((family) => (
                    <CommandItem
                      key={family}
                      onSelect={() => {
                        set({ fontFamily: family });
                        setUploadedFont(null);
                        setFontPickerOpen(false);
                        setFontFileName(null);
                      }}
                      value={family}
                    >
                      {family}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {/* A disabled control says which step is missing, in a sentence that
                    changes with the state and fits one line at the editor column's
                    320px (`apps/web/docs/design/components.md`). */}
          {fontReason !== null && (
            <p className="text-sm text-muted-foreground xl:col-span-2">{fontReason}</p>
          )}
        </Field>
      </div>
    </>
  );

  const styleFields = (
    <>
      {/* `gap-6` for the reason 导出 spells out: a `.touch-target` overlay
                reaches beyond its own box, and the 18px switch needs 18.8px between
                itself and the next control or the walk reads the smaller of the two
                (`apps/web/src/app/globals.css`). */}
      <div
        className="cover-panel-style flex flex-col gap-6 xl:grid xl:grid-cols-2 xl:gap-x-2 xl:gap-y-1"
        data-layer="primitive"
        data-slot="cover-panel-style"
      >
        <div className="flex flex-col gap-6 xl:order-1 xl:col-span-2 xl:grid xl:grid-cols-4 xl:gap-2">
          <Field htmlFor="cover-font-size" label="字体大小">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              id="cover-font-size"
              max={256}
              min={16}
              onChange={(event) => {
                const fontSize = Number(event.currentTarget.value);
                set(
                  composition.proportional
                    ? { fontSize, ...proportionalSizes(fontSize) }
                    : { fontSize },
                );
              }}
              type="range"
              value={composition.fontSize}
            />
          </Field>
          <Field htmlFor="cover-icon-size" label="图标大小">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              id="cover-icon-size"
              max={256}
              min={16}
              onChange={(event) => set({ iconSize: Number(event.currentTarget.value) })}
              type="range"
              value={composition.iconSize}
            />
          </Field>
          <Field htmlFor="cover-icon-radius" label="图标圆角">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              id="cover-icon-radius"
              max={50}
              min={0}
              onChange={(event) => set({ iconRadius: Number(event.currentTarget.value) })}
              type="range"
              value={composition.iconRadius}
            />
          </Field>
          <Field htmlFor="cover-spacing" label="间距">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              id="cover-spacing"
              max={120}
              min={0}
              onChange={(event) => set({ spacing: Number(event.currentTarget.value) })}
              type="range"
              value={composition.spacing}
            />
          </Field>
        </div>
        <div className="flex items-center gap-2 xl:order-2 xl:col-span-1 xl:min-h-11">
          <PrimitiveSwitch
            checked={composition.proportional}
            className="cover-field touch-target"
            id="cover-proportional"
            onCheckedChange={(proportional) => set({ proportional })}
          />
          <Label htmlFor="cover-proportional">等比缩放</Label>
        </div>

        <hr className="border-t border-[var(--site-hairline)] xl:hidden" />
        <div className="flex flex-col gap-6 xl:order-4 xl:col-span-2 xl:grid xl:grid-cols-3 xl:gap-2">
          <Field htmlFor="cover-background-opacity" label="背景不透明度">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              id="cover-background-opacity"
              max={100}
              min={0}
              onChange={(event) =>
                set({ backgroundOpacity: Number(event.currentTarget.value) / 100 })
              }
              type="range"
              value={Math.round(composition.backgroundOpacity * 100)}
            />
          </Field>
          <Field htmlFor="cover-background-blur" label="背景模糊">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              disabled={composition.backgroundImage === null || composition.transparent}
              id="cover-background-blur"
              max={100}
              min={0}
              onChange={(event) => set({ backgroundBlur: Number(event.currentTarget.value) })}
              step={1}
              type="range"
              value={composition.backgroundBlur}
            />
            {backgroundReason !== null && (
              <p className="text-sm text-[var(--site-dimmed)] xl:text-xs">{backgroundReason}</p>
            )}
          </Field>
          <Field htmlFor="cover-background-grayscale" label="背景灰度">
            <input
              className="cover-field touch-target h-11 w-full accent-[var(--site-text)]"
              disabled={composition.backgroundImage === null || composition.transparent}
              id="cover-background-grayscale"
              max={100}
              min={0}
              onChange={(event) => set({ backgroundGrayscale: Number(event.currentTarget.value) })}
              step={1}
              type="range"
              value={composition.backgroundGrayscale}
            />
            {backgroundReason !== null && (
              <p className="text-sm text-[var(--site-dimmed)] xl:text-xs">{backgroundReason}</p>
            )}
          </Field>
        </div>
        <div className="flex items-center gap-2 xl:order-3 xl:col-span-1 xl:min-h-11">
          <PrimitiveSwitch
            checked={composition.colorSync}
            className="cover-field touch-target"
            id="cover-color-sync"
            onCheckedChange={(colorSync) => set({ colorSync })}
          />
          <Label htmlFor="cover-color-sync">颜色同步</Label>
        </div>
        {/* A colour field is the composed cover's own colour, not the
                  interface's, so the swatch may be any colour
                  (`apps/web/docs/design/colour.md`). */}
        <div className="flex flex-col gap-6 xl:order-5 xl:col-span-2 xl:grid xl:grid-cols-3 xl:gap-2">
          <Field htmlFor="cover-text-color" label="文字颜色">
            <input
              className="cover-field touch-target h-11 w-full"
              id="cover-text-color"
              onChange={(event) => set({ textColor: event.currentTarget.value })}
              type="color"
              value={composition.textColor}
            />
          </Field>
          <Field htmlFor="cover-icon-color" label="图标颜色">
            <input
              className="cover-field touch-target h-11 w-full"
              disabled={composition.colorSync}
              id="cover-icon-color"
              onChange={(event) => set({ iconColor: event.currentTarget.value })}
              type="color"
              value={composition.iconColor}
            />
            {iconReason !== null && !desktopWorkbench && (
              <p className="text-sm text-[var(--site-dimmed)] xl:text-xs">{iconReason}</p>
            )}
          </Field>
          <Field htmlFor="cover-background-color" label="背景颜色">
            <input
              className="cover-field touch-target h-11 w-full"
              id="cover-background-color"
              onChange={(event) => set({ bgColor: event.currentTarget.value })}
              type="color"
              value={composition.bgColor}
            />
          </Field>
        </div>
        {iconReason !== null && desktopWorkbench && (
          <p className="text-sm text-[var(--site-dimmed)] xl:order-6 xl:col-span-2 xl:text-xs">
            {iconReason}
          </p>
        )}

        <hr className="border-t border-[var(--site-hairline)] xl:hidden" />
        <ToggleGroup
          aria-label="阴影范围"
          className="w-full xl:order-7 xl:col-span-2"
          onValueChange={(value) => {
            const scope = SHADOW_SCOPES.find((one) => one === value);
            if (scope !== undefined) set({ shadowScope: scope });
          }}
          type="single"
          value={composition.shadowScope}
          variant="outline"
        >
          {SHADOW_SCOPES.map((scope) => (
            <ToggleGroupItem className="touch-target flex-1 xl:h-11" key={scope} value={scope}>
              {SHADOW_LABELS[scope]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Field
          className="xl:order-8 xl:col-span-2 xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2"
          htmlFor="cover-shadow-color"
          label="阴影颜色"
        >
          <input
            className="cover-field touch-target h-11 w-full"
            id="cover-shadow-color"
            onChange={(event) => set({ shadowColor: event.currentTarget.value })}
            type="color"
            value={composition.shadowColor}
          />
        </Field>
      </div>
    </>
  );

  const exportFields = (
    <>
      {/* Laid out with Tailwind utilities rather than the outgoing library's
                `Stack` and `Flex`, so that nothing in this section comes from the
                layer it is leaving.

                `gap-6` rather than a tighter rhythm, and it is arithmetic rather
                than taste: every control here carries `.touch-target`, whose overlay
                is centred and 46px on both axes (44 plus the two pixels #91's
                whole-pixel sampling needs). An overlay reaches
                `(46 - box) / 2` beyond its own box, so two neighbours must be at
                least the sum of their two overhangs apart or one eats the other's
                outer sample points and the walk — which requires *both* sides —
                reports the smaller of the two. The demanding pair here is the 18px
                switch and the 36px ratio row: 13.8 + 5 = 18.8px, measured at 16px
                gaps as `hit-testable 45x37`, which is a failure this Instrument
                exists to report rather than a number to explain away. */}
      <div
        className="cover-panel-export flex flex-col gap-6 xl:gap-1"
        data-layer="primitive"
        data-slot="cover-panel-export"
      >
        <div className="flex flex-col gap-2 xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2">
          <Label className="xl:text-xs" htmlFor="cover-filename">
            文件名
          </Label>
          {/* `h-11` (44px) rather than the registry's `h-9`: an `<input>` is a
                    replaced element, so it paints no `::after` at all — the class
                    below is then only the Instrument's way of seeing this control,
                    and the 44px has to come from the layout. Measured: with the
                    registry's 36px the hit area read 35, whatever the pseudo-element
                    declared. */}
          <Input
            className="touch-target h-11"
            id="cover-filename"
            onChange={(event) => set({ filename: event.currentTarget.value })}
            placeholder="默认按比例与文字生成"
            value={composition.filename}
          />
        </div>
        {/* Radix's `Switch` is a real `<button role="switch">`, so the hit-area
                  class sits on the element that owns the click — the trap this repo
                  paid for once is a switch whose toggle lives on an inner input under
                  a wrapper that handles nothing, and there is no such wrapper here. */}
        <div className="flex items-center gap-2 xl:min-h-11">
          <PrimitiveSwitch
            checked={composition.transparent}
            className="touch-target"
            id="cover-transparent"
            onCheckedChange={(transparent) => set({ transparent })}
          />
          <Label htmlFor="cover-transparent">背景透明（仅 PNG）</Label>
        </div>
        {/* The ratio row had no accessible name on the outgoing layer either —
                  a `SegmentedControl` is a group, and a group without a name is read
                  as one; naming it is a repair, not a regression. */}
        <ToggleGroup
          aria-label="比例"
          className="w-full"
          onValueChange={(ratioId) => {
            if (ratioId !== "") set({ ratioId });
          }}
          type="single"
          value={composition.ratioId}
          variant="outline"
        >
          {ratios.map((one) => (
            <ToggleGroupItem className="touch-target flex-1 xl:h-11" key={one.key} value={one.key}>
              {one.key}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-col gap-2 xl:grid xl:grid-cols-[56px_1fr] xl:items-center xl:gap-2">
          <span className="text-sm leading-none font-medium xl:text-xs" id="cover-scale-label">
            导出缩放
          </span>
          <ToggleGroup
            aria-labelledby="cover-scale-label"
            className="w-full"
            onValueChange={(value) => {
              const scale = EXPORT_SCALES.find((one) => String(one) === value);
              if (scale !== undefined) set({ exportScale: scale });
            }}
            type="single"
            value={String(composition.exportScale)}
            variant="outline"
          >
            {EXPORT_SCALES.map((scale) => (
              <ToggleGroupItem
                className="touch-target flex-1 xl:h-11"
                key={scale}
                value={String(scale)}
              >
                {scale}x
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {/* The outgoing layer's `loading` showed a spinner and set `disabled`.
                  The incoming layer's `Button` has no such prop, so the disabled look
                  is what says "working" — recorded in the round rather than papered
                  over with a second animation this site's motion rules would then owe
                  a reason for. */}
        <PrimitiveButton
          className="touch-target xl:h-11"
          disabled={exporting}
          onClick={exportCover}
        >
          下载 {composition.ratioId}
          {composition.exportScale > 1 ? ` @${composition.exportScale}x` : ""}
        </PrimitiveButton>
      </div>
    </>
  );

  const previewPane = (
    <div
      ref={wrapperRef}
      className="cover-preview-pane relative w-full overflow-hidden rounded-md border border-border bg-white"
      data-slot="cover-preview-pane"
      style={{ "--cover-aspect": aspect, aspectRatio: aspect }}
    >
      {/* The composition is a fixed 1280×720 box, so it sits out of the
              layout flow: a `w-full` pane whose child is 1280px wide has an
              intrinsic width of 1280, and any slip in the breakpoints above it
              used to let that inflate the column and draw the preview at 1:1
              (#80). The pane's height comes from its own aspect ratio. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: ratio.width,
          height: ratio.height,
          transform: `scale(${fit})`,
          transformOrigin: "top left",
        }}
      >
        <CompositionCanvas composition={composition} iconSet={iconSet} />
      </div>
      <span
        className="absolute top-2 left-2 rounded-sm bg-card px-2 py-0.5 text-sm text-muted-foreground"
        aria-hidden
      >
        {composition.ratioId} · {pixelCaption(composition.ratioId)}
      </span>
    </div>
  );

  const exportInstance = (
    <>
      {/* The export instance: the same composition at full size, off screen. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: -100000,
          top: 0,
          width: 0,
          height: 0,
          overflow: "hidden",
        }}
      >
        <div
          ref={exportRef}
          style={{
            width: ratio.width,
            height: ratio.height,
            background: "#ffffff",
          }}
        >
          <CompositionCanvas composition={composition} iconSet={iconSet} />
        </div>
      </div>
    </>
  );

  if (desktopWorkbench) {
    return (
      <div className="mt-10 -mb-10 flex flex-1 flex-col gap-8 sm:mt-12 sm:-mb-16 [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0">
        <div
          className="flex flex-1 flex-col [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0"
          data-slot="cover-workbench"
        >
          <MediaWorkbench
            centre={
              <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-slot="cover-canvas-column">
                <div
                  className="media-fit flex min-h-0 flex-1 items-center justify-center xl:px-2 xl:py-2"
                  data-slot="cover-canvas-fit"
                >
                  <div className="media-fitted w-full" style={{ "--media-aspect": aspect }}>
                    {previewPane}
                  </div>
                </div>
              </div>
            }
            left={
              <div className="flex min-h-0 flex-1 flex-col gap-1">
                <h2 className="text-base leading-none font-semibold" id="cover-content-heading">
                  内容
                </h2>
                {contentFields}
              </div>
            }
            railClassName="xl:w-[288px]"
            right={
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <section aria-labelledby="cover-style-heading" className="flex flex-col gap-2">
                  <h2 className="text-base leading-none font-semibold" id="cover-style-heading">
                    样式
                  </h2>
                  {styleFields}
                </section>
                <section aria-labelledby="cover-export-heading" className="flex flex-col gap-2">
                  <h2 className="text-base leading-none font-semibold" id="cover-export-heading">
                    导出
                  </h2>
                  {exportFields}
                </section>
              </div>
            }
          />
        </div>
        {exportInstance}
      </div>
    );
  }

  return (
    /* The two columns. This was the outgoing layer's `Flex`, and its three props
       become three utilities: `gap="lg"` is this site's 20px (Mantine's `lg` is
       `1.25rem`, which is not Tailwind's `lg` either), the direction flips at 768,
       and the cross-axis alignment is `stretch` below that and `flex-start` above it.

       The flip point is Tailwind's `md` (48rem) and not its `sm` (40rem), which is
       the band this tool shipped broken (#80): the outgoing layer's `sm` is 48em,
       the same 768 as the order swap below, and `sm:flex-row` would have flipped the
       columns 128 pixels earlier, splitting the layout from the swap. */
    <div className="flex flex-col gap-5 md:flex-row md:items-start">
      {/* The configuration column: `order` swaps it under the canvas on a narrow
          screen without a second tree, and both halves of the layout flip at 768
          (`md:`), not at Tailwind's 640 `sm:`
          (`apps/web/docs/design/layout.md`). */}
      <div
        className="cover-editor-column order-2 w-full md:order-1 md:w-[320px]"
        data-slot="cover-editor-column"
      >
        {/* Below 1280px the three sections are a tab row, with the unpicked panels
            unmounted rather than hidden; from 1280px up the workbench shows all
            three (`apps/web/src/tools/cover-generator/rules.md`). */}
        <Tabs
          className="cover-tabs"
          data-slot="cover-tabs"
          defaultValue="content"
          style={{ "--cover-preview-height": `${paneHeight}px` }}
        >
          {/* `variant="line"` rather than the registry's default: a filled pill and a
              resting shadow are a position this site has taken
              (`apps/web/docs/design/colour.md`); `line` draws a 2px bar in the
              foreground colour. */}
          {/* `h-auto` because the registry's list is a fixed `h-9` (36px) while this
              site's tabs owe a finger 46px: without it the tabs would draw outside
              the row that is supposed to be their background. The class is written
              with the same variant the registry's height carries — the variant
              prefix is part of the utility's identity, so a bare `h-auto` would sit
              beside `h-9` rather than replace it, and `cn` is what makes it a
              replacement. */}
          <TabsList
            className="w-full group-data-[orientation=horizontal]/tabs:h-auto"
            data-slot="cover-tab-row"
            variant="line"
          >
            <TabsTrigger className="touch-target" data-slot="cover-tab" value="content">
              内容
            </TabsTrigger>
            <TabsTrigger className="touch-target" data-slot="cover-tab" value="style">
              样式
            </TabsTrigger>
            <TabsTrigger className="touch-target" data-slot="cover-tab" value="export">
              导出
            </TabsTrigger>
          </TabsList>

          <TabsContent value="content">{contentFields}</TabsContent>

          <TabsContent value="style">{styleFields}</TabsContent>

          <TabsContent value="export">{exportFields}</TabsContent>
        </Tabs>
      </div>

      {/* The canvas column is the sticky element itself: a sticky box travels only
          inside its own containing block, and this column's parent spans both
          columns (`apps/web/src/tools/cover-generator/rules.md`). */}
      <div
        className="cover-canvas-column sticky top-4 z-[2] order-1 min-w-0 flex-1 md:order-2"
        data-slot="cover-canvas-column"
      >
        {/* The preview: the full-size composition, scaled to fit the pane. The
            badge and the pixel caption sit here, not in the export. */}
        {previewPane}
      </div>

      {exportInstance}
    </div>
  );
}

/** A library icon as a small inline SVG, for a result row. */
function IconGlyph({
  body,
  height,
  size,
  width,
}: {
  body: string;
  height: number;
  size: number;
  width: number;
}) {
  return (
    <svg
      aria-hidden
      // The size is a class rather than the attributes alone: the incoming layer's
      // `Button` sets every `svg` it did not get a `size-*` class on to `size-4`, and
      // the selector skips the ones that have one — so this is what makes the
      // attribute and the drawing agree at the 18px the row has always used.
      className="size-[18px]"
      dangerouslySetInnerHTML={{ __html: body }}
      fill="none"
      height={size}
      stroke="currentColor"
      strokeWidth={2}
      viewBox={`0 0 ${width} ${height}`}
      width={size}
    />
  );
}

/** The shadow scopes, in the order the control shows them. */
const SHADOW_SCOPES: ShadowScope[] = ["all", "text", "icon", "none"];
const SHADOW_LABELS: Record<ShadowScope, string> = {
  all: "全部",
  text: "文字",
  icon: "图标",
  none: "无",
};
