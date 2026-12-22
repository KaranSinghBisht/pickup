"use client";

import type { Service } from "@pickup/core";
import { AddButton, RemoveButton } from "./form-parts";

interface ServicesEditorProps {
  services: Service[];
  currency: string;
  onChange(services: Service[]): void;
}

export function ServicesEditor({ services, currency, onChange }: ServicesEditorProps) {
  const update = (index: number, change: Partial<Service>) =>
    onChange(services.map((service, at) => (at === index ? { ...service, ...change } : service)));
  return (
    <fieldset>
      <legend className="font-semibold">Services and prices</legend>
      <p className="mb-2 text-sm text-ink-soft">
        Callers only ever hear prices you write here. Leave one blank and they're told you'll confirm it.
      </p>
      <ul className="space-y-2">
        {services.map((service, index) => (
          <li key={index} className="grid grid-cols-[1fr_auto] gap-1 sm:grid-cols-[1fr_8rem_9rem_auto]">
            <input
              className="field max-sm:col-start-1" value={service.name} maxLength={80} aria-label={`Service ${index + 1}`} placeholder="Service"
              onChange={(event) => update(index, { name: event.target.value })}
            />
            <div className="max-sm:row-start-1 max-sm:col-start-2 sm:order-last">
              <RemoveButton label={`Remove ${service.name || `service ${index + 1}`}`} onClick={() => onChange(services.filter((_, at) => at !== index))} />
            </div>
            <input
              className="field max-sm:col-span-2" type="number" min={0} step="any" inputMode="decimal" value={service.price ?? ""}
              aria-label={`Price for ${service.name || `service ${index + 1}`} in ${currency}`} placeholder={`Price, ${currency}`}
              onChange={(event) => update(index, { price: event.target.value === "" ? null : Number(event.target.value) })}
            />
            <input
              className="field max-sm:col-span-2" value={service.priceNote} maxLength={60}
              aria-label={`What the price covers for ${service.name || `service ${index + 1}`}`} placeholder="per visit"
              onChange={(event) => update(index, { priceNote: event.target.value })}
            />
          </li>
        ))}
      </ul>
      {services.length < 20 && (
        <AddButton onClick={() => onChange([...services, { name: "", price: null, priceNote: "" }])}>Add a service</AddButton>
      )}
    </fieldset>
  );
}
