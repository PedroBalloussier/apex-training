// KPIs e blocos das métricas do admin: usados na aba e no PDF.
import { t, getLanguage } from '../i18n/index.js';
import { exerciseName } from '../data/catalog.js';
import { num, pct, kpiCard, kpiRatio, block, empty, bars, columns, table, shortDate,
  funnelBlock, retentionBlock, weeklyBlock, goalWeekBlock, weekdaysBlock, goalsBlock } from './metrics-view.js';

export const gymName = (g) => (g.id ? g.name : t('metrics.others'));
const evHint = (d) => (d.events_since ? t('metrics.since', { d: shortDate(d.events_since) }) : t('metrics.noEvents'));

export function kpiGrid(d, m) {
  const k = d.kpi;
  return `<div class="kpis admin-kpis">
    ${kpiRatio(t('metrics.kGoal'), k.goal_met, k.goal_base, m, t('metrics.kGoalHint'), t('metrics.personWeeks'))}
    ${kpiRatio(t('metrics.kAdh'), k.adh_done, k.adh_base, m, t('metrics.kAdhHint'), t('metrics.planned'))}
    ${kpiRatio(t('metrics.kTrained'), k.trained, k.accounts, m, t('metrics.kTrainedHint'), t('metrics.accounts'))}
    ${kpiRatio(t('metrics.kIdle'), k.idle, k.idle_base, m, t('metrics.kIdleHint'), t('metrics.whoTrained'))}
    ${kpiCard(t('metrics.kPres'), num(k.presences), t('metrics.kPresHint'))}
    ${kpiCard(t('metrics.kSign'), num(k.signups), t('metrics.inPeriod'))}
    ${k.starts ? kpiRatio(t('metrics.kDisc'), Math.min(k.discards, k.starts), k.starts, m, '', t('metrics.started')) : kpiCard(t('metrics.kDisc'), '—', evHint(d))}
    ${kpiRatio(t('metrics.kConsent'), k.consent_yes, k.accounts, m, t('metrics.kConsentHint'), t('metrics.accounts'))}
  </div>`;
}

/** Presenças, meta, funil e retenção: valem também para várias academias somadas. */
export const coreBlocks = (d, m) => weeklyBlock(d) + goalWeekBlock(d, m) + funnelBlock(d, m) + retentionBlock(d, m);

/** Uso, objetivos, dias, horários e listas de exercícios. */
export function detailBlocks(d, m) {
  const ev = evHint(d), lang = getLanguage(), wait = () => empty(t('metrics.waiting'));
  const ex = (l) => l.map((r) => ({ label: exerciseName(r.id, lang), n: r.n }));
  return block(t('metrics.featTitle'), t('metrics.featHint') + ' ' + ev, d.kpi.opened
    ? bars([...d.features].sort((a, b) => b.n - a.n).map((f) => ({ label: t('nav.' + f.k), n: f.n, base: d.kpi.opened })), m) : wait())
    + goalsBlock(d, m) + weekdaysBlock(d, m)
    + block(t('metrics.hoursTitle'), t('metrics.hoursHint') + ' ' + ev, d.hours.some(Boolean)
      ? columns(d.hours.map((v, h) => ({ label: h + 'h', value: v })).slice(5), { name: t('metrics.hoursTitle'), every: 3, showValues: false }) : wait())
    + (d.partialLists ? '' : block(t('metrics.exTitle'), t('metrics.exHint'), bars(ex(d.exercises), m))
      + block(t('metrics.swapTitle'), t('metrics.swapHint') + ' ' + ev, d.swaps.length ? bars(ex(d.swaps), m) : wait())
      + block(t('metrics.vidTitle'), ev, d.videos.length ? bars(ex(d.videos), m) : wait()));
}

export const gymsTable = (list, m) => table(
  [t('metrics.gym'), t('metrics.accountsH'), t('metrics.kTrained'), t('metrics.kPres'), t('metrics.kGoal')],
  list.map((g) => [gymName(g) + (g.test ? ` (${t('xpdf.testTag')})` : ''), num(g.accounts), m === 'pct' ? pct(g.trained, g.accounts) : num(g.trained), num(g.presences),
    g.base ? (m === 'pct' ? pct(g.met, g.base) : `${num(g.met)}/${num(g.base)}`) : '—']));

/** Soma academias diferentes. Cada pessoa está em uma só academia, então os números podem ser somados. */
export function combine(list) {
  if (list.length === 1) return list[0];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  return list.slice(1).reduce((a, b) => ({
    ...a,
    kpi: Object.fromEntries(Object.keys(a.kpi).map((k) => [k, a.kpi[k] + b.kpi[k]])),
    funnel: add(a.funnel, b.funnel), weekdays: add(a.weekdays, b.weekdays), hours: add(a.hours, b.hours),
    retention: a.retention.map((r, i) => ({ w: r.w, n: r.n + b.retention[i].n, base: r.base + b.retention[i].base })),
    weekly: a.weekly.map((w, i) => ({ w: w.w, presences: w.presences + b.weekly[i].presences, met: w.met + b.weekly[i].met, base: w.base + b.weekly[i].base })),
    features: a.features.map((f, i) => ({ k: f.k, n: f.n + b.features[i].n })),
    goals: [...a.goals, ...b.goals].reduce((o, g) => { const x = o.find((y) => y.k === g.k); if (x) x.n += g.n; else o.push({ ...g }); return o; }, []).sort((x, y) => y.n - x.n),
    partialLists: true // as listas de exercícios trazem só as 8 primeiras de cada academia: não se somam
  }), list[0]);
}

export const MIN_GROUP = 10;
const FIELDS = ['accounts', 'trained', 'presences', 'met', 'base'];
/**
 * Versão para mostrar a terceiros: academias com menos de 10 pessoas entram em "Outros".
 * Se nem "Outros" chegar a 10, esse grupo fica de fora. members: academias somadas em cada linha.
 */
export function shareable(gyms, min = MIN_GROUP) {
  const small = gyms.filter((g) => !g.id || g.accounts < min);
  const rows = gyms.filter((g) => g.id && g.accounts >= min).map((g) => ({ ...g, members: [g] }));
  const others = small.reduce((o, g) => { FIELDS.forEach((f) => { o[f] += g[f]; }); o.members.push(g); return o; }, { id: null, name: null, accounts: 0, trained: 0, presences: 0, met: 0, base: 0, members: [] });
  if (others.accounts >= min) rows.push(others);
  return { rows, left: others.accounts >= min ? 0 : others.accounts };
}
