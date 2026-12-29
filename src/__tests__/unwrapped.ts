/** Screen source with the translation calls taken off, for tests that read the source for its English words. */
export const plain = (s: string): string => s
  .replace(/=\{(?:t|tr|tx)\(("(?:[^"\\]|\\.)*")\)\}/g, "=$1")
  .replace(/\{(?:t|tr|tx)\("((?:[^"\\]|\\.)*)"\)\}/g, "$1")
  .replace(/\b(?:t|tr|tx)\(("(?:[^"\\]|\\.)*")\)/g, "$1")
  .replace(/\{" "\}/g, " ");
