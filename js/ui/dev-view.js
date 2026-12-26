// Blocos do desenvolvimento do aluno: usados na página do aluno e no PDF do personal.
import { t, getLanguage } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { getSettings } from '../data/settings.js';
import { formatWeight, formatDuration } from '../utils/units.js';
import { exerciseName } from '../data/catalog.js';
import { num, pct, kpiCard, kpiRatio, block, empty, bars, columns, table, shortDate } from './metrics-view.js';

const lang = () => getLanguage();
const isoOf = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dec = (v, n = 1) => new Intl.NumberFormat(lang() === 'en' ? 'en-GB' : 'pt-BR', { maximumFractionDigits: n }).format(v);
const signed = (v, n = 1) => (Math.round(v * 10 ** n) > 0 ? '+' : '') + dec(v, n);
const name = (id) => exerciseName(id, lang());
const strengthVal = (s, v) => (s.kind === 'load' ? formatWeight(Math.round(v * 2) / 2, getSettings().weightUnit, lang()) : `${dec(v)} reps`);

/** Frases com o que conversar: até 4, problemas primeiro. */
export function devPhrases(d) {
  const out = [];
  const rate = d.adh.planned ? d.adh.done / d.adh.planned : null;
  const before = d.prev && d.prev.planned ? d.prev.done / d.prev.planned : null;
  if (d.drop) out.push(t('dev.pDrop', { a: dec(d.drop.before), b: dec(d.drop.recent) }));
  else if (d.adh.planned >= 3 && rate < 0.6) out.push(t('dev.pLow', { n: d.adh.done, b: d.adh.planned }));
  const flat = d.strength.filter((s) => s.status === 'flat' || s.status === 'down');
  if (flat.length) out.push(t(flat[0].status === 'down' ? 'dev.pDown' : 'dev.pFlat', { e: name(flat[0].id), w: Math.max(1, Math.round(flat[0].span / 7)) }));
  if (d.skipped.length) out.push(t('dev.pSkip', { e: name(d.skipped[0].id), n: d.skipped[0].missed, b: d.skipped[0].total }));
  const gap = d.muscles.filter((m) => m.direct && m.planned >= 6 && m.done / m.planned < 0.6).sort((a, b) => a.done / a.planned - b.done / b.planned)[0];
  if (gap && rate >= 0.6) out.push(t('dev.pGap', { m: t('muscles.' + gap.k), n: num(gap.done), b: num(gap.planned) }));
  const up = [...d.strength].filter((s) => s.status === 'up').sort((a, b) => b.pct - a.pct)[0];
  const good = [];
  if (d.adh.planned >= 3 && rate >= 0.8) good.push(t('dev.pGood', { n: d.adh.done, b: d.adh.planned }));
  else if (before != null && rate - before >= 0.15) good.push(t('dev.pBetter', { a: pct(d.prev.done, d.prev.planned), b: pct(d.adh.done, d.adh.planned) }));
  if (up) good.push(t('dev.pUp', { e: name(up.id), p: Math.round(up.pct) }));
  return [...out.slice(0, 4 - Math.min(1, good.length)), ...good].slice(0, 4);
}

export function devKpis(d, mode) {
  const up = d.strength.filter((s) => s.status === 'up').length;
  const a = kpiRatio(t('metrics.kAdh'), d.adh.done, d.adh.planned, mode, t('metrics.kAdhHint'), t('metrics.planned'));
  const prev = d.prev && d.prev.planned ? `<span class="kpi-sub">${esc(t('dev.before', { v: pct(d.prev.done, d.prev.planned) }))}</span>` : '';
  return `<div class="kpis admin-kpis">${a.replace(/<\/div>$/, prev + '</div>')}
    ${kpiRatio(t('metrics.kGoal'), d.goal.met, d.goal.base, mode, '', t('dev.weeks'))}
    ${kpiRatio(t('dev.kUp'), up, d.strength.length, mode, t('dev.kUpHint'), t('dev.exercises'))}
    ${kpiCard(t('dev.kTime'), d.avgSec ? formatDuration(Math.round(d.avgSec / 60) * 60, lang()) : '—', t('dev.kTimeSub', { n: d.count }))}</div>`;
}

export const devSections = {
  weekly: (d) => block(t('dev.weekly'), t('dev.weeklyHint'), d.count ? columns(d.weekly.map((w) => ({ label: shortDate(isoOf(w.start)), value: w.value })), { name: t('dev.weekly') }) : empty()),
  strength: (d) => block(t('dev.strength'), t('dev.strengthHint'), d.strength.length ? table(
    [t('report.exercise'), t('dev.first'), t('dev.last'), t('report.change'), t('dev.state')],
    d.strength.slice(0, 12).map((s) => [name(s.id), strengthVal(s, s.first), strengthVal(s, s.last), signed(s.pct, 0) + '%', t('dev.st.' + s.status)])) : empty(t('dev.noStrength'))),
  muscles: (d, mode) => block(t('dev.muscles'), t('dev.musclesHint'), d.muscles.length
    ? bars(d.muscles.map((m) => ({ label: t('muscles.' + m.k), n: m.done, base: m.planned || undefined })), mode) || empty() : empty()),
  skipped: (d, mode) => block(t('dev.skipped'), t('dev.skippedHint'), d.skipped.length
    ? bars(d.skipped.map((s) => ({ label: name(s.id), n: s.missed, base: s.total })), mode) : empty(t('dev.noSkipped'))),
  body: (d) => block(t('personal.body'), t('dev.bodyHint'), d.body.length ? table([t('dev.measure'), t('dev.first'), t('dev.last'), t('report.change')],
    d.body.map((b) => { const u = b.k === 'weight_kg' ? ' kg' : b.k === 'body_fat_pct' ? '%' : ' cm';
      return [t('body.' + b.k), b.many ? dec(b.first) + u : '—', dec(b.last) + u, b.many ? signed(b.last - b.first) + u : '—']; })) : empty(t('dev.noBody')))
};
export { num };
