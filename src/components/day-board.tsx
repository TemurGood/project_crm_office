"use client";

import { motion, useReducedMotion } from "motion/react";

import { finishWork, markArrival } from "@/actions/attendance";

type Copy = {
  arrive: string;
  finish: string;
  yourDesk: string;
  noDesk: string;
  computer: string;
  arrived: string;
  left: string;
  late: string;
  onTime: string;
  closed: string;
  hint: string;
  missingTitle: string;
  missingEmpty: string;
  tooEarly: string;
  deskPrefix: string;
};

export type DayView = {
  phase: "waiting" | "here" | "done";
  deskLabel: string | null;
  computerLabel: string | null;
  arrived: string | null;
  left: string | null;
  late: boolean;
};

export type MissingView = {
  ready: boolean;
  people: {
    id: string;
    fullName: string;
    jobTitle: string;
    deskLabel: string | null;
    computerLabel: string | null;
  }[];
};

function DeskLine({
  deskLabel,
  computerLabel,
  copy,
}: {
  deskLabel: string | null;
  computerLabel: string | null;
  copy: Copy;
}) {
  if (!deskLabel) return <p className="mt-2 text-lg">{copy.noDesk}</p>;
  return (
    <p className="mt-2 text-lg">
      {copy.deskPrefix} {deskLabel}
      {computerLabel ? <span className="text-ink/60"> · {copy.computer} {computerLabel}</span> : null}
    </p>
  );
}

export function EmployeeDay({ day, copy }: { day: DayView; copy: Copy }) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-md rounded-[1.75rem] border border-line bg-card p-6"
    >
      <p className="text-sm text-ink/60">{copy.yourDesk}</p>
      <DeskLine deskLabel={day.deskLabel} computerLabel={day.computerLabel} copy={copy} />
      {day.phase === "waiting" ? (
        <form action={markArrival} className="mt-6">
          <button type="submit" className="rounded-full bg-moss-deep px-5 py-2.5 text-sm text-paper">
            {copy.arrive}
          </button>
          <p className="mt-3 text-sm text-ink/60">{copy.hint}</p>
        </form>
      ) : (
        <div className="mt-6 space-y-2 text-sm">
          <p>
            {copy.arrived}: {day.arrived}
          </p>
          {day.left ? (
            <p>
              {copy.left}: {day.left}
            </p>
          ) : null}
          <p className={day.late ? "text-persimmon" : "text-moss"}>{day.late ? copy.late : copy.onTime}</p>
          {day.phase === "done" ? <p className="text-ink/60">{copy.closed}</p> : null}
          {day.phase === "here" ? (
            <form action={finishWork} className="pt-3">
              <button type="submit" className="rounded-full bg-persimmon px-5 py-2.5 text-sm text-white">
                {copy.finish}
              </button>
            </form>
          ) : null}
        </div>
      )}
    </motion.section>
  );
}

export function AdminMissing({ report, copy }: { report: MissingView; copy: Copy }) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h2 className="font-display text-2xl">{copy.missingTitle}</h2>
      {!report.ready ? <p className="mt-3 text-sm text-ink/60">{copy.tooEarly}</p> : null}
      {report.ready && report.people.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">{copy.missingEmpty}</p>
      ) : null}
      {report.ready && report.people.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {report.people.map((person) => (
            <li key={person.id} className="rounded-[1.5rem] border border-line bg-card px-5 py-4">
              <p className="font-display text-xl">{person.fullName}</p>
              <p className="mt-1 text-sm text-ink/70">{person.jobTitle}</p>
              <DeskLine deskLabel={person.deskLabel} computerLabel={person.computerLabel} copy={copy} />
            </li>
          ))}
        </ul>
      ) : null}
    </motion.section>
  );
}
