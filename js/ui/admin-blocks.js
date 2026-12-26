// KPIs e blocos das métricas do admin: usados na aba e no PDF.
import { t, getLanguage } from '../i18n/index.js';
import { exerciseName } from '../data/catalog.js';
import { num, pct, kpiCard, kpiRatio, block, empty, bars, columns, table, shortDate,
  funnelBlock, retentionBlock, weeklyBlock, goalWeekBlock, weekdaysBlock, goalsBlock, goalName } from './metrics-view.js';
import { esc } from '../utils/dom.js';
import { tl } from '../i18n/index.js';
import { workHeat, stationHeat, sumHeat, peakText } from './heat-view.js';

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
export function detailBlocks(d, m, { top = 8, share = false, day = '', tools = false } = {}) {
  const ev = evHint(d), lang = getLanguage(), wait = () => empty(t('metrics.waiting'));
  const ex = (l) => l.slice(0, top).map((r) => ({ label: exerciseName(r.id, lang), n: r.n }));
  return workHeat(d.heat, m) + stationHeat(d.heat, m, { day, tools })
    + riskBlock(d, m) + trendBlock(d, m) + coachBlock(d, m, share)
    + block(t('metrics.featTitle'), t('metrics.featHint') + ' ' + ev, d.kpi.opened
    ? bars([...d.features].sort((a, b) => b.n - a.n).map((f) => ({ label: t('nav.' + f.k), n: f.n, base: d.kpi.opened })), m) : wait())
    + goalsBlock(d, m) + weekdaysBlock(d, m)
    + block(t('metrics.hoursTitle'), t('metrics.hoursHint') + ' ' + ev, d.hours.some(Boolean)
      ? columns(d.hours.map((v, h) => ({ label: h + 'h', value: v })).slice(5), { name: t('metrics.hoursTitle'), every: 3, showValues: false }) : wait())
    + block(t('metrics.exTitle'), t('metrics.exHint'), bars(ex(d.exercises), m))
    + block(t('metrics.swapTitle'), t('metrics.swapHint') + ' ' + ev, d.swaps.length ? bars(ex(d.swaps), m) : wait())
    + block(t('metrics.vidTitle'), ev, d.videos.length ? bars(ex(d.videos), m) : wait());
}

export const gymsTable = (list, m) => table(
  [t('metrics.gym'), t('metrics.accountsH'), t('metrics.kTrained'), t('metrics.kPres'), t('metrics.kGoal')],
  list.map((g) => [gymName(g) + (g.test ? ` (${t('xpdf.testTag')})` : ''), num(g.accounts), m === 'pct' ? pct(g.trained, g.accounts) : num(g.trained), num(g.presences),
    g.base ? (m === 'pct' ? pct(g.met, g.base) : `${num(g.met)}/${num(g.base)}`) : '—']));

const sumObj = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]));
/** Junta duas listas pela chave, somando os campos. */
function join(a, b, key, fields = ['n']) {
  const out = new Map(a.map((x) => [x[key], { ...x }]));
  for (const x of b) { const y = out.get(x[key]); if (y) fields.forEach((f) => { y[f] += x[f]; }); else out.set(x[key], { ...x }); }
  return [...out.values()].sort((x, y) => y[fields[0]] - x[fields[0]]);
}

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
    goals: join(a.goals, b.goals, 'k'), goals_new: join(a.goals_new, b.goals_new, 'k'), goals_old: join(a.goals_old, b.goals_old, 'k'),
    exercises: join(a.exercises, b.exercises, 'id'), swaps: join(a.swaps, b.swaps, 'id'), videos: join(a.videos, b.videos, 'id'),
    heat: sumHeat(a.heat, b.heat),
    risk: sumObj(a.risk, b.risk), coached: sumObj(a.coached, b.coached),
    coaches: join(a.coaches, b.coaches, 'id', ['students', 'trained', 'done', 'planned', 'risk']).sort((x, y) => String(x.name).localeCompare(String(y.name)))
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

/* ---------- Sinais de abandono, objetivos e personais ---------- */
const riskTotal = (d) => d.risk.absent + d.risk.newbie + d.risk.drop;
export const riskBlock = (d, m) => block(t('ins.riskTitle'), t('ins.riskHint'), riskTotal(d)
  ? bars(['newbie', 'absent', 'drop'].map((k) => ({ label: t('ins.risk.' + k), n: d.risk[k], base: d.kpi.accounts })), m) : d.retention.some((r) => r.base) || d.kpi.presences ? `<p class="m-ok">${esc(t('ins.noRisk'))}</p>` : empty(t('ins.noTrain')));

