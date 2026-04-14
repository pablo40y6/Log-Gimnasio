import { describeEffortTarget, resolveEffortForEstimation } from './effort.js';
import { escapeHtml, formatDate, formatKg, getCategoryLabel } from './utils.js';

export function renderStats(state, root) {
  const categories = ['sentadilla', 'banca', 'pesoMuerto'];
  const cards = categories.map((category) => {
    const matching = Object.values(state.exercises).filter((ex) => ex.category === category);
    const best = matching.flatMap((ex) => ex.records || []).reduce((acc, record) => Math.max(acc, Number(record.e1rm) || 0), 0);
    const baseline = Number(state.settings.baselines[category]) || 0;
    const diff = best ? best - baseline : null;
    return `
      <div class="stat-card">
        <div class="stat-label">${getCategoryLabel(category)}</div>
        <div class="stat-value">${best ? formatKg(best) : '—'}</div>
        <div class="stat-sub">Base ${baseline ? formatKg(baseline) : '—'} ${diff == null ? '' : `· ${diff >= 0 ? '+' : ''}${diff.toFixed(1).replace('.0', '')} kg`}</div>
      </div>
    `;
  }).join('');

  const totalWorkouts = state.workouts.length;
  const totalExercises = Object.keys(state.exercises).length;
  const totalRecords = Object.values(state.exercises).reduce((sum, ex) => sum + (ex.records || []).length, 0);

  root.innerHTML = cards + `
    <div class="stat-card">
      <div class="stat-label">Actividad</div>
      <div class="stat-value">${totalWorkouts}</div>
      <div class="stat-sub">${totalExercises} ejercicios · ${totalRecords} series</div>
    </div>
  `;
}

