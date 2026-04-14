export function parseEffortTarget(text = '') {
  const raw = text.trim();
  const normalized = raw.toLowerCase().replace(',', '.');

  if (!normalized) {
    return { type: 'none', raw: '' };
  }

  let match = normalized.match(/^@\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const low = Number(match[1]);
    const high = Number(match[2]);
    const value = (low + high) / 2;
    return {
      type: 'rpe-range',
      low,
      high,
      value,
      raw,
      label: `RPE ${low}-${high} (media ${value})`
    };
  }

  match = normalized.match(/^@\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const value = Number(match[1]);
    return {
      type: 'rpe',
      value,
      raw,
      label: `RPE ${value}`
    };
  }

  match = normalized.match(/^rpe\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const low = Number(match[1]);
    const high = Number(match[2]);
    const value = (low + high) / 2;
    return {
      type: 'rpe-range',
      low,
      high,
      value,
      raw,
      label: `RPE ${low}-${high} (media ${value})`
    };
  }

  match = normalized.match(/^rpe\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const value = Number(match[1]);
    return {
      type: 'rpe',
      value,
      raw,
      label: `RPE ${value}`
    };
  }

  match = normalized.match(/^(?:rir\s*)?(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const low = Number(match[1]);
    const high = Number(match[2]);
    const value = (low + high) / 2;
    return {
      type: 'rir-range',
      low,
      high,
      value,
      raw,
      label: `RIR ${low}-${high} (media ${value})`
    };
  }

  match = normalized.match(/^(?:rir\s*)?(\d+(?:\.\d+)?)$/);
  if (match) {
    const value = Number(match[1]);
    return {
      type: 'rir',
      value,
      raw,
      label: `RIR ${value}`
    };
  }

  return {
    type: 'unknown',
    raw,
    label: raw
  };
}

export function describeEffortTarget(effortTargetParsed) {
  if (!effortTargetParsed || effortTargetParsed.type === 'none') {
    return 'Sin objetivo de RPE/RIR';
  }
  return effortTargetParsed.label || effortTargetParsed.raw || 'Sin objetivo de RPE/RIR';
}

export function resolveEffortForEstimation(actualRpe, effortTargetParsed) {
  if (actualRpe !== '' && actualRpe != null && !Number.isNaN(Number(actualRpe))) {
    return {
      source: 'actual-rpe',
      rpe: Number(actualRpe),
      label: `RPE real ${Number(actualRpe)}`
    };
  }

  if (!effortTargetParsed || effortTargetParsed.type === 'none' || effortTargetParsed.type === 'unknown') {
    return {
      source: 'none',
      label: 'Sin referencia de esfuerzo'
    };
  }

  if (effortTargetParsed.type === 'rpe' || effortTargetParsed.type === 'rpe-range') {
    return {
      source: 'target-rpe',
      rpe: Number(effortTargetParsed.value),
      label: `Objetivo ${effortTargetParsed.label}`
    };
  }

  if (effortTargetParsed.type === 'rir' || effortTargetParsed.type === 'rir-range') {
    return {
      source: 'target-rir',
      rir: Number(effortTargetParsed.value),
      label: `Objetivo ${effortTargetParsed.label}`
    };
  }

  return {
    source: 'none',
    label: 'Sin referencia de esfuerzo'
  };
}

export function estimateE1RM(weight, reps, actualRpe, effortTargetParsed) {
  const w = Number(weight);
  const r = Number(reps);

  if (!w || !r) return null;

  const effort = resolveEffortForEstimation(actualRpe, effortTargetParsed);

  if (effort.rpe != null && !Number.isNaN(Number(effort.rpe))) {
    const rir = Math.max(0, 10 - Number(effort.rpe));
    return w * (1 + ((r + rir) / 30));
  }

  if (effort.rir != null && !Number.isNaN(Number(effort.rir))) {
    return w * (1 + ((r + Number(effort.rir)) / 30));
  }

  return w * (1 + (r / 30));
}