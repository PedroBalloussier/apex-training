// Foto de perfil: recorta em quadrado, reduz e envia para o armazenamento "avatars" do Supabase.
import { supabase } from './supabase.js';
import { getUser, getProfile, saveProfile } from './account.js';
import { demoActive } from './demo.js';

const SIZE = 320;
const BUCKET = 'avatars';

/** Lê a imagem, corta o centro em quadrado e devolve um JPEG de 320 px. */
async function squareJpeg(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

const blobToDataUrl = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
const pathOf = (url) => { const m = /\/object\/public\/avatars\/(.+?)(\?|$)/.exec(url || ''); return m ? decodeURIComponent(m[1]) : null; };

/** Envia a foto e grava no perfil. Retorna o perfil atualizado. */
export async function uploadAvatar(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('not_image');
  const blob = await squareJpeg(file);
  if (!blob) throw new Error('not_image');
  if (demoActive()) return saveProfile({ avatar_url: await blobToDataUrl(blob) });
  const uid = getUser().id;
  const old = pathOf(getProfile()?.avatar_url);
  const path = `${uid}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  const row = await saveProfile({ avatar_url: data.publicUrl });
  if (old) supabase.storage.from(BUCKET).remove([old]).catch(() => {});
  return row;
}

/** Remove a foto (volta ao avatar desenhado). */
export async function removeAvatar() {
  const old = demoActive() ? null : pathOf(getProfile()?.avatar_url);
  const row = await saveProfile({ avatar_url: null });
  if (old) supabase.storage.from(BUCKET).remove([old]).catch(() => {});
  return row;
}
