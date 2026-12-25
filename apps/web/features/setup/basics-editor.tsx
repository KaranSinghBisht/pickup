"use client";

import { COUNTRIES, type BusinessProfile, type Country } from "@pickup/core";
import { Field } from "./form-parts";
import { REGIONS, zonesFor } from "./regions";

export type Problems = Partial<Record<string, string>>;

interface BasicsEditorProps {
  profile: BusinessProfile;
  problems: Problems;
  onChange(change: Partial<BusinessProfile>): void;
}

const TEXT_FIELDS = [
  { key: "name", label: "Business name", max: 80 },
  { key: "ownerName", label: "Your name", max: 60 },
  { key: "trade", label: "What you do", max: 80 },
  { key: "area", label: "Where you work", max: 120 },
] as const;

export function BasicsEditor({ profile, problems, onChange }: BasicsEditorProps) {
  function changeCountry(country: Country) {
    const { currency, timezone } = REGIONS[country];
    onChange({ country, currency, timezone });
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {TEXT_FIELDS.map(({ key, label, max }) => (
        <Field key={key} label={label} problem={problems[key]}>
          {(props) => <input {...props} className="field" maxLength={max} value={profile[key]} onChange={(event) => onChange({ [key]: event.target.value })} />}
        </Field>
      ))}
      <Field label="Country" hint={`Prices in ${profile.currency}`}>
        {(props) => (
          <select {...props} className="field" value={profile.country} onChange={(event) => changeCountry(event.target.value as Country)}>
            {COUNTRIES.map((code) => <option key={code} value={code}>{REGIONS[code].label}</option>)}
          </select>
        )}
      </Field>
      <Field label="Time zone" hint="Visits and callbacks are said in this clock." problem={problems.timezone}>
        {(props) => (
          <select {...props} className="field" value={profile.timezone} onChange={(event) => onChange({ timezone: event.target.value })}>
            {zonesFor(profile.country, profile.timezone).map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        )}
      </Field>
    </div>
  );
}
