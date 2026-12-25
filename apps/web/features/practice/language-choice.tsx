import { LANGUAGES, type LanguageCode } from "@pickup/core";

interface LanguageChoiceProps {
  legend: string;
  languages: LanguageCode[];
  selected: LanguageCode;
  onSelect(language: LanguageCode): void;
}

export function LanguageChoice({ legend, languages, selected, onSelect }: LanguageChoiceProps) {
  return (
    <fieldset className="mb-3 flex flex-wrap items-center gap-1.5">
      <legend className="float-left mr-3 pt-1 text-sm text-white/85">{legend}</legend>
      {languages.map((code) => (
        <label
          key={code} lang={code}
          className="level inline-flex min-h-9 cursor-pointer items-center rounded-full border-[1.5px] border-white/40 px-4 leading-none font-medium transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-carbon has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white"
        >
          <input type="radio" name="speaking" className="sr-only" checked={selected === code} onChange={() => onSelect(code)} />
          {LANGUAGES[code].native}
        </label>
      ))}
    </fieldset>
  );
}