const tot = (l) => l.reduce((a, g) => a + g.n, 0);
export function trendBlock(d, m) {
  const a = tot(d.goals_old), b = tot(d.goals_new);
  if (!a || !b) return block(t('ins.trendTitle'), t('ins.trendHint'), empty(t(a ? 'ins.noNew' : 'ins.noOld')));
  const keys = [...new Set([...d.goals_old, ...d.goals_new].map((g) => g.k))], of = (l, k) => l.find((g) => g.k === k)?.n || 0;
  const v = (n, base) => (m === 'pct' ? pct(n, base) : num(n));
  return block(t('ins.trendTitle'), t('ins.trendHint'), table([t('gdemo.goal'), `${t('gdemo.old')} (${num(a)})`, `${t('gdemo.new')} (${num(b)})`],
    keys.map((k) => [goalName(k), v(of(d.goals_old, k), a), v(of(d.goals_new, k), b)])));
}

/** Por personal: nomes só no uso interno. Para terceiros, apenas com x sem personal, com 10 pessoas ou mais em cada lado. */
export function coachBlock(d, m, share) {
  const c = d.coached, others = d.kpi.accounts - c.n;
  if (share && (c.n < MIN_GROUP || others < MIN_GROUP)) return '';
  if (!c.n) return block(t('ins.coachTitle'), '', empty(t('ins.noCoach')));
  const adh = (a, b) => (b ? (m === 'pct' ? pct(a, b) : `${num(a)}/${num(b)}`) : '—');
  const rows = share ? [] : d.coaches.map((x) => [x.name, num(x.students), adh(x.done, x.planned), m === 'pct' ? pct(x.trained, x.students) : num(x.trained), m === 'pct' ? pct(x.risk, x.students) : num(x.risk)]);
  const head = [t('ins.group'), t('gdemo.students'), t('metrics.kAdh')];
  return block(t('ins.coachTitle'), t(share ? 'ins.coachHintShare' : 'ins.coachHint'),
    table(head, [[t('ins.with'), num(c.n), adh(c.done, c.planned)], [t('ins.without'), num(others), adh(c.odone, c.oplanned)]])
    + (rows.length ? table([t('gdemo.coach'), t('gdemo.students'), t('metrics.kAdh'), t('metrics.kTrained'), t('gdemo.kRisk')], rows) : ''), 'm-wide');
}

