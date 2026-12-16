"use client";

import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  detail: string;
};

const TASHKENT: [number, number] = [41.311, 69.24];

const pinIcon = L.divIcon({
  className: "office-pin",
  html: "<span></span>",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function FitPins({ pins }: { pins: MapPin[] }) {
  const map = useMap();

  useEffect(() => {
    if (pins.length === 0) return;
    const bounds = L.latLngBounds(pins.map((pin) => [pin.latitude, pin.longitude]));
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
  }, [map, pins]);

  return null;
}

function PickPoint({ onPick }: { onPick: (latitude: number, longitude: number) => void }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function LeafletMap({
  pins,
  pick = false,
  onPick,
}: {
  pins: MapPin[];
  pick?: boolean;
  onPick?: (latitude: number, longitude: number) => void;
}) {
  const center = pins[0] ? ([pins[0].latitude, pins[0].longitude] as [number, number]) : TASHKENT;

  return (
    <MapContainer center={center} zoom={pick ? 13 : 12} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {pick && onPick ? <PickPoint onPick={onPick} /> : <FitPins pins={pins} />}
      {pins.map((pin) => (
        <Marker key={pin.id} position={[pin.latitude, pin.longitude]} icon={pinIcon}>
          <Popup>
            <strong>{pin.title}</strong>
            <br />
            {pin.detail}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
