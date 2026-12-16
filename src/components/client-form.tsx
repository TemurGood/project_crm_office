"use client";

import { useActionState, useState } from "react";

import { addClient, type WorkFormState } from "@/actions/work";
import { CityMap } from "@/components/city-map";

export type ClientFormCopy = {
  name: string;
  phone: string;
  address: string;
  mapHint: string;
  save: string;
  saving: string;
  invalid: string;
  forbidden: string;
};

export function ClientForm({ copy }: { copy: ClientFormCopy }) {
  const [state, action, pending] = useActionState<WorkFormState, FormData>(addClient, null);
  const [point, setPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const message =
    state?.error === "forbidden" ? copy.forbidden : state?.error ? copy.invalid : null;

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <div className="space-y-4 rounded-[1.75rem] border border-line bg-card p-5">
        <label className="block text-sm">
          <span className="text-ink/70">{copy.name}</span>
          <input name="name" required className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3" />
        </label>
        <label className="block text-sm">
          <span className="text-ink/70">{copy.phone}</span>
          <input
            name="phone"
            required
            placeholder="+998 90 000 00 00"
            className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
          />
        </label>
        <label className="block text-sm">
          <span className="text-ink/70">{copy.address}</span>
          <input name="address" required className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3" />
        </label>
        <input type="hidden" name="latitude" value={point?.latitude ?? ""} />
        <input type="hidden" name="longitude" value={point?.longitude ?? ""} />
        <p className="text-sm text-ink/60">{copy.mapHint}</p>
        {message ? (
          <p role="alert" className="text-sm text-persimmon">
            {message}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-moss-deep px-5 py-2.5 text-paper disabled:opacity-60"
        >
          {pending ? copy.saving : copy.save}
        </button>
      </div>
      <CityMap
        pick
        pins={
          point
            ? [{ id: "picked", latitude: point.latitude, longitude: point.longitude, title: copy.address, detail: "" }]
            : []
        }
        onPick={(latitude, longitude) => setPoint({ latitude, longitude })}
      />
    </form>
  );
}
