"use client";

import type { Business, BusinessProfile } from "@pickup/core";
import { useState } from "react";
import { updateBusiness } from "@/lib/client-api";
import { BusinessForm } from "./business-form";

export function EditBusiness({ business }: { business: Business }) {
  const [savedAt, setSavedAt] = useState<string | null>(null);
  async function save(profile: BusinessProfile) {
    setSavedAt(null);
    const updated = await updateBusiness(business.id, profile);
    setSavedAt(updated.updatedAt);
  }
  return (
    <>
      <BusinessForm initial={business.profile} submitLabel="Save changes" busyLabel="Saving…" onSave={save} />
      <p role="status" className="mt-3 min-h-6 font-medium text-answer">{savedAt && "Saved. The next caller hears the new version."}</p>
    </>
  );
}
