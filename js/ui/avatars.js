// Avatares "fortes" do Apex: atletas ilustrados diante do pico da marca, com um equipamento no emblema.
// 6 masculinos, 6 femininos e 6 neutros. Desenhos originais, sem fonte externa.

const SKIN = ['#F2C9A6', '#E2A87F', '#C98B63', '#A86C46', '#7E4B2E', '#5B3522'];
const SKIN_SHADE = ['#D9A983', '#C78A63', '#AD714C', '#8C5534', '#663922', '#452616'];
const HAIR = ['#1F1A17', '#3A2A1F', '#6E4529', '#B8843E', '#26262B', '#7E2E1C'];
// Cores dos dias de treino (A a F) dão o tom de cada avatar
const ACCENT = ['#14B8A6', '#F472B6', '#818CF8', '#FBBF24', '#38BDF8', '#F87171'];
const DARK = '#0B0F14';

// Emblemas de equipamento (desenhados num quadrado de 20 x 20)
const PROPS = [
  // halter
  '<path d="M3 10h14" stroke-width="2.4"/><rect x="1.5" y="6" width="3" height="8" rx="1"/><rect x="15.5" y="6" width="3" height="8" rx="1"/><rect x="4.5" y="7.5" width="2" height="5" rx=".6"/><rect x="13.5" y="7.5" width="2" height="5" rx=".6"/>',
  // kettlebell
  '<path d="M6.5 8.5a3.5 3.5 0 0 1 7 0" fill="none" stroke-width="2"/><circle cx="10" cy="13" r="5"/>',
  // anilha
  '<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="2.2" fill="' + DARK + '"/>',
  // luva de boxe
  '<path d="M5 9a5 5 0 0 1 10 0v4.5a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 5 13.5z"/><rect x="5.5" y="15" width="9" height="3" rx="1"/>',
  // cronômetro
  '<circle cx="10" cy="11.5" r="6.5"/><rect x="8.5" y="2" width="3" height="2.5" rx=".8"/><path d="M10 11.5V8" stroke="' + DARK + '" stroke-width="1.8"/>',
  // chama
  '<path d="M10 2c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .5 1.5 1.5 2 2 2-.5-2.5 0-5 .5-7z"/>'
];

function base(i, skin, shade, accent, body) {
  return `<defs><linearGradient id="apk${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity=".55"/><stop offset="1" stop-color="${accent}" stop-opacity=".08"/></linearGradient></defs>
  <rect width="96" height="96" rx="22" fill="${DARK}"/>
  <path d="M6 96 48 22l42 74z" fill="url(#apk${i})"/>
  <path d="M30 96 48 64l18 32" fill="none" stroke="${accent}" stroke-opacity=".35" stroke-width="2"/>
  ${body}`;
}

/** Tronco atlético com regata; `female` deixa ombros um pouco mais estreitos. */
function torso(skin, shade, accent, female) {
  const w = female ? 4 : 0;
  return `<path d="M${14 + w} 96c1-15 7-23 19-26l15 6 15-6c12 3 18 11 19 26z" fill="${skin}"/>
  <path d="M${26 + w} 96c0-10 3-17 9-21l13 7 13-7c6 4 9 11 9 21z" fill="${accent}"/>
  <path d="M35 75l13 7 13-7" fill="none" stroke="${DARK}" stroke-opacity=".25" stroke-width="1.5"/>
  <path d="M41 60v11l7 5 7-5V60z" fill="${shade}"/>`;
}

function face(skin, shade, brow) {
  return `<ellipse cx="33.5" cy="46" rx="3" ry="4.2" fill="${shade}"/><ellipse cx="62.5" cy="46" rx="3" ry="4.2" fill="${shade}"/>
  <ellipse cx="48" cy="44" rx="15" ry="18" fill="${skin}"/>
  <path d="M39 42.5l6 1.3M57 42.5l-6 1.3" stroke="${brow}" stroke-width="2.2" stroke-linecap="round"/>
  <ellipse cx="42" cy="47" rx="1.7" ry="2" fill="${DARK}"/><ellipse cx="54" cy="47" rx="1.7" ry="2" fill="${DARK}"/>
  <path d="M48 49v4.5" stroke="${shade}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M44 56.5c2.6 1.2 5.4 1.2 8 0" fill="none" stroke="${shade}" stroke-width="1.8" stroke-linecap="round"/>`;
}

