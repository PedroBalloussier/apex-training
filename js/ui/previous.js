// Treino anterior: texto das séries passadas e a folha "Ver treino anterior".
import { t, getLanguage } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { openSheet } from './feedback.js';
import { getSettings } from '../data/settings.js';
import { formatLoad } from '../utils/units.js';
import { exerciseName } from '../data/catalog.js';
import { dayLabel, dayTitle } from '../data/labels.js';
import { repRange } from '../engine/progression.js';
import { techOf, blocksOf, CODES } from '../data/techniques.js';
import { getRecent, workoutSets } from '../data/workouts.js';

/** Data curta ("23 de dez."), com o ano só quando não é o atual. */
export function shortDate(iso) {
  const d = new Date(iso);
  const opts = { day: '2-digit', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return new Intl.DateTimeFormat(getLanguage() === 'en' ? 'en-GB' : 'pt-BR', opts).format(d);
}

/** Texto de uma série passada: "17 kg × 8", "8 reps" (sem carga) ou '' se não há o que mostrar. */
export function prevSetText(s, isReps = true) {
  if (!s) return '';
  const unit = getSettings().weightUnit, lang = getLanguage();
  const one = (kg, reps) => {
    const r = reps == null ? '' : String(reps);
    if (kg != null && Number(kg) > 0) return formatLoad(Number(kg), unit, lang) + (r ? ` × ${r}` : '');
    return r ? (isReps ? t('session.prevReps', { r }) : r) : '';
  };
  let txt = one(s.weight_kg, s.reps);
  if (!txt) return '';
  const code = CODES[techOf(s)];
  if (code) txt += ' ' + code;
  const blocks = blocksOf(s).map((b) => one(b.weight_kg ?? s.weight_kg, b.reps)).filter(Boolean);
  return blocks.length ? `${txt} (${blocks.join(', ')})` : txt;
}

/** Último treino concluído do mesmo tipo; se o dia mudou de tipo, o último com a mesma letra neste plano. */
export function previousWorkout(day, planId) {
  const list = getRecent();
  return list.find((w) => w.day_type === day.type)
    || list.find((w) => w.plan_id === planId && w.day_key === day.key) || null;
}

/** Folha com exercícios, cargas e reps do último treino de cada dia do plano. */
export function openPrevious(planRow, dayKey) {
  const days = planRow.data.days;
  let current = days.find((d) => d.key === dayKey) || days[0];
  openSheet({
    title: t('previous.title'),
    content: `<div class="chips prev-days">${days.map((d) => `
        <button type="button" class="chip-btn chip-sm" data-prev-day="${esc(d.key)}" aria-label="${esc(d.key + ' · ' + dayTitle(d))}">${esc(d.key)}</button>`).join('')}</div>
      <div data-prev-body aria-live="polite"></div>`,
    onMount(sheet) {
      const body = sheet.querySelector('[data-prev-body]');
      const cache = new Map();
      const draw = async () => {
        const day = current;
        sheet.querySelectorAll('[data-prev-day]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.prevDay === day.key)));
        const w = previousWorkout(day, planRow.id);
        if (!w) {
          body.innerHTML = `<h3 class="prev-title">${esc(dayTitle(day))}</h3><p class="muted">${esc(t('previous.none'))}</p>`;
          return;
        }
        const head = `<h3 class="prev-title">${esc(dayLabel(w.day_type))}</h3><p class="muted">${esc(t('session.lastTime', { d: shortDate(w.started_at) }))}</p>`;
        let sets = cache.get(w.id);
        if (!sets) {
          body.innerHTML = head + '<div class="center-state" style="min-height:80px"><div class="spinner"></div></div>';
          try { sets = await workoutSets(w.id); } catch (e) { sets = []; }
          if (sets.length) cache.set(w.id, sets);
          if (current !== day) return; // a pessoa já tocou em outro dia
        }
        const groups = new Map();
        for (const s of sets) {
          const k = `${s.position}|${s.exercise_id}`;
          if (!groups.has(k)) groups.set(k, { id: s.exercise_id, sets: [] });
          groups.get(k).sets.push(s);
        }
        const repsOf = (id) => {
          const x = days.flatMap((d) => d.exercises).find((e) => e.id === id);
          return !x || !!repRange(x.reps) || x.reps === 'falha';
        };
        body.innerHTML = head + (groups.size ? `<ul class="hist-list prev-list">${[...groups.values()].map((g) => `
          <li><span class="prev-name">${esc(exerciseName(g.id, getLanguage()))}</span>
            <span class="prev-sets num">${esc(g.sets.map((s) => prevSetText(s, repsOf(g.id)) || '—').join('  ·  '))}</span></li>`).join('')}</ul>`
          : `<p class="muted">${esc(t('previous.fail'))}</p>`);
      };
      sheet.querySelectorAll('[data-prev-day]').forEach((b) => b.addEventListener('click', () => {
        current = days.find((d) => d.key === b.dataset.prevDay); draw();
      }));
      draw();
    }
  });
}
