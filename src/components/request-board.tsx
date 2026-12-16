"use client";

import { useActionState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { setAssignee, setRequestStatus, type WorkFormState } from "@/actions/work";
import { requestStatuses, type PersonOption, type RequestRow, type RequestStatus } from "@/lib/public-types";

export type RequestCopy = {
  client: string;
  description: string;
  due: string;
  assignee: string;
  nobody: string;
  assign: string;
  saving: string;
  status: string;
  empty: string;
  invalid: string;
  forbidden: string;
  needsAssignee: string;
  statuses: Record<RequestStatus, string>;
};

function errorText(state: WorkFormState, copy: RequestCopy) {
  if (!state) return null;
  if (state.error === "forbidden") return copy.forbidden;
  if (state.error === "needs_assignee") return copy.needsAssignee;
  return copy.invalid;
}

function AssignForm({
  request,
  people,
  copy,
}: {
  request: RequestRow;
  people: PersonOption[];
  copy: RequestCopy;
}) {
  const [state, action, pending] = useActionState<WorkFormState, FormData>(setAssignee, null);

  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="requestId" value={request.id} />
      <label className="text-sm">
        <span className="text-ink/70">{copy.assignee}</span>
        <select
          name="assigneeId"
          defaultValue={request.assigneeId ?? ""}
          className="mt-2 block rounded-2xl border border-line bg-white px-4 py-2"
        >
          <option value="">{copy.nobody}</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.fullName}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-moss-deep px-4 py-2 text-sm text-paper disabled:opacity-60"
      >
        {pending ? copy.saving : copy.assign}
      </button>
      {errorText(state, copy) ? <p className="text-sm text-persimmon">{errorText(state, copy)}</p> : null}
    </form>
  );
}

function StatusForm({ request, copy }: { request: RequestRow; copy: RequestCopy }) {
  const [state, action, pending] = useActionState<WorkFormState, FormData>(setRequestStatus, null);

  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="requestId" value={request.id} />
      <label className="text-sm">
        <span className="text-ink/70">{copy.status}</span>
        <select
          name="status"
          defaultValue={request.status}
          disabled={pending}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className="mt-2 block rounded-2xl border border-line bg-white px-4 py-2"
        >
          {requestStatuses.map((status) => (
            <option key={status} value={status}>
              {copy.statuses[status]}
            </option>
          ))}
        </select>
      </label>
      {errorText(state, copy) ? <p className="mt-2 text-sm text-persimmon">{errorText(state, copy)}</p> : null}
    </form>
  );
}

export function RequestBoard({
  items,
  people,
  isAdmin,
  copy,
}: {
  items: RequestRow[];
  people: PersonOption[];
  isAdmin: boolean;
  copy: RequestCopy;
}) {
  const reduce = useReducedMotion();

  if (items.length === 0) {
    return <p className="text-ink/60">{copy.empty}</p>;
  }

  return (
    <motion.ul
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3"
    >
      {items.map((request) => (
        <li key={request.id} className="rounded-[1.75rem] border border-line bg-card px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl">{request.clientName}</h2>
              <p className="mt-1 max-w-2xl text-ink/80">{request.description}</p>
              <p className="mt-2 text-sm text-ink/60">
                {copy.due}: {request.dueOn}
                {" · "}
                {copy.assignee}: {request.assigneeName ?? copy.nobody}
              </p>
              <p className="mt-1 text-sm text-ink/60">{request.address}</p>
            </div>
            <span className="rounded-full bg-moss/10 px-3 py-1 text-sm text-moss">
              {copy.statuses[request.status]}
            </span>
          </div>
          {isAdmin ? (
            <>
              <StatusForm key={`${request.id}-${request.status}`} request={request} copy={copy} />
              <AssignForm key={`${request.id}-${request.assigneeId ?? "none"}`} request={request} people={people} copy={copy} />
            </>
          ) : null}
        </li>
      ))}
    </motion.ul>
  );
}