export function renderDraftList(state, draft, root) {
  if (!draft.length) {
    root.innerHTML = '<div class="empty">Aquí aparecerán las líneas parseadas.</div>';
    return;
  }

  const exerciseOptions = Object.values(state.exercises)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((item) => `<option value="${item.key}">${escapeHtml(item.name)}</option>`)
    .join('');

  root.innerHTML = draft.map((ex) => {
    const chosen = ex.chosenExistingKey ? state.exercises[ex.chosenExistingKey] : null;
    const suggestionBox = ex.suggestions.length ? `
      <div class="suggest-box">
        <div class="small"><strong>Ejercicios parecidos</strong></div>
        <div class="suggest-list">
          ${ex.suggestions.map((s) => `<button type="button" class="suggest-btn" data-action="pick-suggestion" data-draft-id="${ex.id}" data-ex-key="${s.key}">${escapeHtml(s.name)} · ${Math.round(s.score * 100)}%</button>`).join('')}
          <button type="button" class="suggest-btn" data-action="pick-new" data-draft-id="${ex.id}">Crear nuevo</button>
        </div>
      </div>` : '';

    return `
      <div class="card" data-draft-card-id="${ex.id}">
        <div class="section-head">
          <div>
            <h3>${escapeHtml(ex.nameRaw)}</h3>
            <div class="row" style="margin-top:8px;">
              <span class="pill">${ex.setsPlanned} x ${ex.repsPlanned}</span>
              <span class="pill">${escapeHtml(describeEffortTarget(ex.effortTargetParsed))}</span>
            </div>
          </div>
          <div class="muted small">${escapeHtml(ex.rawLine)}</div>
        </div>

        ${suggestionBox}

        <div class="form-grid">
          <label>
            Resolver como
            <select data-action="mode" data-draft-id="${ex.id}">
              <option value="new" ${ex.chosenMode === 'new' ? 'selected' : ''}>Ejercicio nuevo</option>
              <option value="existing" ${ex.chosenMode === 'existing' ? 'selected' : ''}>Ejercicio existente</option>
            </select>
          </label>
          ${ex.chosenMode === 'existing' ? `
            <label>
              Ejercicio existente
              <select data-action="existing" data-draft-id="${ex.id}">
                <option value="">Selecciona un ejercicio</option>
                ${exerciseOptions}
              </select>
            </label>
          ` : `
            <label>
              Nombre canónico
              <input data-action="custom-name" data-draft-id="${ex.id}" value="${escapeHtml(ex.customName)}" />
            </label>
          `}
        </div>

        ${ex.chosenMode === 'existing' && chosen ? `<div class="muted small">Se guardará como <strong>${escapeHtml(chosen.name)}</strong>.</div>` : ''}
        <div class="muted small">Si dejas vacío el RPE observado, usa automáticamente <strong>${escapeHtml(describeEffortTarget(ex.effortTargetParsed))}</strong>.</div>

        <div class="series-grid">
          ${ex.sets.map((set, index) => {
            const effortInfo = resolveEffortForEstimation(set.actualRpe, ex.effortTargetParsed);
            return `
              <div class="series-item" data-series-wrap="${ex.id}-${index}">
                <div class="series-top">
                  <strong>Serie #${set.setNumber}</strong>
                  <div class="e1rm-value" id="e1rm-${ex.id}-${index}">${set.e1rm ? formatKg(set.e1rm) : '—'}</div>
                </div>
                <div class="series-fields">
                  <label>
                    Peso
                    <input inputmode="decimal" type="number" step="0.5" min="0" data-action="set-field" data-draft-id="${ex.id}" data-set-index="${index}" data-field="weight" value="${set.weight}" placeholder="kg" />
                  </label>
                  <label>
                    Reps reales
                    <input inputmode="numeric" type="number" step="1" min="1" data-action="set-field" data-draft-id="${ex.id}" data-set-index="${index}" data-field="reps" value="${set.reps}" />
                  </label>
                  <label>
                    RPE observado
                    <input inputmode="decimal" type="number" step="0.5" min="5" max="10" data-action="set-field" data-draft-id="${ex.id}" data-set-index="${index}" data-field="actualRpe" value="${set.actualRpe}" placeholder="opcional" />
                  </label>
                </div>
                <div class="muted small" id="effort-source-${ex.id}-${index}">${escapeHtml(effortInfo.label)}</div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');

  draft.forEach((ex) => {
    if (ex.chosenMode === 'existing' && ex.chosenExistingKey) {
      const select = root.querySelector(`select[data-action="existing"][data-draft-id="${ex.id}"]`);
      if (select) select.value = ex.chosenExistingKey;
    }
  });
}

export function renderHistory(state, root) {
  if (!state.workouts.length) {
    root.innerHTML = '<div class="empty">Todavía no hay entrenos guardados.</div>';
    return;
  }
  const items = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  root.innerHTML = items.map((workout) => `
    <div class="card">
      <div class="history-row">
        <strong>${formatDate(workout.date)}</strong>
        <span class="muted small">${workout.entries.length} ejercicios</span>
      </div>
      <div class="row" style="margin-top:10px;">
        ${workout.entries.map((entry) => {
          const best = (entry.sets || []).reduce((max, set) => Math.max(max, Number(set.e1rm) || 0), 0);
          return `<span class="pill clickable" data-action="select-exercise" data-ex-key="${entry.exerciseKey}">${escapeHtml(entry.displayName)}${best ? ` · ${formatKg(best)}` : ''}</span>`;
        }).join('')}
      </div>
    </div>
  `).join('');
}

export function renderExerciseList(state, root) {
  const exercises = Object.values(state.exercises)
    .map((ex) => {
      const best = (ex.records || []).reduce((acc, record) => Math.max(acc, Number(record.e1rm) || 0), 0);
      const latest = [...(ex.records || [])].sort((a, b) => b.date.localeCompare(a.date))[0] || null;
      return { ...ex, best, latest };
    })
    .sort((a, b) => (Number(b.best) || 0) - (Number(a.best) || 0));

  if (!exercises.length) {
    root.innerHTML = '<div class="empty">Aún no hay ejercicios consolidados.</div>';
    return;
  }

  root.innerHTML = exercises.map((ex) => `
    <div class="card clickable ${state.ui.selectedExerciseKey === ex.key ? 'highlight' : ''}" data-action="select-exercise" data-ex-key="${ex.key}">
      <div class="exercise-row">
        <div>
          <strong>${escapeHtml(ex.name)}</strong>
          <div class="muted small">${getCategoryLabel(ex.category)} · ${(ex.records || []).length} series</div>
        </div>
        <div style="text-align:right;">
          <strong>${ex.best ? formatKg(ex.best) : '—'}</strong>
          <div class="muted small">${ex.latest ? formatDate(ex.latest.date) : '—'}</div>
        </div>
      </div>
    </div>
  `).join('');
}

export function renderDetails(state, refs) {
  const exercise = state.ui.selectedExerciseKey ? state.exercises[state.ui.selectedExerciseKey] : null;
  refs.title.textContent = exercise ? exercise.name : 'Detalle del ejercicio';
  refs.subtitle.textContent = exercise ? `${getCategoryLabel(exercise.category)} · ${(exercise.records || []).length} series guardadas` : 'Selecciona un ejercicio.';

  if (!exercise) {
    refs.stats.innerHTML = '';
    refs.recent.innerHTML = '<div class="empty">Nada seleccionado.</div>';
    drawChart(refs.chart, []);
    return;
  }

  const records = exercise.records || [];
  const best = records.reduce((acc, record) => Math.max(acc, Number(record.e1rm) || 0), 0);
  const groupedMap = new Map();
  for (const record of records) {
    const current = groupedMap.get(record.date);
    if (!current || Number(record.e1rm) > Number(current.e1rm)) groupedMap.set(record.date, record);
  }
  const grouped = [...groupedMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const latest = [...records].sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  const delta = grouped.length >= 2 ? Number(grouped.at(-1).e1rm) - Number(grouped[0].e1rm) : null;

  refs.stats.innerHTML = `
    <div class="stat-card"><div class="stat-label">Mejor e1RM</div><div class="stat-value">${best ? formatKg(best) : '—'}</div></div>
    <div class="stat-card"><div class="stat-label">Último registro</div><div class="stat-value">${latest ? formatKg(latest.e1rm) : '—'}</div><div class="stat-sub">${latest ? formatDate(latest.date) : '—'}</div></div>
    <div class="stat-card"><div class="stat-label">Cambio</div><div class="stat-value">${delta == null ? '—' : `${delta >= 0 ? '+' : ''}${delta.toFixed(1).replace('.0','')} kg`}</div></div>
  `;

  refs.recent.innerHTML = records.length ? `
    <table>
      <thead>
        <tr><th>Fecha</th><th>Serie</th><th>Peso</th><th>Reps</th><th>RPE</th><th>e1RM</th></tr>
      </thead>
      <tbody>
        ${[...records].sort((a, b) => b.date.localeCompare(a.date) || (b.setNumber || 0) - (a.setNumber || 0)).slice(0, 8).map((record) => `
          <tr>
            <td>${formatDate(record.date)}</td>
            <td>#${record.setNumber}</td>
            <td>${formatKg(record.weight)}</td>
            <td>${record.reps}</td>
            <td>${record.actualRpe || '—'}</td>
            <td><strong>${formatKg(record.e1rm)}</strong></td>
          </tr>`).join('')}
      </tbody>
    </table>` : '<div class="empty">Sin series guardadas.</div>';

  drawChart(refs.chart, grouped.map((item) => ({ label: formatDate(item.date), value: Number(item.e1rm) })));
}

export function drawChart(canvas, points) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  ctx.fillRect(0, 0, width, height);

  if (!points.length) {
    ctx.fillStyle = 'rgba(159,176,209,0.9)';
    ctx.font = '16px sans-serif';
    ctx.fillText('Sin datos para la gráfica', 24, 40);
    return;
  }

  const padding = { top: 24, right: 20, bottom: 42, left: 54 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const yMin = Math.max(0, Math.floor((min - 5) / 5) * 5);
  const yMax = Math.ceil((max + 5) / 5) * 5;
  const yRange = Math.max(1, yMax - yMin);

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (innerH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
    const value = yMax - (yRange / 4) * i;
    ctx.fillStyle = 'rgba(159,176,209,0.9)';
    ctx.font = '12px sans-serif';
    ctx.fillText(value.toFixed(0), 10, y + 4);
  }

  const coords = points.map((point, index) => {
    const x = padding.left + (points.length === 1 ? innerW / 2 : (innerW * index) / (points.length - 1));
    const y = padding.top + innerH - (((point.value - yMin) / yRange) * innerH);
    return { ...point, x, y };
  });

  ctx.strokeStyle = '#78a8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  coords.forEach((p, index) => {
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  coords.forEach((p) => {
    ctx.fillStyle = '#9a7cff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(159,176,209,0.85)';
  ctx.font = '11px sans-serif';
  coords.forEach((p, index) => {
    if (points.length > 7 && index % 2 !== 0) return;
    ctx.fillText(p.label, Math.max(8, p.x - 22), height - 14);
  });
}
