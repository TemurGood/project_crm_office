"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { CityMap } from "@/components/city-map";
import type { CityLive, OutingReason } from "@/lib/public-types";

type Copy = {
  empty: string;
  office: string;
  request: string;
  leftAt: string;
  inOffice: string;
  lastPoint: string;
  reasons: Record<OutingReason, string>;
  fieldRequest: string;
};

export function CityLiveMap({ initial, copy }: { initial: CityLive; copy: Copy }) {
  const reduce = useReducedMotion();
  const [live, setLive] = useState(initial);

  useEffect(() => {
    let stop = false;

    async function refresh() {
      try {
        const response = await fetch("/map/live", { cache: "no-store" });
        if (!response.ok || stop) return;
        const next = (await response.json()) as CityLive;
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

  const pins = [
    {
      id: "office",
      latitude: live.office.latitude,
      longitude: live.office.longitude,
      title: copy.office,
      detail: copy.office,
      kind: "office" as const,
    },
    ...live.requests.map((request) => ({
      id: request.id,
      latitude: request.latitude,
      longitude: request.longitude,
      title: request.name,
      detail: `${copy.request}: ${request.address}`,
      kind: "request" as const,
    })),
    ...live.people.map((person, index) => {
      const nearOffice =
        Math.abs(person.latitude - live.office.latitude) < 0.0003 &&
        Math.abs(person.longitude - live.office.longitude) < 0.0003;
      const shift = nearOffice ? 0.006 * (index + 1) : 0;
      return {
        id: person.id,
        latitude: person.latitude + shift,
        longitude: person.longitude + shift,
        title: person.name,
        detail: person.inOffice
          ? [copy.inOffice, person.markedAt ? `${copy.lastPoint}: ${person.markedAt}` : null]
              .filter(Boolean)
              .join(" · ")
          : [
              `${person.reason ? copy.reasons[person.reason] : copy.inOffice}${person.requestName ? ` · ${copy.fieldRequest} ${person.requestName}` : ""}`,
              person.leftAt ? `${copy.leftAt}: ${person.leftAt}` : null,
              person.tracked && person.markedAt ? `${copy.lastPoint}: ${person.markedAt}` : null,
            ]
              .filter(Boolean)
              .join(" · "),
        kind: "person" as const,
      };
    }),
  ];

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <CityMap pins={pins} tall live />
      {live.people.length === 0 ? <p className="mt-3 text-sm text-ink/60">{copy.empty}</p> : null}
    </motion.section>
  );
}