const band = (c) => `<path d="M33 37.5c9-4 21-4 30 0v4.5c-9-4-21-4-30 0z" fill="${c}"/>`;

const MALE = [
  (h, a) => `<path d="M33 41c-1-11 6-17 15-17s16 6 15 17c-2-5-6-8-15-8s-13 3-15 8z" fill="${h}"/>`, // corte baixo
  (h, a) => `<path d="M33 42c-2-13 5-20 15-20 9 0 18 5 15 20-2-6-5-9-6-9l-3-4-4 3-5-3-4 4c-4 0-7 4-8 9z" fill="${h}"/>${band(a)}`, // topete com faixa
  (h, a) => `<path d="M33 40c0-10 6-16 15-16s15 6 15 16l-4-6-3 3-4-5-4 4-4-4-3 4-3-3z" fill="${h}"/>`, // espetado
  (h, a, s) => `<path d="M34 50c1 9 6 13 14 13s13-4 14-13c-3 4-7 5-14 5s-11-1-14-5z" fill="${h}"/><path d="M35 34c3-6 8-9 13-9s10 3 13 9" fill="none" stroke="${s}" stroke-width="2" opacity=".5"/>`, // careca com barba
  (h, a) => `<g fill="${h}"><circle cx="37" cy="33" r="5"/><circle cx="44" cy="29" r="5.5"/><circle cx="52" cy="29" r="5.5"/><circle cx="59" cy="33" r="5"/><circle cx="34" cy="39" r="4"/><circle cx="62" cy="39" r="4"/></g>`, // cacheado
  (h, a) => `<path d="M33 42c-1-12 6-18 15-18s16 6 15 18c-3-6-8-9-15-9s-12 3-15 9z" fill="${h}"/><circle cx="48" cy="21" r="5" fill="${h}"/><path d="M34 52c2 7 7 10 14 10s12-3 14-10" fill="none" stroke="${h}" stroke-width="2.5" opacity=".7"/>` // coque e barba rala
];

const FEMALE = [
  (h, a) => `<path d="M32 46c-2-15 6-22 16-22s18 7 16 22c-3-8-8-12-16-12s-13 4-16 12z" fill="${h}"/><path d="M60 28c9 0 12 9 10 19-2-5-5-7-8-7z" fill="${h}"/>${band(a)}`, // rabo de cavalo alto
  (h, a) => `<circle cx="48" cy="22" r="7.5" fill="${h}"/><path d="M33 44c-1-13 6-19 15-19s16 6 15 19c-3-7-8-10-15-10s-12 3-15 10z" fill="${h}"/>`, // coque
  (h, a) => `<path d="M32 46c-2-15 6-22 16-22s18 7 16 22c-3-8-8-12-16-12s-13 4-16 12z" fill="${h}"/><g fill="${h}"><circle cx="31" cy="52" r="3"/><circle cx="31" cy="58" r="3"/><circle cx="31" cy="64" r="2.6"/><circle cx="65" cy="52" r="3"/><circle cx="65" cy="58" r="3"/><circle cx="65" cy="64" r="2.6"/></g>`, // tranças
  (h, a) => `<path d="M31 56c-3-20 5-32 17-32s20 12 17 32h-5c0-12-3-19-12-21-9 2-12 9-12 21z" fill="${h}"/>`, // chanel
  (h, a) => `<circle cx="48" cy="20" r="9" fill="${h}"/><path d="M33 43c-1-12 6-18 15-18s16 6 15 18c-3-6-8-9-15-9s-12 3-15 9z" fill="${h}"/>${band(a)}`, // afro puff com faixa
  (h, a) => `<path d="M31 60c-4-24 5-36 17-36s21 12 17 36c-2-14-6-22-17-25-11 3-15 11-17 25z" fill="${h}"/><path d="M33 37.5c9-4 21-4 30 0" fill="none" stroke="${a}" stroke-width="3"/>` // longo preso com tiara
];

