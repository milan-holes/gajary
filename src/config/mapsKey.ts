const STORAGE_KEY = 'gta_gajary_gmaps_key';

export function getEnvGoogleMapsApiKey(): string {
  return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

export function getGoogleMapsApiKey(): string {
  const fromEnv = getEnvGoogleMapsApiKey();
  if (fromEnv) return fromEnv;
  try {
    return (localStorage.getItem(STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGoogleMapsApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage restrictions
  }
}
