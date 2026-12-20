"use client";

import { useEffect, useRef, useState } from "react";

type Copy = {
  sharing: string;
  waiting: string;
  denied: string;
  unavailable: string;
  allow: string;
};

type Status = "waiting" | "sharing" | "denied" | "unavailable";

export function PhoneTracker({ copy }: { copy: Copy }) {
  const [status, setStatus] = useState<Status>("waiting");
  const lastSent = useRef(0);
  const watchId = useRef<number | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;

    let stop = false;

    async function send(latitude: number, longitude: number) {
      const now = Date.now();
      if (now - lastSent.current < 2500) return;
      lastSent.current = now;
      try {
        const response = await fetch("/position/phone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude, longitude }),
        });
        if (stop) return;
        if (response.ok) setStatus("sharing");
      } catch {
        // The next point will try again.
      }
    }

    function start() {
      if (watchId.current != null) return;
      watchId.current = navigator.geolocation.watchPosition(
        (position) => {
          if (stop) return;
          void send(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          if (stop) return;
          setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "waiting");
        },
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
      );
    }

    start();
    return () => {
      stop = true;
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  function allow() {
    if (!navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        lastSent.current = 0;
        void fetch("/position/phone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        }).then((response) => {
          if (response.ok) setStatus("sharing");
        });
      },
      (error) => {
        setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "waiting");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const phoneReady = typeof navigator === "undefined" || Boolean(navigator.geolocation);
  const shown = phoneReady ? status : "unavailable";
  const text =
    shown === "sharing"
      ? copy.sharing
      : shown === "denied"
        ? copy.denied
        : shown === "unavailable"
          ? copy.unavailable
          : copy.waiting;

  return (
    <div className="mb-6 rounded-[1.5rem] border border-line bg-card px-5 py-4 text-sm">
      <p className={shown === "sharing" ? "text-moss" : "text-ink/70"}>{text}</p>
      {shown === "denied" || shown === "waiting" ? (
        <button
          type="button"
          onClick={allow}
          className="mt-3 rounded-full border border-line px-4 py-2 text-sm"
        >
          {copy.allow}
        </button>
      ) : null}
    </div>
  );
}
