"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import type { OfficeLive, OfficeLivePerson, ZoneKind } from "@/lib/public-types";

type Copy = {
  title: string;
  empty: string;
  deskPrefix: string;
  computer: string;
  noSpot: string;
  lastMark: string;
  generated: string;
  zones: Record<ZoneKind, string>;
};

function spotText(person: OfficeLivePerson, copy: Copy) {
  if (person.spotKind === "zone" && person.zoneKind) return copy.zones[person.zoneKind];
  if (person.spotKind === "desk" && person.deskLabel) {
    const computer = person.computerLabel ? ` · ${copy.computer} ${person.computerLabel}` : "";
    return `${copy.deskPrefix} ${person.deskLabel}${computer}`;
  }
  return copy.noSpot;
}

function GeneratedPlan() {
  return (
    <svg viewBox="0 0 1000 640" className="block h-auto w-full" aria-hidden="true">
      <rect width="1000" height="640" fill="#f4ecdf" />
      <rect x="18" y="18" width="964" height="604" fill="none" stroke="#1c1915" strokeWidth="8" />
      <path d="M250 18 V622 M250 250 H982 M250 470 H760" fill="none" stroke="#1c1915" strokeWidth="4" />
    </svg>
  );
}

export function OfficeMiniMap({ initial, copy }: { initial: OfficeLive; copy: Copy }) {
  const reduce = useReducedMotion();
  const [live, setLive] = useState(initial);

  useEffect(() => {
    let stop = false;

    async function refresh() {
      try {
        const response = await fetch("/home/live", { cache: "no-store" });
        if (!response.ok || stop) return;
        const next = (await response.json()) as OfficeLive;
        if (!stop) setLive(next);
      } catch {
        // The next tick will try again.
      }
    }

    const timer = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mb-8"
    >
      <h2 className="font-display text-2xl">{copy.title}</h2>
      {live.hasImage ? null : <p className="mt-2 text-sm text-ink/60">{copy.generated}</p>}
      <div className="relative mt-3 w-full max-w-xl">
        <div className="overflow-hidden rounded-[1.75rem] border border-line bg-[#efe6d6]">
          {live.hasImage ? (
            // The plan image sets the box. Dots use the same box, in percent.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/office/image?v=${live.updatedAt}`}
              alt=""
              draggable={false}
              className="block h-auto w-full select-none"
            />
          ) : (
            <GeneratedPlan />
          )}
        </div>
        <div className="absolute inset-0">
          {live.people.map((person) => (
            <button
              key={person.id}
              type="button"
              className="group absolute z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
              style={{ left: `${person.x}%`, top: `${person.y}%`, background: person.color }}
              aria-label={person.name}
            >
              <span className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 hidden w-max max-w-56 -translate-x-1/2 rounded-2xl border border-line bg-card px-3 py-2 text-left text-xs text-ink shadow-sm group-hover:block group-focus-visible:block">
                <span className="block font-medium">{person.name}</span>
                <span className="mt-1 block text-ink/70">{spotText(person, copy)}</span>
                <span className="mt-1 block text-ink/70">
                  {copy.lastMark}: {person.markedAt}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {live.people.length === 0 ? <p className="mt-3 text-sm text-ink/60">{copy.empty}</p> : null}
    </motion.section>
  );
}
