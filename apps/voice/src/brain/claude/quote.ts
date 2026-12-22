/** Puts someone else's words inside tags in a prompt. Without angle brackets they can't close the tag early. */
export const quote = (words: string): string => words.replace(/[<>]/g, " ");
