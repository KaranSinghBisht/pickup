import type Anthropic from "@anthropic-ai/sdk";
import { LANGUAGES, type LanguageCode, type Turn } from "@pickup/core";

const languageNote = (lang: LanguageCode): Anthropic.MessageParam => ({
  role: "system",
  content: `The caller is speaking ${LANGUAGES[lang].label} now. Reply in ${LANGUAGES[lang].label}.`,
});

/**
 * Turns the transcript into messages that only ever grow, so the cached prefix
 * stays valid. A change of language is added as a system message after the
 * caller's turn; it must be last or come right before an assistant turn.
 */
export function toMessages(history: readonly Turn[], openingLanguage: LanguageCode): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: "(The call connects.)" }];
  let noted = openingLanguage;
  const turns = history.filter((turn) => turn.text.trim() !== "");
  turns.forEach((turn, index) => {
    messages.push({ role: turn.who === "caller" ? "user" : "assistant", content: turn.text });
    const canNote = turns[index + 1]?.who !== "caller";
    if (turn.who === "caller" && turn.lang !== noted && canNote) {
      messages.push(languageNote(turn.lang));
      noted = turn.lang;
    }
  });
  return messages;
}
