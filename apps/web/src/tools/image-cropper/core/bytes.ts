/** The eight bytes every PNG begins with. */
export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

/**
 * `length` bytes at `offset` as a string, one character per byte, or `null`
 * when the array stops before the run does.
 */
export function ascii(bytes: Uint8Array, offset: number, length: number): string | null {
  if (offset + length > bytes.byteLength) return null;

  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

/** Whether the bytes begin with every value in `signature`. */
export function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}
