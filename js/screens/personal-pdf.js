// PDF do personal: relatório de um aluno ou da turma. O navegador salva a página como PDF.
import { t, tl, getLanguage } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { esc } from '../utils/dom.js';
import { studentData, coachError } from '../data/coaching.js';
import { getAccess } from '../data/account.js';
import { loadCatalog, getExercise, exerciseName } from '../data/catalog.js';
import { planTitle, dayTitle, repsText } from '../data/labels.js';
import { formatDuration } from '../utils/units.js';
import { handle } from '../ui/people.js';
import { buildDevelopment } from '../data/coach-stats.js';
import { devPhrases, devKpis, devSections } from '../ui/dev-view.js';
import { devState, setDevState, loadClass, classKpis, classRows } from './personal-kpis.js';
import { table } from '../ui/metrics-view.js';

const fmt = (d) => new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
const lines = (n) => `<div class="rep-lines">${'<i></i>'.repeat(n)}</div>`;
const brand = () => `<div class="pdf-brand"><img src="icons/icon-192.png" alt="" width="32" height="32"><strong>Apex</strong></div>`;
const foot = () => `<p class="pdf-foot">${esc(t('dev.pdfFoot', { d: fmt(new Date()), n: (getAccess().personal || {}).full_name || '' }))}</p>`;
const file = (s) => s.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();

function toolbar(back, extra) {
  return `<div class="pdf-toolbar no-print"><a class="btn btn-sm btn-ghost" href="${esc(back)}">${icon('chevron')}${esc(t('dev.back'))}</a>${extra}
    <button type="button" class="btn btn-primary" data-print>${icon('download')}${esc(t('pdf.save'))}</button>
    <p class="setting-hint">${esc(t('pdf.printHint'))}</p></div>`;
}
function bindPrint(el, title) {
  el.querySelector('[data-print]').addEventListener('click', () => {
    const old = document.title;
    document.title = file(title); // vira o nome do arquivo
    try { window.print(); } catch (e) { /* navegador sem impressão */ }
    setTimeout(() => { document.title = old; }, 1500);
  });
}
const fail = (el, x, back, msg) => { el.innerHTML = `<section class="screen"><div class="card"><p class="muted" style="margin-bottom:12px">${esc(t(msg || coachError(x)))}</p><a class="btn" href="${esc(back)}">${esc(t('dev.back'))}</a></div></section>`; };

let withBody = false; // medidas só entram se o personal marcar, a cada relatório
export async function studentPdf(el, id) {
  const back = '#personal-aluno-' + id;
  el.innerHTML = '<section class="screen"><div class="center-state"><div class="spinner"></div></div></section>';
  withBody = false;
  let data;
  try { [data] = await Promise.all([studentData(id), loadCatalog()]); } catch (x) { return fail(el, x, back); }
  if (!data.link.share_workouts) return fail(el, null, back, 'personal.workoutsHidden');
  const name = data.profile?.name || handle(data.profile || {}) || t('friends.someone');
  const row = data.plan, plan = row && row.data;
  const draw = () => {
    const d = buildDevelopment(data, devState.weeks, getExercise), ph = devPhrases(d);
    el.innerHTML = `<section class="screen pdf-screen">
      ${toolbar(back, `<label class="pdf-opt"><span>${esc(t('metrics.period'))}</span><select class="input input-sm" data-weeks>${[4, 8, 12].map((w) => `<option value="${w}" ${w === devState.weeks ? 'selected' : ''}>${esc(t('dev.nWeeks', { n: w }))}</option>`).join('')}</select></label>
        ${data.link.share_body && d.body.length ? `<label class="toggle-row pdf-opt"><span>${esc(t('dev.withBody'))}</span><input type="checkbox" data-body ${withBody ? 'checked' : ''}></label>` : ''}`)}
      <div class="pdf-doc"><section class="pdf-page rep">
        ${brand()}<h1>${esc(name)}</h1>
        <p class="pdf-meta">${esc(t('dev.pdfTitle'))} · ${esc(fmt(d.from))} – ${esc(fmt(d.to))}</p>
        ${plan ? `<p class="pdf-meta">${esc(planTitle(plan))} · ${esc(t('goals.' + plan.goal))} · ${esc(t('dev.planSince', { d: fmt(new Date(row.started_at)) }))}</p>` : ''}
        ${ph.length ? `<h2>${esc(t('dev.talk'))}</h2><ul class="rep-phrases">${ph.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        ${devKpis(d, devState.mode)}
        ${devSections.weekly(d)}${devSections.strength(d)}
        <div class="rep-two">${devSections.muscles(d, devState.mode)}${devSections.skipped(d, devState.mode)}</div>
        ${withBody ? devSections.body(d) : ''}
        ${plan ? '' : `<h2>${esc(t('dev.notes'))}</h2>${lines(12)}${foot()}`}
      </section>
      ${plan ? `<section class="pdf-page rep"><h2 class="rep-h1">${esc(t('dev.currentPlan'))}</h2>
        <p class="pdf-meta">${esc(planTitle(plan))} · ${esc(plan.schedule.map((w) => tl('weekdays')[w]).join(', '))}</p>
        <div class="rep-plan">${plan.days.map((day) => `<div class="rep-day"><h3><span class="pdf-badge day-${esc(day.key)}">${esc(day.key)}</span>${esc(dayTitle(day))}</h3>
          <table class="pdf-table"><tbody>${day.exercises.map((x) => `<tr><td>${esc(exerciseName(x.id, getLanguage()))}</td><td>${esc(String(x.sets))} × ${esc(repsText(x.reps))}</td><td>${x.restSec ? esc(formatDuration(x.restSec, getLanguage())) : ''}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
        <div class="rep-notes"><h2>${esc(t('dev.notes'))}</h2>${lines(5)}</div>${foot()}</section>` : ''}
      </div></section>`;
    el.querySelector('[data-weeks]').addEventListener('change', (e) => { setDevState({ weeks: Number(e.target.value) }); draw(); });
    el.querySelector('[data-body]')?.addEventListener('change', (e) => { withBody = e.target.checked; draw(); });
    bindPrint(el, `Apex - ${name} - ${new Date().toLocaleDateString('sv')}`);
  };
  draw();
}

export async function classPdf(el) {
  el.innerHTML = '<section class="screen"><div class="center-state"><div class="spinner"></div></div></section>';
  let c;
  try { c = await loadClass(); } catch (x) { return fail(el, x, '#personal'); }
  const hidden = c.list.filter((x) => !x.s.share_workouts).length;
  el.innerHTML = `<section class="screen pdf-screen">${toolbar('#personal', '')}
    <div class="pdf-doc"><section class="pdf-page rep">${brand()}<h1>${esc(t('dev.classTitle'))}</h1>
      <p class="pdf-meta">${esc(t('dev.classSub', { d: fmt(new Date()) }))}</p>
      ${classKpis(c, devState.mode)}
      <h2>${esc(t('dev.classList'))}</h2>
      ${table([t('personal.student'), t('metrics.kAdh'), t('dev.kUp'), t('dev.lastWorkout'), t('dev.attention')], classRows(c), [4])}
      ${hidden ? `<p class="pdf-meta">${esc(t('dev.hiddenN', { n: hidden }))}</p>` : ''}
      <div class="rep-notes"><h2>${esc(t('dev.notes'))}</h2>${lines(8)}</div>${foot()}
    </section></div></section>`;
  bindPrint(el, `Apex - ${t('dev.classTitle')} - ${new Date().toLocaleDateString('sv')}`);
}
