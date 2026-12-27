/**
 * Cloudflare Workers AI (free plan: 10,000 neurons a day, renewed at 00:00 UTC). Not OpenAI-shaped, so its wire format lives here and is
 * shared by the image generator and the API finder's probes.
 *   - The credential is ONE secret, "<account id>:<API token>", so it fits every place a key is already stored.
 *   - FLUX.2 models take multipart form data with up to 4 input pictures, each smaller than 512x512 (they are downscaled here).
 *   - The address is fixed: a typed base URL is never used, so the token cannot be sent anywhere else.
 */
const { sniffMime, imageSize } = require('./image');
const BASE = 'https://api.cloudflare.com/client/v4/accounts';
const KEY_RE = /^[a-f0-9]{32}:[A-Za-z0-9_\-]{20,200}$/;
const MAX_INPUTS = 4;
const INPUT_SIDE = 496; // "all input images must be smaller than 512x512"

/** "<account>:<token>" from the host variables, or ''. CLOUDFLARE_AI_TOKEN is separate from the analytics token used by Service limits. */
function envKey(env) {
  const token = String(env.CLOUDFLARE_AI_TOKEN || '').trim();
  const account = String(env.CLOUDFLARE_ACCOUNT_ID || env.R2_ACCOUNT_ID || '').trim();
  return token && account ? `${account}:${token}` : '';
}
/** FLUX.2 edits pictures; the other image models on Workers AI only draw from text. */
const editsPhotos = model => /flux-2/.test(model);

/** Downscales a picture so the model accepts it. `sharp` is optional: without it the edit is refused (and the next engine is tried). */
async function shrink(body) {
  const size = imageSize(body);
  if (size && size.width <= INPUT_SIDE && size.height <= INPUT_SIDE) return body;
  let sharp;
  try { sharp = require('sharp'); } catch { throw Object.assign(new Error('resize unavailable'), { statusCode: 422 }); }
  return sharp(body).rotate().resize(INPUT_SIDE, INPUT_SIDE, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
}

/** The request for one generation / edit: { url, options }. `pictures` = [photo, ...references] as Buffers (empty = text to image). */
async function buildRequest({ key, model, prompt, pictures = [], size }) {
  if (!KEY_RE.test(key) || !/^@cf\/[a-z0-9._\/-]{3,120}$/i.test(model)) throw Object.assign(new Error('cloudflare key'), { statusCode: 401 });
  const [account, token] = key.split(':');
  const url = `${BASE}/${account}/ai/run/${model}`;
  const headers = { Authorization: `Bearer ${token}` };
  if (/flux-2/.test(model)) {
    const form = new FormData();
    form.append('prompt', prompt);
    if (size) { form.append('width', String(size.width)); form.append('height', String(size.height)); }
    let i = 0;
    for (const picture of pictures.slice(0, MAX_INPUTS)) {
      const small = await shrink(picture);
      form.append(`input_image_${i}`, new Blob([small], { type: sniffMime(small) || 'image/jpeg' }), `input${i}`);
      i++;
    }
    return { url, options: { method: 'POST', headers, body: form } };
  }
  if (pictures.length) throw Object.assign(new Error('text to image only'), { statusCode: 422 });
  return { url, options: { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: prompt.slice(0, 2048), steps: 4 }) } };
}
/** The picture of an answer ({ result: { image: base64 } }), or null. */
async function readPicture(response) {
  const data = await response.json();
  const b64 = data?.result?.image || data?.image;
  return typeof b64 === 'string' && b64 ? Buffer.from(b64, 'base64') : null;
}
module.exports = { BASE, KEY_RE, MAX_INPUTS, envKey, editsPhotos, shrink, buildRequest, readPicture };
