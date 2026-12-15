/**
 * The fonts' pure rules: the case-insensitive substring match that filters the
 * Local Font Access list, and the quoted CSS value a family is written as.
 */

/** An uploaded face the page holds: its internal family and the bytes as a data: URL. */
export type UploadedFont = {
  family: string;
  dataUrl: string;
};

/** Lowercase once, so a query and a family compare on equal footing. */
function canonical(text: string): string {
  return text.toLowerCase();
}

/** Case-insensitive: does `family` contain `query` as a substring? */
export function matchesFont(family: string, query: string): boolean {
  return canonical(family).includes(canonical(query.trim()));
}

/**
 * A family as a CSS `font-family` value: always double-quoted, with backslashes,
 * double quotes and control characters escaped; an empty or absent family yields
 * `undefined` so no declaration is emitted.
 */
export function fontFamilyValue(family: string | null): string | undefined {
  if (family === null || family === "") return undefined;
  let quoted = '"';
  for (const character of family) {
    const code = character.codePointAt(0) ?? 0;
    if (character === "\\" || character === '"') {
      quoted += `\\${character}`;
    } else if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      quoted += `\\${code.toString(16)} `;
    } else {
      quoted += character;
    }
  }
  return `${quoted}"`;
}
