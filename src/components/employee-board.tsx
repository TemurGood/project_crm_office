"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { addEmployee, editEmployee, type EmployeeFormState } from "@/actions/employees";
import type { DeskChoice, PublicEmployee } from "@/lib/public-types";

export type EmployeeCopy = {
  name: string;
  job: string;
  login: string;
  desk: string;
  roleAdmin: string;
  roleEmployee: string;
  add: string;
  edit: string;
  save: string;
  saving: string;
  cancel: string;
  password: string;
  passwordHint: string;
  passwordCreate: string;
  noDesk: string;
  deskPrefix: string;
  occupied: string;
  deskTaken: string;
  loginTaken: string;
  invalid: string;
  forbidden: string;
  presenceOff: string;
  presenceIn: string;
  presenceOut: string;
  late: string;
};

function errorText(error: EmployeeFormState, copy: EmployeeCopy) {
  if (!error || !("error" in error)) return null;
  if (error.error === "login_taken") return copy.loginTaken;
  if (error.error === "desk_taken") return copy.deskTaken;
  if (error.error === "forbidden") return copy.forbidden;
  return copy.invalid;
}

function DeskSelect({
  desks,
  currentId,
  copy,
  selected,
}: {
  desks: DeskChoice[];
  currentId?: string;
  copy: EmployeeCopy;
  selected: string | null;
}) {
  return (
    <label className="block text-sm">
      <span className="text-ink/70">{copy.desk}</span>
      <select
        name="deskId"
        defaultValue={selected ?? ""}
        className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
      >
        <option value="">{copy.noDesk}</option>
        {desks.map((desk) => {
          const taken = Boolean(desk.occupantId && desk.occupantId !== currentId);
          return (
            <option key={desk.id} value={desk.id} disabled={taken}>
              {copy.deskPrefix} {desk.label}
              {taken ? ` — ${copy.occupied}, ${desk.occupantName}` : ""}
            </option>
          );
        })}
      </select>
    </label>
  );
}

function Field({
  label,
  name,
  defaultValue,
  autoComplete,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  autoComplete?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="text-ink/70">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        required
        className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
      />
    </label>
  );
}

function CreateForm({ desks, copy }: { desks: DeskChoice[]; copy: EmployeeCopy }) {
  const [state, action, pending] = useActionState<EmployeeFormState, FormData>(addEmployee, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4 rounded-[1.75rem] border border-line bg-card p-5">
      <h2 className="font-display text-xl">{copy.add}</h2>
      <Field label={copy.name} name="fullName" autoComplete="name" />
      <Field label={copy.job} name="jobTitle" autoComplete="organization-title" />
      <Field label={copy.login} name="login" autoComplete="off" />
      <DeskSelect desks={desks} copy={copy} selected={null} />
      <label className="block text-sm">
        <span className="text-ink/70">{copy.password}</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
        />
        <span className="mt-1 block text-xs text-ink/55">{copy.passwordCreate}</span>
      </label>
      {errorText(state, copy) ? (
        <p role="alert" className="text-sm text-persimmon">
          {errorText(state, copy)}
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

function EditForm({
  employee,
  desks,
  copy,
  onClose,
}: {
  employee: PublicEmployee;
  desks: DeskChoice[];
  copy: EmployeeCopy;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<EmployeeFormState, FormData>(editEmployee, null);

  useEffect(() => {
    if (state && "ok" in state) onClose();
  }, [state, onClose]);

  return (
    <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={employee.id} />
      <Field label={copy.name} name="fullName" defaultValue={employee.fullName} />
      <Field label={copy.job} name="jobTitle" defaultValue={employee.jobTitle} />
      <Field label={copy.login} name="login" defaultValue={employee.login} autoComplete="off" />
      <DeskSelect desks={desks} currentId={employee.id} copy={copy} selected={employee.deskId} />
      <label className="block text-sm sm:col-span-2">
        <span className="text-ink/70">{copy.password}</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3"
        />
        <span className="mt-1 block text-xs text-ink/55">{copy.passwordHint}</span>
      </label>
      {errorText(state, copy) ? (
        <p role="alert" className="text-sm text-persimmon sm:col-span-2">
          {errorText(state, copy)}
        </p>
      ) : null}
      <div className="flex gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-moss-deep px-5 py-2.5 text-paper disabled:opacity-60"
        >
          {pending ? copy.saving : copy.save}
        </button>
        <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-ink/70">
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}

function EmployeeCard({
  employee,
  desks,
  copy,
  isAdmin,
}: {
  employee: PublicEmployee;
  desks: DeskChoice[];
  copy: EmployeeCopy;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <li className="rounded-[1.75rem] border border-line bg-card px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl">{employee.fullName}</h2>
            <span className="rounded-full bg-moss/10 px-2 py-0.5 text-xs text-moss">
              {employee.role === "admin" ? copy.roleAdmin : copy.roleEmployee}
            </span>
          </div>
          <p className="mt-1 text-ink/75">{employee.jobTitle}</p>
          <p className="mt-2 text-sm text-ink/60">
            {copy.login}: {employee.login}
            {" · "}
            {copy.desk}: {employee.deskLabel ? `${copy.deskPrefix} ${employee.deskLabel}` : copy.noDesk}
          </p>
          <p className="mt-2 text-sm">
            <span className={employee.presence === "in" ? "text-moss" : employee.presence === "out" ? "text-persimmon" : "text-ink/60"}>
              {employee.presence === "in" ? copy.presenceIn : employee.presence === "out" ? copy.presenceOut : copy.presenceOff}
            </span>
            {employee.late ? <span className="text-persimmon"> · {copy.late}</span> : null}
          </p>
        </div>
        {isAdmin ? (
          <button type="button" onClick={() => setOpen((value) => !value)} className="text-sm text-moss">
            {copy.edit}
          </button>
        ) : null}
      </div>
      {open ? <EditForm employee={employee} desks={desks} copy={copy} onClose={close} /> : null}
    </li>
  );
}

export function EmployeeBoard({
  people,
  desks,
  copy,
  isAdmin,
}: {
  people: PublicEmployee[];
  desks: DeskChoice[];
  copy: EmployeeCopy;
  isAdmin: boolean;
}) {
  const reduce = useReducedMotion();

  return (
    <div className={`grid gap-6 ${isAdmin ? "lg:grid-cols-[320px_1fr]" : ""}`}>
      {isAdmin ? <CreateForm desks={desks} copy={copy} /> : null}
      <motion.ul
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-3"
      >
        {people.map((employee) => (
          <EmployeeCard key={employee.id} employee={employee} desks={desks} copy={copy} isAdmin={isAdmin} />
        ))}
      </motion.ul>
    </div>
  );
}
