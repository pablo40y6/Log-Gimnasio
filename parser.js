import { parseEffortTarget } from './effort.js';

export function parsePrescriptionLine(line) {
  const cleaned = line.trim();
  if (!cleaned) return null;
  const match = cleaned.match(/^(.*?)\s+(\d+)\s*x\s*(\d+)(?:\s+(.+))?$/i);
  if (!match) {
    return {
      rawLine: cleaned,
      nameRaw: cleaned,
      setsPlanned: 1,
      repsPlanned: 1,
      effortTargetText: '',
      effortTargetParsed: parseEffortTarget(''),
      parseOk: false
    };
  }
  const effortTargetText = (match[4] || '').trim();
  return {
    rawLine: cleaned,
    nameRaw: match[1].trim(),
    setsPlanned: Number(match[2]),
    repsPlanned: Number(match[3]),
    effortTargetText,
    effortTargetParsed: parseEffortTarget(effortTargetText),
    parseOk: true
  };
}

export function parseWorkoutText(text, findSimilarExercises, similarityThreshold) {
  return text
    .split(/\n+/)
    .map(parsePrescriptionLine)
    .filter(Boolean)
    .map((item) => {
      const suggestions = findSimilarExercises(item.nameRaw);
      const bestSuggestion = suggestions[0];
      const chooseExisting = bestSuggestion && bestSuggestion.score >= similarityThreshold;
      return {
        id: crypto.randomUUID(),
        ...item,
        chosenMode: chooseExisting ? 'existing' : 'new',
        chosenExistingKey: chooseExisting ? bestSuggestion.key : '',
        customName: item.nameRaw,
        suggestions,
        sets: Array.from({ length: item.setsPlanned }, (_, index) => ({
          setNumber: index + 1,
          weight: '',
          reps: item.repsPlanned,
          actualRpe: '',
          e1rm: null
        }))
      };
    });
}
