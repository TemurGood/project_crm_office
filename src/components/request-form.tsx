"use client";

import { useActionState } from "react";

import { addRequest, type WorkFormState } from "@/actions/work";
import type { ClientRow, PersonOption } from "@/lib/public-types";

export type RequestFormCopy = {
  client: string;
  description: string;
  due: string;
  assignee: string;
  nobody: string;
  save: string;
  saving: string;
  invalid: string;
  forbidden: string;
};

export function RequestForm({
  clients,
  people,
  copy,
}: {
  clients: ClientRow[];
  people: PersonOption[];
  copy: RequestFormCopy;
}) {
  const [state, action, pending] = useActionState<WorkFormState, FormData>(addRequest, null);
  const message =
    state?.error === "forbidden" ? copy.forbidden : state?.error ? copy.invalid : null;

  return (
    <form action={action} className="max-w-xl space-y-4 rounded-[1.75rem] border border-line bg-card p-5">
      <label className="block text-sm">
        <span className="text-ink/70">{copy.client}</span>
        <select name="clientId" required className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3">
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="text-ink/70">{copy.description}</span>
        <textarea
          name="description"
          required
          minLength={8}
          rows={4}
          className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
        />
      </label>
      <label className="block text-sm">
        <span className="text-ink/70">{copy.due}</span>
        <input name="dueOn" type="date" required className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3" />
      </label>
      <label className="block text-sm">
        <span className="text-ink/70">{copy.assignee}</span>
        <select name="assigneeId" defaultValue="" className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3">
          <option value="">{copy.nobody}</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.fullName}
            </option>
          ))}
        </select>
      </label>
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
    </form>
  );
}
