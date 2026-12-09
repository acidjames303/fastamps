import ukPlaces from '@/data/ukPlaces.json';
import {
  loadWholesalerAutocompleteDirectory,
  townCandidatesFromDirectory,
} from '@/lib/wholesalerAutocomplete';

let placesCache = null;
let mergedTownsPromise = null;

/**
 * UK place names with ranking tiers:
 * [name, tier] where 1=City … 5=Other settlement (hamlets excluded).
 */
export function getUkPlaceNames() {
  if (!placesCache) {
    placesCache = Array.isArray(ukPlaces) ? ukPlaces : [];
  }
  return placesCache;
}

/**
 * Town/city predictions: ranked UK gazetteer merged with wholesaler-directory towns.
 */
export function loadTownCityCandidates() {
  if (!mergedTownsPromise) {
    mergedTownsPromise = (async () => {
      const uk = getUkPlaceNames().slice();
      const seen = new Set(
        uk.map((row) => String(Array.isArray(row) ? row[0] : row).toLocaleLowerCase('en-GB')),
      );
      try {
        const directory = await loadWholesalerAutocompleteDirectory();
        for (const name of townCandidatesFromDirectory(directory)) {
          const key = String(name || '').toLocaleLowerCase('en-GB');
          if (!key || seen.has(key)) continue;
          seen.add(key);
          // Directory extras sit after ranked gazetteer towns.
          uk.push([name, 6]);
        }
      } catch {
        // Gazetteer alone is enough to typeahead.
      }
      return uk;
    })();
  }
  return mergedTownsPromise;
}
