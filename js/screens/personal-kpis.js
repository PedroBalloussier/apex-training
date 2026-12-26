// KPIs do personal: alertas, resumo da turma e bloco "Desenvolvimento" da página do aluno.
import { t, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { listStudents, classData } from '../data/coaching.js';
import { handle } from '../ui/people.js';
import { getExercise } from '../data/catalog.js';
import { adherence28, isLow, dropping, buildDevelopment } from '../data/coach-stats.js';
import { devPhrases, devKpis, devSections } from '../ui/dev-view.js';
import { num, pct, kpiCard, kpiRatio } from '../ui/metrics-view.js';

const DAY = 864e5;
const daysSince = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : null);

const KEY = 'apex:personal-dev';
export const devState = (() => { const d = { weeks: 8, mode: 'pct' }; try { return { ...d, ...JSON.parse(sessionStorage.getItem(KEY) || '{}') }; } catch (e) { return d; } })();
export function setDevState(p) { Object.assign(devState, p); try { sessionStorage.setItem(KEY, JSON.stringify(devState)); } catch (e) { /* nada */ } }

/** Alertas a partir do resumo do aluno. s.adh: adesão das últimas 4 semanas (ou desde o início do plano). */
export function alertsFor(s) {
  const out = [];
  if (!s.plan_name) out.push({ k: 'noPlan', lvl: 'warn' });
  if (s.share_workouts) {
    const d = daysSince(s.last_workout);
    if (d === null) out.push({ k: 'neverTrained', lvl: 'warn' });
    else if (d >= 5) out.push({ k: 'absent', p: { n: d }, lvl: d >= 10 ? 'bad' : 'warn' });
    if (s.drop && d < 14) out.push({ k: 'dropping', lvl: 'warn' });
    if (s.adh && d !== null && isLow(s.adh)) out.push({ k: 'lowAdherence', p: { p: Math.round((s.adh.done / s.adh.planned) * 100) }, lvl: 'warn' });
  } else out.push({ k: 'noShare', lvl: 'info' });
  if (s.plan_started && s.cycle_weeks) {
    const left = Math.ceil((new Date(s.plan_started).getTime() + s.cycle_weeks * 7 * DAY - Date.now()) / DAY);
    if (left <= 7) out.push({ k: left <= 0 ? 'cycleOver' : 'cycleEnding', p: { n: Math.max(0, left) }, lvl: 'info' });
  }
  if (s.unread) out.push({ k: 'messages', p: { n: s.unread }, lvl: 'info' });
  return out;
}

/* ---------- Turma ---------- */
export async function loadClass() {
  // Se o resumo falhar, a lista de alunos continua funcionando (KPIs ficam com "—")
  const [students, extra] = await Promise.all([listStudents(), classData().catch(() => null)]);
  const by = new Map(((extra && extra.students) || []).map((x) => [x.id, x]));
  const weight = { bad: 100, warn: 10, info: 1 };
  const list = students.map((s) => {
    const x = by.get(s.student_id) || null;
    const adh = x && Array.isArray(x.schedule) ? adherence28(x.at, x) : null;
    const drop = x ? dropping(x.at) : null;
    const a = alertsFor({ ...s, adh, drop });
    return { s, x, adh, drop, a, up: x && x.ex_base >= 2 && x.ex_up / x.ex_base >= 0.5, score: a.reduce((n, y) => n + weight[y.lvl], 0) };
  });
  list.sort((p, q) => q.score - p.score || String(p.s.name || '').localeCompare(String(q.s.name || '')));
  return { list, reply: extra && extra.reply, ok: !!extra };
}

const mins = (m) => (m < 60 ? t('dev.min', { n: Math.max(1, Math.round(m)) }) : m < 2880 ? t('dev.hours', { n: Math.round(m / 60) }) : t('dev.days', { n: Math.round(m / 1440) }));

