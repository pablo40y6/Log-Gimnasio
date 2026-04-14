export function normalizeText(text = '') {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[()\[\]{}.,;:+_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(text = '') {
  return normalizeText(text)
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatKg(value) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return `${Number(value).toFixed(1).replace('.0', '')} kg`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(`${dateStr}T12:00:00`);
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}

export function levenshtein(a, b) {
  const s = normalizeText(a);
  const t = normalizeText(b);
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const dp = Array.from({ length: s.length + 1 }, () => Array(t.length + 1).fill(0));
  for (let i = 0; i <= s.length; i++) dp[i][0] = i;
  for (let j = 0; j <= t.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[s.length][t.length];
}

export function similarityScore(a, b) {
  const aa = normalizeText(a);
  const bb = normalizeText(b);
  if (!aa || !bb) return 0;
  if (aa === bb) return 1;
  const tokensA = new Set(aa.split(' '));
  const tokensB = new Set(bb.split(' '));
  const intersection = [...tokensA].filter((token) => tokensB.has(token)).length;
  const union = new Set([...tokensA, ...tokensB]).size || 1;
  const jaccard = intersection / union;
  const lev = levenshtein(aa, bb);
  const levNormalized = 1 - lev / Math.max(aa.length, bb.length, 1);
  return (jaccard * 0.55) + (levNormalized * 0.45);
}

export function detectCategory(name = '') {
  const n = normalizeText(name);
  if (/(low bar|high bar|squat|sentadilla|hatfield)/.test(n)) return 'sentadilla';
  if (/(bench|banca|bp|press banca)/.test(n)) return 'banca';
  if (/(deadlift|peso muerto|dl conv|dl|convencional)/.test(n)) return 'pesoMuerto';
  return 'otros';
}

export function getCategoryLabel(category) {
  return {
    sentadilla: 'Sentadilla',
    banca: 'Banca',
    pesoMuerto: 'Peso muerto',
    otros: 'Otros'
  }[category] || 'Otros';
}
