"use client";

import dynamic from "next/dynamic";

export type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  detail: string;
};

const LeafletMap = dynamic(() => import("@/components/leaflet-map"), { ssr: false });

export function CityMap({
  pins,
  pick = false,
  onPick,
}: {
  pins: MapPin[];
  pick?: boolean;
  onPick?: (latitude: number, longitude: number) => void;
}) {
  return (
    <div className="h-80 overflow-hidden rounded-[1.75rem] border border-line">
      <LeafletMap pins={pins} pick={pick} onPick={onPick} />
    </div>
  );
}
