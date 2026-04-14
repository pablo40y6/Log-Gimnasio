import { estimateE1RM, resolveEffortForEstimation } from './effort.js';
import { parseWorkoutText } from './parser.js';
import { renderDetails, renderDraftList, renderExerciseList, renderHistory, renderStats } from './render.js';
import { getDefaultState, loadState, saveState } from './storage.js';
import { detectCategory, formatKg, similarityScore, slugify } from './utils.js';

const els = {
  stats: document.getElementById('stats'),
  workoutDate: document.getElementById('workoutDate'),
  workoutText: document.getElementById('workoutText'),
  similarityThreshold: document.getElementById('similarityThreshold'),
  similarityValue: document.getElementById('similarityValue'),
  parseBtn: document.getElementById('parseBtn'),
  saveBtn: document.getElementById('saveBtn'),
  clearBtn: document.getElementById('clearBtn'),
  exportBtn: document.getElementById('exportBtn'),
  importInput: document.getElementById('importInput'),
  draftList: document.getElementById('draftList'),
  historyList: document.getElementById('historyList'),
  exerciseList: document.getElementById('exerciseList'),
  detailTitle: document.getElementById('detailTitle'),
  detailSubtitle: document.getElementById('detailSubtitle'),
  detailStats: document.getElementById('detailStats'),
  chart: document.getElementById('chart'),
  recentSets: document.getElementById('recentSets'),
  toast: document.getElementById('toast')
};

let state = loadState();
let draft = [];

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500);
}

function persistDraft() {
  state.ui.draft = {
    date: els.workoutDate.value,
    text: els.workoutText.value
  };
  saveState(state);
}

function hydrateInputs() {
  els.workoutDate.value = state.ui.draft.date || new Date().toISOString().slice(0, 10);
  els.workoutText.value = state.ui.draft.text || '';
  els.similarityThreshold.value = state.settings.similarityThreshold;
  els.similarityValue.textContent = `${Math.round(state.settings.similarityThreshold * 100)}%`;
}