export function classKpis(c, mode) {
  const l = c.list, open = l.filter((x) => x.s.share_workouts);
  const adh = open.reduce((n, x) => ({ done: n.done + (x.adh ? x.adh.done : 0), planned: n.planned + (x.adh ? x.adh.planned : 0) }), { done: 0, planned: 0 });
  const comp = open.filter((x) => x.x && x.x.ex_base >= 2);
  const st = t('dev.studentsLow');
  const none = (label) => kpiCard(label, '—', t('metrics.noBase'));
  return `<div class="kpis admin-kpis">
    ${kpiCard(t('personal.kStudents'), num(l.length), t('dev.sharing', { n: num(open.length) }))}
    ${kpiRatio(t('personal.kActive'), open.filter((x) => (x.s.workouts_7d || 0) > 0).length, open.length, mode, t('personal.kActiveSub'), st)}
    ${kpiRatio(t('personal.kAttention'), l.filter((x) => x.a.some((y) => y.lvl !== 'info')).length, l.length, mode, '', st)}
    ${c.ok ? kpiRatio(t('metrics.kAdh'), adh.done, adh.planned, mode, t('dev.adhHint'), t('metrics.planned')) : none(t('metrics.kAdh'))}
    ${c.ok ? kpiRatio(t('dev.kDrop'), open.filter((x) => x.drop).length, open.length, mode, t('dev.kDropHint'), st) : none(t('dev.kDrop'))}
    ${c.ok ? kpiRatio(t('dev.kGrow'), comp.filter((x) => x.up).length, comp.length, mode, t('dev.kGrowHint'), st) : none(t('dev.kGrow'))}
    ${kpiCard(t('dev.kCycle'), num(l.filter((x) => x.a.some((y) => y.k === 'cycleEnding' || y.k === 'cycleOver')).length), t('dev.kCycleSub'))}
    ${c.reply && c.reply.median_min != null ? kpiCard(t('dev.kReply'), mins(Number(c.reply.median_min)), c.reply.waiting ? t('dev.waiting', { n: c.reply.waiting }) : t('dev.replySub'), t('dev.replyHint'))
      : kpiCard(t('dev.kReply'), '—', c.reply && c.reply.waiting ? t('dev.waiting', { n: c.reply.waiting }) : t('metrics.noBase'), t('dev.replyHint'))}
  </div>`;
}

/** Linhas da tabela do PDF da turma. */
export const classRows = (c) => c.list.map(({ s, x, adh, a }) => [s.name || handle(s),
  adh && adh.planned ? `${pct(adh.done, adh.planned)} (${adh.done}/${adh.planned})` : '—',
  x && x.ex_base ? `${x.ex_up}/${x.ex_base}` : '—',
  s.last_workout ? new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short' }).format(new Date(s.last_workout)) : '—',
  a.length ? a.map((y) => t('personal.alert.' + y.k, y.p)).join('; ') : t('personal.allGood')]);

export const modeSeg = (extra = '') => `<div class="m-filters">${extra}<div class="seg" role="group" data-dmode aria-label="${esc(t('metrics.mode'))}">
  ${[['abs', t('metrics.abs')], ['pct', '%']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === devState.mode}">${esc(l)}</button>`).join('')}</div></div>`;

/* ---------- Página do aluno ---------- */
export function mountDevelopment(box, data, id) {
  const draw = () => {
    const d = buildDevelopment(data, devState.weeks, getExercise), m = devState.mode, ph = devPhrases(d);
    const weeks = `<div class="seg" role="group" data-dweeks aria-label="${esc(t('metrics.period'))}">${[4, 8, 12].map((w) => `<button type="button" data-v="${w}" aria-pressed="${w === devState.weeks}">${esc(t('dev.nWeeks', { n: w }))}</button>`).join('')}</div>`;
    box.innerHTML = `<div class="dev-head"><h2>${esc(t('dev.title'))}</h2><a class="btn btn-sm btn-primary" href="#personal-pdf-aluno-${esc(id)}">${icon('download')}${esc(t('dev.pdfBtn'))}</a></div>
      ${modeSeg(weeks)}
      ${ph.length ? `<div class="card hl-card"><div class="card-head"><div class="card-title">${icon('message')}<h2>${esc(t('dev.talk'))}</h2></div></div><ul class="rep-phrases">${ph.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      ${devKpis(d, m)}
      ${devSections.strength(d)}
      <div class="m-grid">${devSections.weekly(d)}${devSections.muscles(d, m)}${devSections.skipped(d, m)}${data.link.share_body ? devSections.body(d) : ''}</div>`;
    box.querySelectorAll('[data-dweeks] button').forEach((b) => b.addEventListener('click', () => { setDevState({ weeks: Number(b.dataset.v) }); draw(); }));
    box.querySelectorAll('[data-dmode] button').forEach((b) => b.addEventListener('click', () => { setDevState({ mode: b.dataset.v }); draw(); }));
  };
  draw();
}

/** Alertas da página do aluno, com carga parada. */
export function studentAlerts(data, summary) {
  const dates = (data.workouts || []).map((w) => w.started_at);
  const pr = data.plan && data.plan.data ? { schedule: data.plan.data.schedule, started_at: data.plan.started_at } : null;
  const out = alertsFor({ ...summary, adh: pr ? adherence28(dates, pr) : null, drop: dropping(dates) });
  if (summary.share_workouts) buildDevelopment(data, 8, getExercise).strength.filter((s) => s.status === 'flat').slice(0, 3)
    .forEach((s) => out.push({ k: 'stalled', id: s.id, lvl: 'warn' }));
  return out;
}
