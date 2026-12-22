import { detectByText } from "../../call/language.js";

const MAX_WORDS = 3;
const set = (words: string) => new Set(words.normalize("NFC").split(" "));

/** Words that can come straight after a name: "Tom here", "Rosa from Austin", "सुनीता है". */
const AFTER_A_NAME = set("here speaking from and calling hai aquí de desde y है हूँ हूं बोल और से");
/** Other words that end a name, or show there wasn't one. */
const NOT_IN_A_NAME = set(
  "i i'm i'll my me we the a an it it's in on at not no but with is to for you your estoy vivo en pero mi el la un una con por que मैं मेरा मेरे में को का की के पर नहीं",
);

const SAYS_NAME = /(?:^|[\s,.;!?।])(?:my name(?: is|'s)|the name(?: is|'s)|me llamo|mi nombre es|मेरा (?:पूरा )?नाम|mera naam)\s+/iu;
/** Too loose to trust unless a capital letter follows: "I'm Tom", but not "I'm late". */
const INTRODUCES = /(?:^|[\s,.;!?।])(?:[Ii]'m|[Ii] am|[Tt]his is|[Ss]oy|[Ll]e habla)\s+(?=\p{Lu})/u;
const HINDI_SPEAKING = /(?:^|[\s,.;!?।])मैं\s+(?=(?:[\p{L}\p{M}]+\s+){1,2}बोल रह[ाी])/u;
const NAME_LEAD_IN = /^(?:it's|it is|i'm|i am|this is|es|soy|मैं)\s+/iu;
const TAIL = /^\s*(?:है|hai|here|speaking|aquí|(?:बोल रह[ाी] )?(?:हूँ|हूं))(?![\p{L}\p{M}])/iu;

interface ReadName {
  name: string;
  /** Where the name stops in the text it was read from. */
  end: number;
  /** The word that ended it, or null when a pause or the end did. */
  next: string | null;
}

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const isOwner = (word: string) => /'s$/iu.test(word); // "Dana's neighbour" isn't Dana.

/** Reads up to three words of a name. With onlyCapitals, a small letter ends it too. */
function readName(text: string, onlyCapitals = false): ReadName {
  const word = /\s*(\p{L}[\p{L}\p{M}'-]*)/uy;
  const words: string[] = [];
  let end = 0;
  for (;;) {
    word.lastIndex = end;
    const found = word.exec(text)?.[1];
    if (!found) return { name: words.join(" "), end, next: null };
    const plain = found.toLowerCase();
    const isPlainWord = onlyCapitals && !/^\p{Lu}/u.test(found);
    if (isOwner(found)) return { name: "", end, next: plain };
    if (words.length === MAX_WORDS || isPlainWord || AFTER_A_NAME.has(plain) || NOT_IN_A_NAME.has(plain)) {
      return { name: words.join(" "), end, next: plain };
    }
    words.push(capitalise(found));
    end = word.lastIndex;
    if (/^[,.;!?।]/u.test(text.slice(end))) return { name: words.join(" "), end, next: null };
  }
}

/** Finds "my name is …" anywhere in what was said, and returns the rest without it. */
export function takeName(text: string): { name: string | null; rest: string } {
  const introduced = INTRODUCES.exec(text);
  const said = SAYS_NAME.exec(text) ?? introduced ?? HINDI_SPEAKING.exec(text);
  if (!said) return { name: null, rest: text };
  const start = said.index + said[0].length;
  const after = text.slice(start);
  const { name, end } = readName(after, said === introduced);
  if (!name) return { name: null, rest: text };
  const before = text.slice(0, said.index);
  const tail = after.slice(end).replace(TAIL, "").replace(/^(?:[\s,.;!।]+|(?:and|y|और)\s)+/iu, "");
  return { name, rest: [before.trim().replace(/[,;]$/u, ""), tail].filter(Boolean).join(", ") };
}

/** Reads a reply to "what's your name?", or null when it plainly isn't one. */
export function nameFromAnswer(answer: string): string | null {
  const text = answer.replace(NAME_LEAD_IN, "");
  const { name, next } = readName(text);
  if (!name || /\d/u.test(text)) return null;
  if (next !== null && !AFTER_A_NAME.has(next)) return null;
  const isSentence = !/\p{Script=Devanagari}/u.test(text) && text.split(/\s+/).length > 2 && detectByText(text) !== null;
  return isSentence ? null : name;
}
