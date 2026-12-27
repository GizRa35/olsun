// Sertifikaları listeler; SIL=1 ise yalnız CI.n otomatik oluşturduğu eski geliştirme sertifikalarını iptal eder
import crypto from 'node:crypto';
import fs from 'node:fs';

const KEY_ID = process.env.EXPO_ASC_KEY_ID;
const ISSUER = process.env.EXPO_ASC_ISSUER_ID;
const raw = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8');
const body = raw.replace(/-----[^-]*-----/g, '').replace(/\\n/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
const p8 = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
const b64u = (b) => Buffer.from(b).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const c = b64u(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 1000, aud: 'appstoreconnect-v1' }));
  const s = crypto.sign('sha256', Buffer.from(`${h}.${c}`), { key: p8, dsaEncoding: 'ieee-p1363' });
  return `${h}.${c}.${b64u(s)}`;
}
async function api(method, path, data) {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1' + path, {
    method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${t.slice(0, 500)}`);
  return t ? JSON.parse(t) : {};
}

console.log('=== Son yapılar ===');

const r = await api('GET', '/certificates?limit=200&fields[certificates]=name,certificateType,displayName,expirationDate,platform');
const list = r.data.map((c) => ({ id: c.id, ...c.attributes }));
for (const c of list) console.log(`${c.certificateType} | ${c.name} | ${c.displayName} | ${c.expirationDate} | ${c.id}`);
if (process.env.SIL === '1') {
  // Yalnız derleme makinesinin kendi oluşturduğu geliştirme sertifikaları ("Created via API").
  // Dağıtım sertifikalarına ve Gizem'in kendi geliştirme sertifikasına dokunulmaz.
  const dev = list.filter((c) => c.certificateType === 'DEVELOPMENT' && c.name === 'Apple Development: Created via API');
  for (const c of dev) { await api('DELETE', `/certificates/${c.id}`); console.log('iptal edildi:', c.name, c.id); }
}
