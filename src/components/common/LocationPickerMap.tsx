import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  LocateFixed,
  Search,
  Trash2,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { buildGoogleMapsUrl, parseCoordsFromMapUrl } from '../../utils/geo';

interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  mapUrl?: string;
  onChange: (coords: { lat: number | null; lng: number | null; mapUrl?: string }) => void;
  defaultCenter?: { lat: number; lng: number };
  defaultZoom?: number;
  heightClassName?: string;
  showMapUrlInput?: boolean;
  helperText?: string;
}

// Default viewport: Palu & Donggala, Sulawesi Tengah
const DEFAULT_CENTER = { lat: -0.65, lng: 119.86 };

function createLuxuryPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'dita-gold-map-pin',
    html: `
      <div style="position:relative;width:32px;height:40px;display:flex;align-items:center;justify-content:center;">
        <svg viewBox="0 0 32 42" width="32" height="42" style="filter:drop-shadow(0 4px 6px rgba(42,33,24,0.35));">
          <path d="M16 1C8.268 1 2 7.268 2 15c0 10.5 14 25.5 14 25.5S30 25.5 30 15C30 7.268 23.732 1 16 1z" fill="#b88b3a" stroke="#fffbf5" stroke-width="2.2"/>
          <circle cx="16" cy="15" r="5.5" fill="#fffbf5"/>
        </svg>
      </div>
    `,
    iconSize: [32, 42],
    iconAnchor: [16, 41],
  });
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  lat,
  lng,
  mapUrl = '',
  onChange,
  defaultCenter = DEFAULT_CENTER,
  defaultZoom = 11,
  heightClassName = 'h-64',
  showMapUrlInput = true,
  helperText,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const mapUrlRef = useRef(mapUrl);

  onChangeRef.current = onChange;
  mapUrlRef.current = mapUrl;

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = hasCoords
      ? [lat as number, lng as number]
      : [defaultCenter.lat, defaultCenter.lng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: hasCoords ? 15 : defaultZoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      const generatedUrl = buildGoogleMapsUrl(nextLat, nextLng);
      onChangeRef.current({
        lat: nextLat,
        lng: nextLng,
        mapUrl: mapUrlRef.current?.trim() ? mapUrlRef.current : generatedUrl,
      });
      setStatusMessage(null);
    });

    mapRef.current = map;

    // Ensure tiles render properly inside animated / conditional containers
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync marker & map view when lat/lng props change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (hasCoords) {
      const pos: [number, number] = [lat as number, lng as number];
      if (!markerRef.current) {
        const marker = L.marker(pos, {
          draggable: true,
          icon: createLuxuryPinIcon(),
        }).addTo(map);

        marker.on('dragend', () => {
          const p = marker.getLatLng();
          const nextLat = Number(p.lat.toFixed(6));
          const nextLng = Number(p.lng.toFixed(6));
          onChangeRef.current({
            lat: nextLat,
            lng: nextLng,
            mapUrl: buildGoogleMapsUrl(nextLat, nextLng),
          });
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(pos);
      }
      map.setView(pos, Math.max(map.getZoom(), 15), { animate: true });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [hasCoords, lat, lng]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatusMessage({
        type: 'error',
        text: 'Browser Anda tidak mendukung GPS lokasi saat ini. Silakan klik langsung titik di peta.',
      });
      return;
    }

    setIsLocating(true);
    setStatusMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onChange({
          lat: nextLat,
          lng: nextLng,
          mapUrl: buildGoogleMapsUrl(nextLat, nextLng),
        });
        setStatusMessage({
          type: 'info',
          text: 'Titik lokasi GPS berhasil ditandai. Anda masih bisa menggeser pin jika perlu.',
        });
      },
      (err) => {
        setIsLocating(false);
        let msg = 'Gagal mengambil lokasi GPS. Pastikan izin lokasi aktif atau klik langsung titik pada peta.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Izin akses lokasi ditolak browser. Anda tetap dapat mengklik titik lokasi secara manual di peta.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'Pencarian GPS terlalu lama. Silakan coba lagi atau klik titik lokasi langsung di peta.';
        }
        setStatusMessage({ type: 'error', text: msg });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSearchPlace = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    setIsSearching(true);
    setStatusMessage(null);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!resp.ok) throw new Error('Search failed');
      const results = await resp.json();
      if (Array.isArray(results) && results.length > 0) {
        const nextLat = Number(Number(results[0].lat).toFixed(6));
        const nextLng = Number(Number(results[0].lon).toFixed(6));
        onChange({
          lat: nextLat,
          lng: nextLng,
          mapUrl: buildGoogleMapsUrl(nextLat, nextLng),
        });
        setStatusMessage({
          type: 'info',
          text: `Area ditemukan: ${results[0].display_name.split(',').slice(0, 3).join(', ')}. Geser pin jika titik rumah berbeda.`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: 'Nama tempat/desa belum ditemukan di pencarian. Silakan geser & klik langsung di peta.',
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Pencarian area sedang sibuk. Silakan klik langsung titik lokasi di peta.',
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleMapUrlChange = (nextUrl: string) => {
    const parsed = parseCoordsFromMapUrl(nextUrl);
    if (parsed) {
      onChange({
        lat: Number(parsed.lat.toFixed(6)),
        lng: Number(parsed.lng.toFixed(6)),
        mapUrl: nextUrl,
      });
      setStatusMessage({
        type: 'info',
        text: 'Koordinat berhasil dibaca otomatis dari tautan Google Maps Anda.',
      });
    } else {
      onChange({
        lat,
        lng,
        mapUrl: nextUrl,
      });
    }
  };

  const handleClearPin = () => {
    onChange({ lat: null, lng: null, mapUrl: '' });
    setStatusMessage(null);
  };

  return (
    <div className="rounded-2xl border border-champagne-300 bg-ivory-50/70 p-4 space-y-3">
      {/* Toolbar: Search + GPS Button */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex gap-1.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchPlace();
              }
            }}
            placeholder="Cari desa, kelurahan, atau landmark (cth: Lombonga, Palu)..."
            className="flex-1 px-3 py-2 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
          />
          <button
            type="button"
            onClick={() => handleSearchPlace()}
            disabled={isSearching || !searchQuery.trim()}
            className="px-3 py-2 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 text-taupe-700 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5 text-gold-600" />}
            <span className="hidden sm:inline">Cari</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={isLocating}
          className="px-3.5 py-2 rounded-xl bg-gold-50 hover:bg-gold-100 border border-gold-300 text-gold-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shrink-0"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5 text-gold-600" />
          )}
          <span>{isLocating ? 'Mencari GPS...' : 'Gunakan Lokasi Saat Ini'}</span>
        </button>
      </div>

      {/* Interactive Leaflet Map */}
      <div
        data-lenis-prevent
        className={`relative w-full ${heightClassName} rounded-xl overflow-hidden border border-champagne-300 bg-champagne-50 z-0`}
      >
        <div ref={containerRef} className="w-full h-full z-0" />
      </div>

      {/* Coordinate Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {hasCoords ? (
          <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Pin Terpasang:{' '}
              <span className="font-mono text-taupe-800">
                {(lat as number).toFixed(5)}, {(lng as number).toFixed(5)}
              </span>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-taupe-500">
            <MapPin className="w-3.5 h-3.5 text-gold-600 shrink-0" />
            <span>{helperText || 'Klik pada peta atau gunakan tombol GPS untuk menandai titik lokasi (opsional).'}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          {hasCoords && (
            <>
              <a
                href={buildGoogleMapsUrl(lat, lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-gold-700 hover:text-gold-800 underline font-medium"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Cek di Google Maps</span>
              </a>
              <button
                type="button"
                onClick={handleClearPin}
                className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-medium"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus Pin</span>
              </button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-2.5 rounded-xl text-[11px] flex items-start gap-2 ${
            statusMessage.type === 'error'
              ? 'bg-rose-50 border border-rose-200 text-rose-800'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
          }`}
        >
          {statusMessage.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Optional Google Maps Share Link Input */}
      {showMapUrlInput && (
        <div className="pt-1 border-t border-champagne-200">
          <label className="text-[11px] font-semibold text-taupe-600 block mb-1">
            Tautan Google Maps (Opsional — tempel link Share Location jika sudah punya)
          </label>
          <input
            type="url"
            value={mapUrl}
            onChange={(e) => handleMapUrlChange(e.target.value)}
            placeholder="https://maps.app.goo.gl/... atau https://www.google.com/maps?q=..."
            className="w-full px-3 py-2 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
          />
        </div>
      )}
    </div>
  );
};
