export const STORAGE_KEY = 'powerlifting-log-flat-v1';

export function getDefaultState() {
  return {
    settings: {
      similarityThreshold: 0.62,
      baselines: {
        sentadilla: 260,
        banca: 150,
        pesoMuerto: 290
      }
    },
    workouts: [],
    exercises: {},
    ui: {
      selectedExerciseKey: null,
      draft: {
        date: new Date().toISOString().slice(0, 10),
        text: ''
      }
    }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const defaults = getDefaultState();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        baselines: {
          ...defaults.settings.baselines,
          ...((parsed.settings && parsed.settings.baselines) || {})
        }
      },
      ui: {
        ...defaults.ui,
        ...(parsed.ui || {}),
        draft: {
          ...defaults.ui.draft,
          ...(((parsed.ui || {}).draft) || {})
        }
      }
    };
  } catch {
    return getDefaultState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