/* ---------- O que os números mostram ---------- */
/** Até 5 frases, das mais urgentes às demais. Só fala do que tem base suficiente. */
export function insights(d, share = false) {
  const out = [], k = d.kpi, [, , plan, first] = d.funnel;
  if (plan >= 3 && first / plan < 0.5) out.push(first ? t('ins.start', { p: num(plan), n: num(first) }) : t('ins.startNone', { p: num(plan) }));
  const r = riskTotal(d);
  if (r && k.accounts) { const why = ['newbie', 'absent', 'drop'].sort((a, b) => d.risk[b] - d.risk[a])[0]; out.push(t('ins.atRisk', { n: num(r), b: num(k.accounts), w: t('ins.riskWhy.' + why) })); }
  const w = d.weekly.map((x) => x.presences), sum = (l) => l.reduce((a, b) => a + b, 0);
  if (w.length >= 8) { const now = sum(w.slice(-4)), old = sum(w.slice(-8, -4)); if (old >= 8 && Math.abs(now - old) / old >= 0.15) out.push(t(now > old ? 'ins.up' : 'ins.down', { p: Math.round((Math.abs(now - old) / old) * 100), a: num(old), b: num(now) })); }
  if (k.adh_base >= 10) { const a = k.adh_done / k.adh_base; if (a < 0.6 || a >= 0.8) out.push(t(a < 0.6 ? 'ins.adhLow' : 'ins.adhHigh', { p: pct(k.adh_done, k.adh_base), n: num(k.adh_done), b: num(k.adh_base) })); }
  const c = d.coached;
  if (c.n >= (share ? MIN_GROUP : 3) && (!share || k.accounts - c.n >= MIN_GROUP) && c.planned >= 20 && c.oplanned >= 20 && Math.abs(c.done / c.planned - c.odone / c.oplanned) >= 0.1) out.push(t('ins.coached', { a: pct(c.done, c.planned), b: pct(c.odone, c.oplanned) }));
  const a = tot(d.goals_old), b = tot(d.goals_new);
  if (a >= 10 && b >= 10) {
    const x = d.goals_new.map((g) => ({ g, diff: g.n / b - (d.goals_old.find((y) => y.k === g.k)?.n || 0) / a })).sort((p, q) => q.diff - p.diff)[0];
    if (x && x.diff >= 0.08) out.push(t('ins.goal', { g: goalName(x.g.k), a: Math.round((x.g.n / b) * 100) + '%', b: Math.round((x.g.n / b - x.diff) * 100) + '%' }));
  }
  if (d.swaps[0] && d.swaps[0].n >= 5) out.push(t('ins.swap', { e: exerciseName(d.swaps[0].id, getLanguage()), n: num(d.swaps[0].n) }));
  const wd = sum(d.weekdays), best = d.weekdays.indexOf(Math.max(...d.weekdays));
  if (peakText(d.heat)) out.push(peakText(d.heat));
  else if (wd >= 20) out.push(t('ins.day', { d: tl('weekdaysLong')[(best + 1) % 7], p: pct(d.weekdays[best], wd) }));
  return out.slice(0, 5);
}
export function insightsHtml(d, share = false) {
  const l = insights(d, share), small = d.kpi.accounts > 0 && d.kpi.accounts < 30;
  if (!l.length && !small) return '';
  return `<div class="card m-block ins-card"><div class="m-head"><h3>${esc(t('ins.title'))}</h3></div>
    ${l.length ? `<ul class="rep-phrases">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${small ? `<p class="setting-hint">${esc(t('ins.small', { n: num(d.kpi.accounts) }))}</p>` : ''}</div>`;
}

/** Tira do papel os blocos sem dados e lista todos num quadro, com o motivo. */
export function pendingBox(page) {
  const none = [...page.querySelectorAll('.m-grid > .m-block')].filter((b) => !b.querySelector('.m-bar, .m-cols, table, .m-ok, .hm'));
  if (!none.length) return;
  const by = new Map();
  for (const b of none) { const why = b.querySelector('.m-empty')?.textContent || t('ins.noTrain'); by.set(why, [...(by.get(why) || []), b.querySelector('h3').textContent]); b.remove(); }
  const box = document.createElement('div');
  box.className = 'card m-block rep-pending';
  box.innerHTML = `<div class="m-head"><h3>${esc(t('ins.pending'))}</h3></div><dl>${[...by].map(([why, l]) => `<dt>${esc(l.join(', '))}</dt><dd>${esc(why)}</dd>`).join('')}</dl>`;
  page.querySelector('.m-grid').after(box);
}

/** Todos os KPIs numa linha por academia, para o CSV. */
export function kpiCsv(rows) { // rows: [{ g, d }]
  const p = (n, b) => (b ? Math.round((n / b) * 1000) / 10 : null), wd = tl('weekdays'), fn = tl('metrics.funnel');
  const goals = ['hypertrophy', 'strength', 'endurance', 'fat_loss', 'general'];
  const cols = [
    [t('metrics.gym'), ({ g }) => gymName(g)], [t('metrics.accountsH'), ({ d }) => d.kpi.accounts],
    [t('metrics.kTrained'), ({ d }) => d.kpi.trained], [t('metrics.kTrained') + ' %', ({ d }) => p(d.kpi.trained, d.kpi.accounts)],
    [t('metrics.kPres'), ({ d }) => d.kpi.presences],
    [t('metrics.goalWeeks'), ({ d }) => d.kpi.goal_met], [t('metrics.baseWeeks'), ({ d }) => d.kpi.goal_base], [t('metrics.kGoal') + ' %', ({ d }) => p(d.kpi.goal_met, d.kpi.goal_base)],
    [t('ins.csvDone'), ({ d }) => d.kpi.adh_done], [t('ins.csvPlanned'), ({ d }) => d.kpi.adh_base], [t('metrics.kAdh') + ' %', ({ d }) => p(d.kpi.adh_done, d.kpi.adh_base)],
    [t('metrics.kIdle'), ({ d }) => d.kpi.idle],
    ...['newbie', 'absent', 'drop'].map((k) => [`${t('ins.riskTitle')}: ${t('ins.risk.' + k)}`, ({ d }) => d.risk[k]]),
    ...fn.map((l, i) => [`${t('ins.csvNew')}: ${l}`, ({ d }) => d.funnel[i]]),
    ...[0, 1, 2, 3].flatMap((i) => [[({ d }) => `${t('metrics.retTitle')}: ${t('metrics.weekN', { n: d.retention[i].w })}`, ({ d }) => d.retention[i].n], [({ d }) => `${t('metrics.weekN', { n: d.retention[i].w })}: base`, ({ d }) => d.retention[i].base]]),
    ...goals.map((k) => [`${t('metrics.goalsTitle')}: ${goalName(k)}`, ({ d }) => d.goals.find((x) => x.k === k)?.n || 0]),
    ...[1, 2, 3, 4, 5, 6, 0].map((w, i) => [`${t('metrics.kPres')}: ${wd[w]}`, ({ d }) => d.weekdays[i]]),
    [t('ins.with'), ({ d }) => d.coached.n],
    [t('metrics.kConsent'), ({ d }) => d.kpi.consent_yes], [t('ins.csvOpened'), ({ d }) => d.kpi.opened], [t('ins.csvStarts'), ({ d }) => d.kpi.starts], [t('metrics.kDisc'), ({ d }) => d.kpi.discards],
    ...rows[0].d.features.map((f, i) => [`${t('metrics.featTitle')}: ${t('nav.' + f.k)}`, ({ d }) => d.features[i].n])
  ];
  return [cols.map(([h]) => (typeof h === 'function' ? h(rows[0]) : h)), ...rows.map((r) => cols.map(([, f]) => f(r)))];
}
