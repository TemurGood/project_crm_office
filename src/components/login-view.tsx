"use client";

import { useActionState, type MouseEvent } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import { login, type LoginState } from "@/actions/auth";

const DESKS = [
  { n: "1", x: "12%", y: "18%" },
  { n: "2", x: "40%", y: "18%" },
  { n: "3", x: "68%", y: "18%" },
  { n: "4", x: "12%", y: "58%" },
  { n: "5", x: "40%", y: "58%" },
  { n: "6", x: "68%", y: "58%" },
];

export type LoginCopy = {
  kicker: string;
  title: string;
  lead: string;
  login: string;
  password: string;
  submit: string;
  pending: string;
  error: string;
};

export function LoginView({ copy }: { copy: LoginCopy }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  const reduce = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 70, damping: 18 });
  const sy = useSpring(py, { stiffness: 70, damping: 18 });
  const planShift = useMotionTemplate`translate3d(${reduce ? 0 : sx}px, ${reduce ? 0 : sy}px, 0)`;

  function onMove(event: MouseEvent<HTMLElement>) {
    if (reduce) return;
    const rect = event.currentTarget.getBoundingClientRect();
    px.set(((event.clientX - rect.left) / rect.width - 0.5) * 28);
    py.set(((event.clientY - rect.top) / rect.height - 0.5) * 20);
  }

  return (
    <main
      className="relative grid min-h-dvh overflow-hidden lg:grid-cols-[1.15fr_0.85fr]"
      onMouseMove={onMove}
    >
      <section className="relative flex flex-col justify-between px-6 py-8 sm:px-12 sm:py-12">
        <p className="text-sm tracking-[0.22em] text-moss uppercase">{copy.kicker}</p>
        <div className="relative my-10 min-h-80">
          <motion.div style={{ transform: planShift }} className="absolute inset-0">
            <div className="absolute top-6 left-0 h-72 w-full max-w-md rounded-[2rem] border border-line bg-moss-deep/95 shadow-[0_30px_80px_rgb(14_59_52_/_0.25)]">
              <div className="absolute top-4 right-6 h-8 w-16 rounded-b-xl bg-paper/90" />
              {DESKS.map((desk) => (
                <div
                  key={desk.n}
                  className="absolute h-14 w-20 rounded-xl border border-white/20 bg-white/10"
                  style={{ left: desk.x, top: desk.y }}
                >
                  <span className="absolute right-2 bottom-1 font-display text-xs text-paper/80">{desk.n}</span>
                </div>
              ))}
            </div>
          </motion.div>
          <h1 className="font-display relative z-10 pt-24 text-6xl leading-none text-ink sm:text-8xl">
            {copy.title}
          </h1>
        </div>
        <p className="max-w-sm text-lg text-ink/75">{copy.lead}</p>
      </section>

      <section className="flex items-center px-6 py-10 sm:px-12">
        <motion.form
          action={action}
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="w-full max-w-md rounded-[2rem] border border-line bg-card p-8 shadow-[0_20px_50px_rgb(20_34_28_/_0.06)]"
        >
          <label className="block text-sm text-ink/70" htmlFor="login">
            {copy.login}
          </label>
          <input
            id="login"
            name="login"
            autoComplete="username"
            required
            className="mt-2 mb-5 w-full rounded-2xl border border-line bg-white px-4 py-3"
          />
          <label className="block text-sm text-ink/70" htmlFor="password">
            {copy.password}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="mt-2 mb-6 w-full rounded-2xl border border-line bg-white px-4 py-3"
          />
          {state?.error ? (
            <p role="alert" className="mb-4 text-sm text-persimmon">
              {copy.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-full bg-persimmon px-5 py-3 text-white transition hover:bg-persimmon/90 disabled:opacity-60"
          >
            {pending ? copy.pending : copy.submit}
          </button>
        </motion.form>
      </section>
    </main>
  );
}
