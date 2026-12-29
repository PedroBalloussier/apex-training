import pt1 from './pt.js';
import en1 from './en.js';
import pt2 from './pt2.js';
import en2 from './en2.js';
import pt3 from './pt3.js';
import en3 from './en3.js';
import pt4 from './pt4.js';
import en4 from './en4.js';
import pt5 from './pt5.js';
import en5 from './en5.js';
import pt6 from './pt6.js';
import en6 from './en6.js';
import pt7 from './pt7.js';
import en7 from './en7.js';
import pt8 from './pt8.js';
import en8 from './en8.js';
import pt9 from './pt9.js';
import en9 from './en9.js';
import pt10 from './pt10.js';
import en10 from './en10.js';
import pt11 from './pt11.js';
import en11 from './en11.js';
import pt12 from './pt12.js';
import en12 from './en12.js';
import pt13 from './pt13.js';
import en13 from './en13.js';
import pt14 from './pt14.js';
import en14 from './en14.js';
import pt15 from './pt15.js';
import en15 from './en15.js';
import pt16 from './pt16.js';
import en16 from './en16.js';
import pt17 from './pt17.js';
import en17 from './en17.js';
import pt18 from './pt18.js';
import en18 from './en18.js';
import pt19 from './pt19.js';
import en19 from './en19.js';
import pt20 from './pt20.js';
import en20 from './en20.js';
import pt21 from './pt21.js';
import en21 from './en21.js';
import pt22 from './pt22.js';
import en22 from './en22.js';
import pt23 from './pt23.js';
import en23 from './en23.js';
import pt24 from './pt24.js';
import en24 from './en24.js';
import pt25 from './pt25.js';
import en25 from './en25.js';
import pt26 from './pt26.js';
import en26 from './en26.js';

function merge(...parts) {
  const out = {};
  for (const part of parts) {
    for (const [k, v] of Object.entries(part)) {
      out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' ? merge(out[k], v) : v;
    }
  }
  return out;
}

const DICTS = { pt: merge(pt1, pt2, pt3, pt4, pt5, pt6, pt7, pt8, pt9, pt10, pt11, pt12, pt13, pt14, pt15, pt16, pt17, pt18, pt19, pt20, pt21, pt22, pt23, pt24, pt25, pt26), en: merge(en1, en2, en3, en4, en5, en6, en7, en8, en9, en10, en11, en12, en13, en14, en15, en16, en17, en18, en19, en20, en21, en22, en23, en24, en25, en26) };
let lang = 'pt';

export function setLanguage(l) {
  lang = DICTS[l] ? l : 'pt';
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
}

export function getLanguage() { return lang; }

/** t('settings.title') ou t('soon.stage', { n: 2 }). Cai no português se faltar a chave. */
export function t(key, vars) {
  const pick = (d) => key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), d);
  let s = pick(DICTS[lang]);
  if (s === undefined) s = pick(DICTS.pt);
  if (s === undefined) return key;
  if (vars) s = String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
  return s;
}

/** Lista (ex.: dias da semana). */
export function tl(key) {
  const v = key.split('.').reduce((o, k) => (o ? o[k] : undefined), DICTS[lang]);
  return Array.isArray(v) ? v : [];
}
