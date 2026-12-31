// Poster art providers. Each takes a prompt and returns a data URL.
//  openai : OpenAI Images API, or any service that copies it (set the base URL)
//  sdwebui: a local Stable Diffusion WebUI started with --api (free, no key)
//  proxy  : your own server. POST {prompt} with a bearer token, reply {image: "<base64 png>"}. Use this for the Steam release.
const DEFAULT_URL = { openai: 'https://api.openai.com/v1', sdwebui: 'http://127.0.0.1:7860', proxy: '' };
async function post(url, body, key, fetchFn) {
  let r;
  try { r = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) }); } catch (e) { throw new Error(e.name === 'TimeoutError' ? 'The image service took too long to answer.' : `Couldn’t reach the image service at ${new URL(url).host}.`); }
  const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch { /* handled below */ }
  if (!r.ok) throw new Error(j.error?.message || j.error || `The image service answered with error ${r.status}.`);
  return j;
}
async function generate(cfg, prompt, fetchFn = fetch) {
  const base = (cfg.url || DEFAULT_URL[cfg.provider] || '').replace(/\/$/, ''); if (!/^https?:\/\//.test(base)) throw new Error('Set the image service address in Settings first.');
  let b64;
  if (cfg.provider === 'sdwebui') b64 = (await post(`${base}/sdapi/v1/txt2img`, { prompt, negative_prompt: 'text, letters, watermark, logo, signature, frame', width: 640, height: 960, steps: 28, cfg_scale: 6.5 }, cfg.key, fetchFn)).images?.[0];
  else if (cfg.provider === 'proxy') b64 = (await post(base, { prompt, width: 1024, height: 1536 }, cfg.key, fetchFn)).image;
  else { if (!cfg.key) throw new Error('Add your API key in Settings first.'); b64 = (await post(`${base}/images/generations`, { model: cfg.model || 'gpt-image-2.5-flare', prompt, size: '1024x1536', quality: 'medium', n: 1 }, cfg.key, fetchFn)).data?.[0]?.b64_json; }
  if (typeof b64 !== 'string' || !b64) throw new Error('The image service didn’t return a picture.');
  b64 = b64.replace(/^data:[^,]*,/, '');
  const mime = b64.startsWith('/9j/') ? 'image/jpeg' : b64.startsWith('UklGR') ? 'image/webp' : 'image/png';
  return `data:${mime};base64,${b64}`;
}
module.exports = { generate, DEFAULT_URL };