const NEUTRAL = [
  (h, a) => `<path d="M32 40c0-10 7-16 16-16s16 6 16 16z" fill="${a}"/><path d="M28 40h40" stroke="${a}" stroke-width="4" stroke-linecap="round"/><path d="M33 40h30" stroke="${DARK}" stroke-opacity=".3" stroke-width="1.5"/>`, // boné
  (h, a) => `<path d="M26 74c-2-30 8-48 22-48s24 18 22 48l-8-6c0-18-5-26-14-26s-14 8-14 26z" fill="${a}"/><path d="M26 74c-2-30 8-48 22-48" fill="none" stroke="${DARK}" stroke-opacity=".25" stroke-width="2"/>`, // capuz
  (h, a) => `<path d="M33 41c-1-11 6-17 15-17s16 6 15 17c-2-3-5-4-6-4l-9-6-9 6c-1 0-4 1-6 4z" fill="${h}"/>${band(a)}`, // curto com faixa
  (h, a) => `<path d="M32 42c-1-12 6-19 16-19s17 7 16 19z" fill="${a}"/><path d="M31 42h34" stroke="${DARK}" stroke-opacity=".3" stroke-width="3"/><circle cx="48" cy="21" r="3" fill="${a}"/>`, // gorro
  (h, a) => `<path d="M34 42c-1-10 5-16 14-16s15 6 14 16c-2-4-6-6-14-6s-12 2-14 6z" fill="${h}"/><path d="M30 41h36l-4 4H34z" fill="${a}"/>`, // viseira
  (h, a) => `<g fill="${h}"><circle cx="38" cy="32" r="5"/><circle cx="48" cy="28" r="6"/><circle cx="58" cy="32" r="5"/></g>${band(a)}` // cachos com faixa
];

const SETS = { male: MALE, female: FEMALE, other: NEUTRAL };

/** SVG do avatar `idx` (0 a 5) para o gênero informado. */
export function avatarSvg(sex, idx) {
  const set = SETS[sex] || NEUTRAL;
  const i = ((idx % 6) + 6) % 6;
  const k = (i * 5 + (sex === 'female' ? 1 : sex === 'male' ? 3 : 2)) % 6; // pele e cabelo variam entre os avatares
  const skin = SKIN[k], shade = SKIN_SHADE[k], hair = HAIR[(i + (sex === 'female' ? 2 : 0)) % 6], accent = ACCENT[i];
  const hairTop = set[i](hair, accent, shade);
  const behindHead = (sex === 'other' && i === 1) ? hairTop : '';
  const overHead = behindHead ? '' : hairTop;
  const body = `<g transform="translate(48 100) scale(1.16) translate(-48 -96)">${torso(skin, shade, accent, sex === 'female')}${behindHead}${face(skin, shade, sex === 'other' && i === 1 ? DARK : hair)}${overHead}</g>
    <g transform="translate(66 66)"><circle cx="10" cy="10" r="13" fill="${DARK}"/><circle cx="10" cy="10" r="11" fill="${accent}"/>
    <g transform="translate(3 3) scale(.7)" fill="${DARK}" stroke="${DARK}" stroke-linecap="round">${PROPS[i]}</g></g>`;
  return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${base(`${sex}${i}`, skin, shade, accent, body)}</svg>`;
}

/** Índice padrão (sorteado de forma estável pelo id da conta). */
export function defaultAvatarIndex(id) {
  let h = 0;
  for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

/** Avatar de uma pessoa: { avatar_url, sex, avatar_seed } → HTML (foto ou desenho). */
export function avatarInner(id, p) {
  if (p && p.avatar_url) return `<img src="${String(p.avatar_url).replace(/"/g, '&quot;')}" alt="" loading="lazy" decoding="async">`;
  const sex = p && (p.sex === 'male' || p.sex === 'female') ? p.sex : 'other';
  const idx = p && Number.isInteger(p.avatar_seed) ? p.avatar_seed : defaultAvatarIndex(id);
  return avatarSvg(sex, idx);
}
