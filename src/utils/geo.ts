export interface Coordinates {
  lat: number;
  lng: number;
}

const ROAD_FACTOR = 1.3;

/**
 * Menghitung jarak garis lurus (Haversine) dalam kilometer.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Radius bumi dalam km
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Estimasi jarak tempuh jalan darat (Haversine × 1.3 faktor liku jalan),
 * dibulatkan 1 desimal.
 */
export function estimateRoadDistanceKm(a: Coordinates, b: Coordinates): number {
  const straight = haversineDistanceKm(a, b);
  return Math.round(straight * ROAD_FACTOR * 10) / 10;
}

/**
 * Menghitung rekomendasi biaya transport berdasarkan estimasi jarak darat,
 * radius gratis, dan tarif per km, dibulatkan ke kelipatan Rp 5.000 terdekat.
 */
export function calculateRecommendedTransport(
  distanceKm: number,
  freeRadiusKm = 5,
  ratePerKm = 4000
): number {
  const chargeableKm = Math.max(0, distanceKm - Math.max(0, freeRadiusKm));
  if (chargeableKm <= 0 || ratePerKm <= 0) return 0;
  const raw = chargeableKm * ratePerKm;
  return Math.round(raw / 5000) * 5000;
}

/**
 * Membangun URL Google Maps dari koordinat atau alamat teks.
 */
export function buildGoogleMapsUrl(
  lat?: number | null,
  lng?: number | null,
  fallbackQuery?: string
): string {
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
  }
  const q = encodeURIComponent((fallbackQuery || '').trim());
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/**
 * Mengekstrak koordinat lat/lng dari tautan Google Maps umum
 * (mis. ?q=-0.8917,119.8707 atau @-0.8917,119.8707,15z).
 */
export function parseCoordsFromMapUrl(url: string): Coordinates | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
  ];

  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng };
      }
    }
  }
  return null;
}

export function parseCoordPair(latStr?: string | number | null, lngStr?: string | number | null): Coordinates | null {
  if (latStr === '' || latStr === null || latStr === undefined) return null;
  if (lngStr === '' || lngStr === null || lngStr === undefined) return null;
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
