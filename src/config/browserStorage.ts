import type { KeyValueStore } from './settings';

/** localStorage derrière un try/catch. Une erreur de lecture revient à « rien stocké ». */
export function browserStorage(): KeyValueStore {
  return {
    getItem(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // quota, mode privé, ou stockage bloqué
      }
    },
  };
}
