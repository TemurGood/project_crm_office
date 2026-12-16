"use client";

import { motion, useReducedMotion } from "motion/react";

export function ReportForm({
  from,
  to,
  error,
  copy,
}: {
  from: string;
  to: string;
  error: string | null;
  copy: { from: string; to: string; download: string; lead: string };
}) {
  const reduce = useReducedMotion();

  return (
    <motion.form
      action="/reports/file"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-xl rounded-[1.75rem] border border-line bg-card p-6"
    >
      <p className="text-sm text-ink/70">{copy.lead}</p>
      <div className="mt-4 flex flex-wrap gap-4">
        <label className="text-sm">
          <span className="text-ink/60">{copy.from}</span>
          <input
            type="date"
            name="from"
            required
            defaultValue={from}
            className="mt-1 block rounded-2xl border border-line bg-white px-3 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="text-ink/60">{copy.to}</span>
          <input
            type="date"
            name="to"
            required
            defaultValue={to}
            className="mt-1 block rounded-2xl border border-line bg-white px-3 py-2"
          />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-persimmon">{error}</p> : null}
      <button type="submit" className="mt-5 rounded-full bg-moss-deep px-5 py-2.5 text-sm text-paper">
        {copy.download}
      </button>
    </motion.form>
  );
}
