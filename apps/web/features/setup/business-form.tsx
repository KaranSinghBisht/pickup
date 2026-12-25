"use client";

import { BusinessProfile } from "@pickup/core";
import { useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { messageOf } from "@/lib/client-api";
import { BasicsEditor, type Problems } from "./basics-editor";
import { CallPreview } from "./call-preview";
import { Field, TextList } from "./form-parts";
import { LanguagesEditor } from "./languages-editor";
import { SectionRow } from "./section-row";
import { ServicesEditor } from "./services-editor";
import { basicsSummary, languagesSummary, listSummary, servicesSummary } from "./summaries";

interface BusinessFormProps {
  initial: BusinessProfile;
  submitLabel: string;
  busyLabel: string;
  onSave(profile: BusinessProfile): Promise<void>;
}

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

function useBusinessForm(initial: BusinessProfile, onSave: BusinessFormProps["onSave"]) {
  const [profile, setProfile] = useState(initial);
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = BusinessProfile.safeParse(withoutBlanks(profile));
    if (!parsed.success) {
      const found = parsed.error.issues.map(({ path, message }) => [String(path[0]), REQUIRED[String(path[0])] ?? message]);
      setProblems(Object.fromEntries(found));
      setFailure("Something needs fixing before this can be saved. Look for the part in red.");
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

  const change = (update: Partial<BusinessProfile>) => setProfile((current) => ({ ...current, ...update }));
  return { profile, problems, failure, saving, change, submit };
}

type Editing = Pick<ReturnType<typeof useBusinessForm>, "profile" | "problems" | "change">;

function Sections({ profile, problems, change }: Editing) {
  const { services, questions, notes, hours, currency } = profile;
  return (
    <div className="border-t border-rule">
      <SectionRow title="Your business" value={basicsSummary(profile)} fields={["name", "ownerName", "trade", "area", "country", "timezone"]} problems={problems}>
        <BasicsEditor profile={profile} problems={problems} onChange={change} />
      </SectionRow>
      <SectionRow title="Prices" value={servicesSummary(profile)} fields={["services"]} problems={problems}>
        <ServicesEditor services={services} currency={currency} onChange={(next) => change({ services: next })} />
      </SectionRow>
      <SectionRow title="Hours" value={hours} fields={["hours"]} problems={problems}>
        <Field label="When you work">
          {(props) => <input {...props} className="field" maxLength={160} value={hours} placeholder="Mon to Sat, 9 AM to 6 PM" onChange={(event) => change({ hours: event.target.value })} />}
        </Field>
      </SectionRow>
      <SectionRow title="Questions" value={listSummary(questions)} fields={["questions"]} problems={problems}>
        <TextList legend="What to ask every caller" addLabel="Add a question" itemLabel="Question" values={questions} max={8} onChange={(next) => change({ questions: next })} />
      </SectionRow>
      <SectionRow title="Languages" value={languagesSummary(profile)} fields={["languages", "ownerLanguage"]} problems={problems}>
        <LanguagesEditor profile={profile} onChange={change} />
      </SectionRow>
      <SectionRow title="Other facts" value={listSummary(notes)} fields={["notes"]} problems={problems}>
        <TextList
          legend="Anything else callers can be told" hint="Parking, payment methods, areas you don't cover."
          addLabel="Add a fact" itemLabel="Fact" values={notes} max={12} onChange={(next) => change({ notes: next })}
        />
      </SectionRow>
    </div>
  );
}

export function BusinessForm({ initial, submitLabel, busyLabel, onSave }: BusinessFormProps) {
  const form = useBusinessForm(initial, onSave);
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.35fr_1fr]">
      <form onSubmit={form.submit} noValidate>
        <Sections profile={form.profile} problems={form.problems} change={form.change} />
        <div className="mt-6 space-y-4">
          {form.failure && <Problem>{form.failure}</Problem>}
          <Button type="submit" className="min-h-12 w-full text-lg sm:w-auto" disabled={form.saving}>{form.saving ? busyLabel : submitLabel}</Button>
        </div>
      </form>
      <CallPreview profile={form.profile} />
    </div>
  );
}
