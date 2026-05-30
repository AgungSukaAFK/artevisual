"use client";

import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Navigation, Search, Loader2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Perbaikan ikon default Leaflet pada bundler (tanpa ini marker tidak muncul).
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })
  ._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const DEFAULT_CENTER: [number, number] = [-6.4058, 106.064]; // Serang, Banten
const DEFAULT_ZOOM = 12;

type SearchResult = { lat: string; lon: string; display_name: string };

export interface LocationPickerProps {
  value?: string;
  onChange: (location: string, lat: number, lng: number) => void;
  initialLat?: number | null;
  initialLng?: number | null;
}

function ClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ position }: { position: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(position, Math.max(map.getZoom(), 14), { animate: true });
  }, [map, position]);
  return null;
}

export default function LocationPicker({
  value,
  onChange,
  initialLat,
  initialLng,
}: LocationPickerProps) {
  const [position, setPosition] = useState<[number, number]>(
    initialLat != null && initialLng != null
      ? [initialLat, initialLng]
      : DEFAULT_CENTER,
  );
  const [query, setQuery] = useState(value ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [label, setLabel] = useState(value ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function reverseGeocode(lat: number, lng: number) {
    try {
      const res = await fetch(`/api/geocode/reverse?lat=${lat}&lon=${lng}`);
      const data = await res.json();
      const name =
        data?.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setLabel(name);
      setQuery(name);
      onChange(name, lat, lng);
    } catch {
      const name = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setLabel(name);
      onChange(name, lat, lng);
    }
  }

  function pick(lat: number, lng: number) {
    setPosition([lat, lng]);
    setResults([]);
    reverseGeocode(lat, lng);
  }

  function onQueryChange(v: string) {
    setQuery(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (v.trim().length < 3) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(v)}`);
        const data = (await res.json()) as SearchResult[];
        setResults(Array.isArray(data) ? data : []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 600); // Nominatim: maks 1 req/detik
  }

  function selectResult(r: SearchResult) {
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lon);
    setPosition([lat, lng]);
    setLabel(r.display_name);
    setQuery(r.display_name);
    setResults([]);
    onChange(r.display_name, lat, lng);
  }

  function useMyLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            {searching && (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
            <Input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Cari lokasi di Banten..."
              className="pl-9"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={useMyLocation}
            title="Gunakan lokasi saya"
            disabled={locating}
          >
            {locating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Navigation className="size-4" />
            )}
          </Button>
        </div>

        {results.length > 0 && (
          <div className="absolute z-[1000] mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-lg">
            {results.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => selectResult(r)}
                className="block w-full border-b px-4 py-2.5 text-left text-sm last:border-b-0 hover:bg-muted"
              >
                <span className="line-clamp-2">{r.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="h-64 w-full overflow-hidden rounded-xl border">
        <MapContainer
          center={position}
          zoom={DEFAULT_ZOOM}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <Marker position={position} />
          <ClickHandler onPick={pick} />
          <Recenter position={position} />
        </MapContainer>
      </div>

      <p className="text-xs text-muted-foreground">
        Ketik untuk mencari, klik peta, atau gunakan lokasi saya.
      </p>
      {label && (
        <p className="line-clamp-2 text-xs font-medium">📍 {label}</p>
      )}
    </div>
  );
}
