// Mantém o ecrã ligado durante a sessão de treino (Screen Wake Lock API).
// Suportado no Chrome/Android e no Safari a partir do iOS 16.4; ignorado onde não existir.
let lock = null;
let wanted = false;

async function acquire() {
  if (!wanted || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch (e) { lock = null; }
}

export function keepAwake() { wanted = true; acquire(); }

export function allowSleep() {
  wanted = false;
  if (lock) { lock.release().catch(() => {}); lock = null; }
}

// O sistema solta o bloqueio quando o app vai para segundo plano: pede de novo ao voltar
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
// Sai da sessão: deixa o ecrã apagar normalmente
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#treino')) allowSleep(); });
