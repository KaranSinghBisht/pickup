"use client";

import { BusinessProfile, COUNTRIES, type Country } from "@pickup/core";
import { useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { messageOf } from "@/lib/client-api";
import { Field, TextList } from "./form-parts";
import { LanguagesEditor } from "./languages-editor";
import { REGIONS } from "./regions";
import { ServicesEditor } from "./services-editor";

interface BusinessFormProps {
  initial: BusinessProfile;
  submitLabel: string;
  busyLabel: string;
  onSave(profile: BusinessProfile): Promise<void>;
}

type Problems = Partial<Record<string, string>>;

const REQUIRED: Record<string, string> = {
  name: "Add your business name. Callers hear it first.",
  ownerName: "Add your name, so callers know who will ring them.",
  trade: "Say what kind of work you do.",
};

function withoutBlanks(profile: BusinessProfile): BusinessProfile {
  return {
    ...profile,
    services: profile.services.filter((service) => service.name.trim()),
    questions: profile.questions.filter((question) => question.trim()),
    notes: profile.notes.filter((note) => note.trim()),
  };
}

export function BusinessForm({ initial, submitLabel, busyLabel, onSave }: BusinessFormProps) {
  const [profile, setProfile] = useState(initial);
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const change = (update: Partial<BusinessProfile>) => setProfile((current) => ({ ...current, ...update }));

  function changeCountry(country: Country) {
    const { currency, timezone } = REGIONS[country];
    change({ country, currency, timezone });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = BusinessProfile.safeParse(withoutBlanks(profile));
    if (!parsed.success) {
      const found = parsed.error.issues.map(({ path, message }) => [String(path[0]), REQUIRED[String(path[0])] ?? message]);
      setProblems(Object.fromEntries(found));
      setFailure("Something needs fixing before this can be saved. Look for the notes in red.");
      return;
    }
    setProblems({});
    setFailure(null);
    setSaving(true);
    try {
      await onSave(parsed.data);
    } catch (error) {
      setFailure(messageOf(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Business name" problem={problems.name}>
          {(props) => <input {...props} className="field" maxLength={80} value={profile.name} onChange={(event) => change({ name: event.target.value })} />}
        </Field>
        <Field label="Your name" problem={problems.ownerName}>
          {(props) => <input {...props} className="field" maxLength={60} value={profile.ownerName} onChange={(event) => change({ ownerName: event.target.value })} />}
        </Field>
        <Field label="What you do" problem={problems.trade}>
          {(props) => <input {...props} className="field" maxLength={80} value={profile.trade} onChange={(event) => change({ trade: event.target.value })} />}
        </Field>
        <Field label="Where you work">
          {(props) => <input {...props} className="field" maxLength={120} value={profile.area} onChange={(event) => change({ area: event.target.value })} />}
        </Field>
        <Field label="Hours">
          {(props) => <input {...props} className="field" maxLength={160} value={profile.hours} placeholder="Mon to Sat, 9 AM to 6 PM" onChange={(event) => change({ hours: event.target.value })} />}
        </Field>
        <Field label="Country" hint={`Prices in ${profile.currency}`}>
          {(props) => (
            <select {...props} className="field" value={profile.country} onChange={(event) => changeCountry(event.target.value as Country)}>
              {COUNTRIES.map((code) => <option key={code} value={code}>{REGIONS[code].label}</option>)}
            </select>
          )}
        </Field>
      </div>
      <ServicesEditor services={profile.services} currency={profile.currency} onChange={(services) => change({ services })} />
      <TextList legend="What to ask every caller" addLabel="Add a question" itemLabel="Question" values={profile.questions} max={8} onChange={(questions) => change({ questions })} />
      <TextList
        legend="Anything else callers can be told" hint="Parking, payment methods, areas you don't cover."
        addLabel="Add a fact" itemLabel="Fact" values={profile.notes} max={12} onChange={(notes) => change({ notes })}
      />
      <LanguagesEditor profile={profile} onChange={change} />
      {failure && <Problem>{failure}</Problem>}
      <Button type="submit" className="min-h-12 w-full text-lg sm:w-auto" disabled={saving}>{saving ? busyLabel : submitLabel}</Button>
    </form>
  );
}
