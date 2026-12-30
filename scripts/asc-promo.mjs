// Yalnızca TANITIM METNİNİ (promotional text) değiştirir. Apple incelemesi gerekmez.
// Metin: store/appstore-tr.json → promotionalText. Başka hiçbir alana dokunmaz.
// Önce ve sonra mevcut değerleri yazar (anahtar kelimeler sadece okunur).
import crypto from 'node:crypto';
import fs from 'node:fs';

const KEY_ID = process.env.EXPO_ASC_KEY_ID;
const ISSUER = process.env.EXPO_ASC_ISSUER_ID;
const APP_ID = fs.readFileSync('store/asc-app-id.txt', 'utf8').trim();
const LOCALE = process.env.PROMO_LOCALE || 'tr';
const TEXT = JSON.parse(fs.readFileSync(`store/appstore-${LOCALE}.json`, 'utf8')).promotionalText;
if (!TEXT || TEXT.length > 170) throw new Error(`Tanıtım metni boş ya da 170 karakterden uzun (${TEXT?.length})`);
const raw = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8');
const body = raw.replace(/-----[^-]*-----/g, '').replace(/\\n/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
const p8 = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
const b64u = (b) => Buffer.from(b).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const c = b64u(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' }));
  return `${h}.${c}.${b64u(crypto.sign('sha256', Buffer.from(`${h}.${c}`), { key: p8, dsaEncoding: 'ieee-p1363' }))}`;
}
async function api(method, path, data) {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1' + path, { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${t.slice(0, 700)}`);
  return t ? JSON.parse(t) : {};
}

const versions = await api('GET', `/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&limit=10`);
const live = versions.data.filter((v) => ['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'].includes(v.attributes.appStoreState || v.attributes.appVersionState));
console.log('Sürümler:', versions.data.map((v) => `${v.attributes.versionString} ${v.attributes.appStoreState || v.attributes.appVersionState}`).join(' | '));
if (!live.length) throw new Error('Yayında sürüm bulunamadı');
// Yayındaki sürüm + varsa hazırlanmakta olan sürüm: ikisine de aynı metin yazılır (yeni sürüm çıkınca metin kaybolmasın)
const targets = versions.data.filter((v) => ['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION', 'PREPARE_FOR_SUBMISSION'].includes(v.attributes.appStoreState || v.attributes.appVersionState));
for (const v of targets) {
  const locs = await api('GET', `/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
  for (const l of locs.data) console.log(`ÖNCE ${v.attributes.versionString} ${l.attributes.locale}: tanıtım="${l.attributes.promotionalText || ''}" | anahtar kelimeler="${l.attributes.keywords || ''}"`);
  const l = locs.data.find((x) => x.attributes.locale.toLowerCase().startsWith(LOCALE));
  if (!l) { console.log(`${v.attributes.versionString}: ${LOCALE} dili yok, atlandı`); continue; }
  await api('PATCH', `/appStoreVersionLocalizations/${l.id}`, { data: { type: 'appStoreVersionLocalizations', id: l.id, attributes: { promotionalText: TEXT } } });
  const after = await api('GET', `/appStoreVersionLocalizations/${l.id}`);
  const ok = after.data.attributes.promotionalText === TEXT;
  console.log(`${ok ? '✅' : '❌'} SONRA ${v.attributes.versionString} ${LOCALE}: "${after.data.attributes.promotionalText}" (${TEXT.length} karakter)`);
  if (!ok) process.exitCode = 1;
}
