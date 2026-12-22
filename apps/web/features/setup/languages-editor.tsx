"use client";

import { LANGUAGE_CODES, LANGUAGES, type BusinessProfile, type LanguageCode } from "@pickup/core";

interface LanguagesEditorProps {
  profile: BusinessProfile;
  onChange(change: Partial<BusinessProfile>): void;
}

export function LanguagesEditor({ profile, onChange }: LanguagesEditorProps) {
  const { languages, ownerLanguage } = profile;
  function toggle(code: LanguageCode) {
    const next = languages.includes(code) ? languages.filter((old) => old !== code) : [...languages, code];
    if (next.length > 0) onChange({ languages: next });
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <fieldset>
        <legend className="mb-1 font-semibold">Answer callers in</legend>
        {LANGUAGE_CODES.map((code) => (
          <label key={code} className="flex min-h-10 items-center gap-2">
            <input type="checkbox" className="size-4 accent-carbon" checked={languages.includes(code)} onChange={() => toggle(code)} />
            <span lang={code}>{LANGUAGES[code].native}</span>
            {languages[0] === code && <span className="text-sm text-ink-soft">opens the call</span>}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-semibold">Write my messages in</legend>
        {LANGUAGE_CODES.map((code) => (
          <label key={code} className="flex min-h-10 items-center gap-2">
            <input type="radio" name="owner-language" className="size-4 accent-carbon" checked={ownerLanguage === code} onChange={() => onChange({ ownerLanguage: code })} />
            <span lang={code}>{LANGUAGES[code].native}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
