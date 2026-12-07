import { useMemo, useSyncExternalStore } from 'react';
import { validClimate, type PlantingClimate } from './planting-now';
const KEY = 'garden-atelier-guest-planting-location-v1';
const EVENT = 'garden-atelier-planting-location-change';
function rawLocation(): string {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}
function subscribe(listener: () => void) {
  const changed = (event: StorageEvent) => { if (event.key === KEY || event.key === null) listener(); };
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', changed);
  };
}
export function usePlantingLocation() {
  const raw = useSyncExternalStore(subscribe, rawLocation, () => '');
  return useMemo(() => {
    try {
      const result: unknown = JSON.parse(raw);
      return validClimate(result) ? result : undefined;
    } catch { return undefined; }
  }, [raw]);
}
export function savePlantingLocation(climate?: PlantingClimate) {
  if (climate) localStorage.setItem(KEY, JSON.stringify(climate));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}
