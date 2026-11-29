// Instalação do app no ecrã principal (PWA).
// Android/desktop: usa o pedido nativo do navegador (beforeinstallprompt).
// iPhone/iPad: o Safari não tem botão de instalar, então mostramos o passo a passo.
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from '../utils/dom.js';
import { openSheet, toast } from './feedback.js';

const KEY = 'apex:install';
let deferred = null;
const subs = new Set();

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  subs.forEach((fn) => fn());
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  save({ ...load(), installed: true });
  subs.forEach((fn) => fn());
});

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

export function isStandalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch (e) { return false; }
}

export function isIOS() {
  const ua = navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isIOSNonSafari() { return isIOS() && /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent || ''); }

/** Estado para a tela de Settings: 'installed' | 'native' | 'ios' | 'manual' */
export function installState() {
  if (isStandalone()) return 'installed';
  if (deferred) return 'native';
  if (isIOS()) return 'ios';
  return 'manual';
}

export function onInstallChange(fn) { subs.add(fn); return () => subs.delete(fn); }

function step(n, html) {
  return `<li class="install-step"><span class="install-num num">${n}</span><span>${html}</span></li>`;
}

/** Abre o pedido nativo ou o passo a passo, conforme o aparelho. */
export async function openInstall() {
  if (isStandalone()) { toast(t('install.already'), 'check'); return; }
  if (deferred) {
    const ev = deferred;
    deferred = null;
    try {
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === 'accepted') toast(t('install.done'), 'check');
    } catch (e) {}
    subs.forEach((fn) => fn());
    return;
  }
  const ios = isIOS();
  const steps = ios
    ? [
        isIOSNonSafari() ? t('install.ios.safari') : null,
        t('install.ios.s1', { i: `<span class="install-ic">${shareIcon()}</span>` }),
        t('install.ios.s2'),
        t('install.ios.s3')
      ].filter(Boolean)
    : [t('install.manual.s1'), t('install.manual.s2'), t('install.manual.s3')];
  openSheet({
    title: t('install.title'),
    content: `
      <p class="muted" style="margin-bottom:14px">${esc(t('install.why'))}</p>
      <ol class="install-steps">${steps.map((s, i) => step(i + 1, s)).join('')}</ol>
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary" data-dismiss>${icon('check')}${esc(t('install.ok'))}</button>
      </div>`
  });
}

// Ícone de partilhar do iOS (quadrado com seta para cima), para reconhecer o botão
function shareIcon() {
  return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M8.5 10.5H6.5a1.5 1.5 0 0 0-1.5 1.5v7a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-2"/></svg>';
}

/**
 * Convite automático: uma única vez, a partir da 2.ª visita,
 * fora do treino e sem outro painel aberto.
 */
export function maybeOfferInstall() {
  if (isStandalone()) return;
  const s = load();
  const visits = (s.visits || 0) + 1;
  save({ ...s, visits });
  if (s.offered || visits < 2) return;
  setTimeout(() => {
    const busy = document.querySelector('.sheet') || document.querySelector('.coach-welcome, .coach-tour') || document.body.classList.contains('coach-open')
      || location.hash.startsWith('#treino') || document.body.classList.contains('demo');
    if (busy || isStandalone()) return;
    if (!deferred && !isIOS()) return; // sem forma de instalar neste navegador: não insiste
    save({ ...load(), offered: true });
    openSheet({
      title: t('install.offerTitle'),
      content: `
        <p class="muted">${esc(t('install.offerText'))}</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-ghost" data-dismiss>${esc(t('install.later'))}</button>
          <button type="button" class="btn btn-primary" data-install>${icon('download')}${esc(t('install.button'))}</button>
        </div>`,
      onMount(sheet, close) {
        sheet.querySelector('[data-install]').addEventListener('click', () => { close(); openInstall(); });
      }
    });
  }, 4000);
}
