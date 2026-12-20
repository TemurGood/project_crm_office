"use client";

import dynamic from "next/dynamic";

export type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  detail: string;
  kind?: "office" | "request" | "person";
};

const LeafletMap = dynamic(() => import("@/components/leaflet-map"), { ssr: false });

export function CityMap({
  pins,
  pick = false,
  tall = false,
  live = false,
  onPick,
}: {
  pins: MapPin[];
  pick?: boolean;
  tall?: boolean;
  live?: boolean;
  onPick?: (latitude: number, longitude: number) => void;
}) {
  return (
    <div className={`${tall ? "h-[32rem]" : "h-80"} overflow-hidden rounded-[1.75rem] border border-line`}>
      <LeafletMap pins={pins} pick={pick} live={live} onPick={onPick} />
    </div>
  );
}
