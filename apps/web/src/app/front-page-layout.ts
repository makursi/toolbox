import type { EditorialVariant } from "@/components/editorial-card/editorial-card";

type Placement = {
  variant: EditorialVariant;
  desktop: number;
  tablet: number;
  imagePosition?: string;
};

export const frontPageLayout: Readonly<Record<string, Placement>> = {
  "image-converter": { variant: "lead", desktop: 8, tablet: 6 },
  "cover-generator": { variant: "feature", desktop: 4, tablet: 3, imagePosition: "65% 50%" },
  "image-cropper": { variant: "portrait", desktop: 3, tablet: 3, imagePosition: "52% 50%" },
  "image-to-pdf": { variant: "square", desktop: 3, tablet: 3 },
  "rich-text-editor": { variant: "compact", desktop: 6, tablet: 3 },
};

export const defaultPlacement: Placement = { variant: "feature", desktop: 4, tablet: 3 };
