'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, RefreshCw } from 'lucide-react';

interface AddressPreviewMapProps {
  title?: string;
  address: string;
  village?: string;
  district?: string;
  city?: string;
  province?: string;
  latitude?: string;
  longitude?: string;
  compact?: boolean;
  onCoordinatesChange: (lat: string, lng: string) => void;
}

const DEFAULT_COORDS: [number, number] = [-7.96662, 112.632632]; // Kota Malang

interface GeocodeResult {
  lat: number;
  lon: number;
  display_name: string;
}

async function queryNominatim(query: string): Promise<GeocodeResult | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const lat = Number.parseFloat(rows[0].lat);
  const lon = Number.parseFloat(rows[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, display_name: rows[0].display_name };
}

export function AddressPreviewMap({
  title = 'Peta Cross-Check Alamat',
  address,
  village = '',
  district = '',
  city = '',
  province = '',
  latitude,
  longitude,
  compact = false,
  onCoordinatesChange,
}: AddressPreviewMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const parsedSavedCoords = useMemo<[number, number] | null>(() => {
    const lat = Number.parseFloat(latitude || '');
    const lng = Number.parseFloat(longitude || '');
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return [lat, lng];
    }
    return null;
  }, [latitude, longitude]);

  const [coords, setCoords] = useState<[number, number]>(parsedSavedCoords ?? DEFAULT_COORDS);
  const [searching, setSearching] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [matchInfo, setMatchInfo] = useState<string>(
    parsedSavedCoords
      ? 'Titik koordinat tersimpan dimuat. Geser pin atau klik peta untuk menyesuaikan.'
      : 'Masukkan alamat lalu klik "Cari di Peta" atau klik langsung pada peta untuk menandai lokasi.'
  );

  const onCoordsChangeRef = useRef(onCoordinatesChange);
  onCoordsChangeRef.current = onCoordinatesChange;

  const updateMarkerAndCoords = useCallback((lat: number, lng: number, zoom?: number, emit = true) => {
    const roundedLat = lat.toFixed(6);
    const roundedLng = lng.toFixed(6);
    setCoords([lat, lng]);
    if (emit) {
      onCoordsChangeRef.current(roundedLat, roundedLng);
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], zoom ?? mapRef.current.getZoom(), { animate: true });
    }
  }, []);

  // Sinkronkan pin jika props latitude/longitude berubah dari luar (misal tombol salin alamat)
  useEffect(() => {
    if (!parsedSavedCoords) return;
    const [lat, lng] = parsedSavedCoords;
    if (Math.abs(lat - coords[0]) > 0.000001 || Math.abs(lng - coords[1]) > 0.000001) {
      updateMarkerAndCoords(lat, lng, 16, false);
    }
  }, [parsedSavedCoords, coords, updateMarkerAndCoords]);

  // Inisialisasi Leaflet sekali
  useEffect(() => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const initMap = (L: any) => {
      if (!containerRef.current || mapRef.current) return;

      const initial = parsedSavedCoords ?? DEFAULT_COORDS;
      const map = L.map(containerRef.current, {
        center: initial,
        zoom: parsedSavedCoords ? 16 : 13,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'ppdb-address-pin',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
            <svg width="26" height="32" viewBox="0 0 24 30" fill="none">
              <path d="M12 0C5.37 0 0 5.37 0 12C0 19.5 12 30 12 30C12 30 24 19.5 24 12C24 5.37 18.63 0 12 0Z" fill="#0F4C81"/>
              <circle cx="12" cy="11" r="4.5" fill="#FFFFFF"/>
            </svg>
          </div>
        `,
        iconSize: [26, 32],
        iconAnchor: [13, 32],
      });

      const marker = L.marker(initial, { icon: pinIcon, draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        updateMarkerAndCoords(pos.lat, pos.lng);
        setMatchInfo('Titik lokasi disesuaikan manual.');
      });

      map.on('click', (e: any) => {
        updateMarkerAndCoords(e.latlng.lat, e.latlng.lng);
        setMatchInfo('Titik lokasi dipilih langsung pada peta.');
      });

      mapRef.current = map;
      markerRef.current = marker;
      setMapReady(true);
    };

    if ((window as any).L) {
      initMap((window as any).L);
    } else {
      let script = document.getElementById('leaflet-js') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = 'leaflet-js';
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.async = true;
        document.body.appendChild(script);
      }

      const onLoad = () => {
        if ((window as any).L) initMap((window as any).L);
      };
      script.addEventListener('load', onLoad);
      return () => {
        script?.removeEventListener('load', onLoad);
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
          markerRef.current = null;
        }
      };
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGeocode = useCallback(async () => {
    const clean = (s: string) => s.trim();
    const partsFull = [address, village, district, city, province].map(clean).filter(Boolean);
    const partsArea = [village, district, city, province].map(clean).filter(Boolean);
    const partsDistrict = [district, city, province].map(clean).filter(Boolean);
    const partsCity = [city, province].map(clean).filter(Boolean);

    const candidates = [
      { query: partsFull.join(', '), zoom: 17, label: 'alamat lengkap' },
      { query: partsArea.join(', '), zoom: 15, label: 'kelurahan/desa' },
      { query: partsDistrict.join(', '), zoom: 14, label: 'kecamatan' },
      { query: partsCity.join(', '), zoom: 13, label: 'kota/kabupaten' },
    ].filter((c) => c.query.length > 0);

    if (candidates.length === 0) {
      setMatchInfo('Isi alamat terlebih dahulu sebelum mencari di peta.');
      return;
    }

    setSearching(true);
    try {
      const seen = new Set<string>();
      for (const candidate of candidates) {
        if (seen.has(candidate.query)) continue;
        seen.add(candidate.query);
        const found = await queryNominatim(candidate.query);
        if (found) {
          updateMarkerAndCoords(found.lat, found.lon, candidate.zoom);
          setMatchInfo(
            `Cocok berdasarkan ${candidate.label}: ${found.display_name}. Geser pin jika titik perlu disesuaikan.`
          );
          return;
        }
      }
      setMatchInfo('Alamat belum ditemukan otomatis. Silakan geser pin atau klik langsung lokasi pada peta.');
    } catch {
      setMatchInfo('Gagal menghubungi layanan peta. Anda tetap bisa klik langsung lokasi pada peta.');
    } finally {
      setSearching(false);
    }
  }, [address, village, district, city, province, updateMarkerAndCoords]);

  const addressSignature = `${address}|${village}|${district}|${city}|${province}`;
  const initialSignatureRef = useRef(addressSignature);
  useEffect(() => {
    if (addressSignature === initialSignatureRef.current && parsedSavedCoords) {
      return;
    }
    const hasSpecificInput = Boolean(address.trim() || village.trim() || district.trim());
    if (!hasSpecificInput) return;

    const timer = setTimeout(() => {
      handleGeocode();
    }, 1000);
    return () => clearTimeout(timer);
  }, [addressSignature, address, village, district, parsedSavedCoords, handleGeocode]);

  const fullAddressText = [address, village, district, city, province]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');

  const googleMapsUrl = `https://www.google.com/maps?q=${coords[0].toFixed(6)},${coords[1].toFixed(6)}`;

  return (
    <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-brand-blue" />
            {title}
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Geser pin atau klik langsung pada peta untuk memastikan titik lokasi akurat.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGeocode}
            disabled={searching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-blue hover:bg-blue-50 disabled:opacity-50"
          >
            {searching ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
            {searching ? 'Mencari...' : 'Cari di Peta'}
          </button>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Google Maps
          </a>
        </div>
      </div>

      <div className={`relative w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 ${compact ? 'h-48' : 'h-64'}`}>
        <div ref={containerRef} className="h-full w-full z-0" />
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
            Memuat peta interaktif...
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="flex-1 min-w-[200px]">{matchInfo}</span>
        <span className="font-mono text-slate-500">
          {coords[0].toFixed(6)}, {coords[1].toFixed(6)}
        </span>
      </div>

      {fullAddressText && (
        <div className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-[11px] text-slate-600">
          <span className="font-semibold text-slate-700">Alamat terbaca: </span>
          {fullAddressText}
        </div>
      )}
    </div>
  );
}
