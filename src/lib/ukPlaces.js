import ukPlaces from '@/data/ukPlaces.json';
import {
  loadWholesalerAutocompleteDirectory,
  townCandidatesFromDirectory,
} from '@/lib/wholesalerAutocomplete';

let placesCache = null;
let mergedTownsPromise = null;

/** Full UK place-name list (GB populated places + NI seed). */
export function getUkPlaceNames() {
  if (!placesCache) {
    placesCache = Array.isArray(ukPlaces) ? ukPlaces : [];
  }
  return placesCache;
}

/**
 * Town/city predictions: UK gazetteer merged with wholesaler-directory towns.
 */
export function loadTownCityCandidates() {
  if (!mergedTownsPromise) {
    mergedTownsPromise = (async () => {
      const uk = getUkPlaceNames();
      try {
        const directory = await loadWholesalerAutocompleteDirectory();
        const fromDirectory = townCandidatesFromDirectory(directory);
        const seen = new Set(uk.map((name) => name.toLocaleLowerCase('en-GB')));
        const merged = uk.slice();
        for (const name of fromDirectory) {
          const key = String(name || '').toLocaleLowerCase('en-GB');
          if (!key || seen.has(key)) continue;
          seen.add(key);
          merged.push(name);
        }
        return merged;
      } catch {
        return uk;
      }
    })();
  }
  return mergedTownsPromise;
}
