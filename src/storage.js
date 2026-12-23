const KEYS = { save: 'td_save_v2', progress: 'td_progress_v2' };

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Avance del jugador: estrellas por mapa, enemigos ya presentados y si vio la guía. */
export const progress = { stars: {}, best: {}, seen: [], guided: false, ...read(KEYS.progress, {}) };

export const storeProgress = () => localStorage.setItem(KEYS.progress, JSON.stringify(progress));
export const readSave = () => read(KEYS.save, null);
export const storeSave = (data) => localStorage.setItem(KEYS.save, JSON.stringify(data));
export const clearSave = () => localStorage.removeItem(KEYS.save);
