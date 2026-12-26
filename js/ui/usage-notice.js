// Aviso de dados de uso: aparece uma vez, fora do treino, e vale até a pessoa mudar em Configurações.
import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { icon } from './icons.js';
import { openSheet, toast } from './feedback.js';
import { getUser, getProfile, saveProfile, profileComplete, getCoachEdit } from '../data/account.js';
import { demoActive } from '../data/demo.js';
import { clearQueue, trackOpen, trackScreen } from '../data/track.js';

export async function setUsage(on) {
  await saveProfile({ usage_data: on });
  if (on) trackOpen(); else clearQueue();
}

const bullets = () => `<ul class="usage-list">
  <li>${icon('check')}<span>${esc(t('usage.yes'))}</span></li>
  <li>${icon('x')}<span>${esc(t('usage.no'))}</span></li>
  <li>${icon('lock')}<span>${esc(t('usage.who'))}</span></li></ul>`;

let shown = false;
export function maybeUsageNotice(routeId) {
  const p = getProfile();
  if (shown || routeId !== 'today' || demoActive() || !getUser() || !profileComplete() || getCoachEdit() || !p || p.usage_data != null) return;
  setTimeout(() => {
    const busy = document.querySelector('.sheet, .coach-welcome, .coach-tour') || document.body.classList.contains('coach-open')
      || !(location.hash === '' || location.hash === '#hoje');
    if (shown || busy || getProfile()?.usage_data != null) return;
    shown = true;
    openSheet({
      title: t('usage.title'),
      content: `<p class="muted">${esc(t('usage.text'))}</p>${bullets()}
        <p class="setting-hint">${esc(t('usage.change'))}</p>
        <div class="sheet-actions"><button type="button" class="btn btn-ghost" data-u="0">${esc(t('usage.decline'))}</button>
        <button type="button" class="btn btn-primary" data-u="1">${esc(t('usage.accept'))}</button></div>`,
      onMount(sheet, close) {
        sheet.querySelectorAll('[data-u]').forEach((b) => b.addEventListener('click', async () => {
          b.disabled = true;
          try { await setUsage(b.dataset.u === '1'); close(); if (b.dataset.u === '1') trackScreen('today'); }
          catch (e) { b.disabled = false; toast(t('auth.errGeneric'), 'info'); }
        }));
      }
    });
  }, 1200);
}