function findSimilarExercises(name) {
  return Object.values(state.exercises)
    .map((ex) => ({ key: ex.key, name: ex.name, score: similarityScore(name, ex.name) }))
    .filter((item) => item.score > 0.35)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

function ensureExercise(name, sourceAlias) {
  const key = slugify(name) || `exercise-${crypto.randomUUID()}`;
  if (!state.exercises[key]) {
    state.exercises[key] = {
      key,
      name,
      category: detectCategory(name),
      aliases: sourceAlias ? [sourceAlias] : [],
      records: []
    };
  } else {
    state.exercises[key].name = name;
    state.exercises[key].category = detectCategory(name);
    if (sourceAlias && !state.exercises[key].aliases.includes(sourceAlias)) {
      state.exercises[key].aliases.push(sourceAlias);
    }
  }
  return state.exercises[key];
}

function renderAll() {
  hydrateInputs();
  renderStats(state, els.stats);
  renderDraftList(state, draft, els.draftList);
  renderHistory(state, els.historyList);
  renderExerciseList(state, els.exerciseList);
  renderDetails(state, {
    title: els.detailTitle,
    subtitle: els.detailSubtitle,
    stats: els.detailStats,
    chart: els.chart,
    recent: els.recentSets
  });
}

function parseCurrentWorkout() {
  const text = els.workoutText.value.trim();
  if (!text) {
    showToast('Pega primero el texto del entreno.');
    return;
  }
  draft = parseWorkoutText(text, findSimilarExercises, state.settings.similarityThreshold);
  renderDraftList(state, draft, els.draftList);
  showToast(`Detectadas ${draft.length} líneas.`);
}

function saveWorkout() {
  if (!draft.length) {
    showToast('Primero parsea el entreno.');
    return;
  }
  const date = els.workoutDate.value;
  if (!date) {
    showToast('Selecciona una fecha.');
    return;
  }

  for (const item of draft) {
    if (item.chosenMode === 'existing' && !item.chosenExistingKey) {
      showToast(`Falta vincular ${item.nameRaw}.`);
      return;
    }
    if (item.chosenMode === 'new' && !item.customName.trim()) {
      showToast(`Falta nombre canónico en ${item.nameRaw}.`);
      return;
    }
  }

  const workoutEntries = [];

  for (const item of draft) {
    const exercise = item.chosenMode === 'existing'
      ? ensureExercise(state.exercises[item.chosenExistingKey].name, item.nameRaw)
      : ensureExercise(item.customName.trim(), item.nameRaw);

    const savedSets = item.sets
      .filter((set) => Number(set.weight) > 0 && Number(set.reps) > 0)
      .map((set) => {
        const record = {
          date,
          setNumber: set.setNumber,
          weight: Number(set.weight),
          reps: Number(set.reps),
          actualRpe: set.actualRpe === '' ? '' : Number(set.actualRpe),
          e1rm: Number(estimateE1RM(set.weight, set.reps, set.actualRpe, item.effortTargetParsed).toFixed(2)),
          createdAt: new Date().toISOString(),
          sourceLine: item.rawLine,
          targetEffort: item.effortTargetText,
          targetEffortParsed: item.effortTargetParsed,
          displayName: item.nameRaw
        };
        exercise.records.push(record);
        return record;
      });

    workoutEntries.push({
      exerciseKey: exercise.key,
      displayName: exercise.name,
      originalName: item.nameRaw,
      sets: savedSets
    });
  }

  state.workouts.push({
    id: crypto.randomUUID(),
    date,
    rawText: els.workoutText.value,
    entries: workoutEntries,
    createdAt: new Date().toISOString()
  });

  if (!state.ui.selectedExerciseKey && workoutEntries[0]) {
    state.ui.selectedExerciseKey = workoutEntries[0].exerciseKey;
  }

  draft = [];
  state.ui.draft = { date, text: '' };
  els.workoutText.value = '';
  saveState(state);
  renderAll();
  showToast('Entreno guardado.');
}

function clearDraft() {
  draft = [];
  els.workoutText.value = '';
  state.ui.draft.text = '';
  saveState(state);
  renderDraftList(state, draft, els.draftList);
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `powerlifting-log-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);
      const defaults = getDefaultState();
      state = {
        ...defaults,
        ...parsed,
        settings: {
          ...defaults.settings,
          ...(parsed.settings || {}),
          baselines: {
            ...defaults.settings.baselines,
            ...((parsed.settings && parsed.settings.baselines) || {})
          }
        }
      };
      draft = [];
      saveState(state);
      renderAll();
      showToast('Datos importados.');
    } catch {
      showToast('No he podido importar ese JSON.');
    }
  };
  reader.readAsText(file);
}

function updateSeriesField(draftId, setIndex, field, value) {
  const item = draft.find((entry) => entry.id === draftId);
  if (!item || !item.sets[setIndex]) return;

  item.sets[setIndex][field] = value;
  const set = item.sets[setIndex];
  set.e1rm = estimateE1RM(set.weight, set.reps, set.actualRpe, item.effortTargetParsed);

  const e1rmEl = document.getElementById(`e1rm-${draftId}-${setIndex}`);
  if (e1rmEl) e1rmEl.textContent = set.e1rm ? formatKg(set.e1rm) : '—';

  const effortEl = document.getElementById(`effort-source-${draftId}-${setIndex}`);
  const effortInfo = resolveEffortForEstimation(set.actualRpe, item.effortTargetParsed);
  if (effortEl) effortEl.textContent = effortInfo.label;
}

function handleDraftAction(target) {
  const action = target.dataset.action;
  const draftId = target.dataset.draftId;
  const item = draft.find((entry) => entry.id === draftId);
  if (!item) return;

  if (action === 'mode') {
    item.chosenMode = target.value;
    if (item.chosenMode === 'existing' && !item.chosenExistingKey && item.suggestions[0]) {
      item.chosenExistingKey = item.suggestions[0].key;
    }
    renderDraftList(state, draft, els.draftList);
    return;
  }

  if (action === 'existing') {
    item.chosenExistingKey = target.value;
    return;
  }

  if (action === 'custom-name') {
    item.customName = target.value;
    return;
  }

  if (action === 'pick-suggestion') {
    item.chosenMode = 'existing';
    item.chosenExistingKey = target.dataset.exKey;
    renderDraftList(state, draft, els.draftList);
    return;
  }

  if (action === 'pick-new') {
    item.chosenMode = 'new';
    item.chosenExistingKey = '';
    renderDraftList(state, draft, els.draftList);
    return;
  }

  if (action === 'set-field') {
    updateSeriesField(draftId, Number(target.dataset.setIndex), target.dataset.field, target.value);
  }
}

function handleGlobalClick(target) {
  const action = target.dataset.action;
  if (action === 'select-exercise') {
    state.ui.selectedExerciseKey = target.dataset.exKey;
    saveState(state);
    renderExerciseList(state, els.exerciseList);
    renderDetails(state, {
      title: els.detailTitle,
      subtitle: els.detailSubtitle,
      stats: els.detailStats,
      chart: els.chart,
      recent: els.recentSets
    });
  }
}

els.parseBtn.addEventListener('click', () => {
  persistDraft();
  parseCurrentWorkout();
});
els.saveBtn.addEventListener('click', saveWorkout);
els.clearBtn.addEventListener('click', clearDraft);
els.exportBtn.addEventListener('click', exportData);
els.workoutText.addEventListener('input', persistDraft);
els.workoutDate.addEventListener('input', persistDraft);
els.similarityThreshold.addEventListener('input', () => {
  state.settings.similarityThreshold = Number(els.similarityThreshold.value);
  els.similarityValue.textContent = `${Math.round(state.settings.similarityThreshold * 100)}%`;
  saveState(state);
});
els.importInput.addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  if (file) importData(file);
  event.target.value = '';
});
els.draftList.addEventListener('input', (event) => {
  const target = event.target;
  if (target.matches('[data-action]')) handleDraftAction(target);
});
els.draftList.addEventListener('change', (event) => {
  const target = event.target;
  if (target.matches('[data-action]')) handleDraftAction(target);
});
document.body.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  if (target.closest('#draftList')) {
    handleDraftAction(target);
    return;
  }
  handleGlobalClick(target);
});

hydrateInputs();
renderAll();
