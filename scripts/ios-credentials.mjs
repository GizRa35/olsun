// iPhone imzalama sertifikası + App Store profili hazırlar (App Store Connect API ile).
// GitHub Actions içinde çalışır. Sertifika ilk seferde oluşturulur, şifrelenip
// credentials/ios.enc olarak depoya kaydedilir; sonraki derlemelerde yeniden kullanılır.
// Gerekli ortam değişkenleri: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID, BUNDLE_ID
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const KEY_PATH = process.env.EXPO_ASC_API_KEY_PATH;
const KEY_ID = process.env.EXPO_ASC_KEY_ID;
const ISSUER = process.env.EXPO_ASC_ISSUER_ID;
const BUNDLE = process.env.BUNDLE_ID || 'com.gizra35.olsun';
const PROFILE_NAME = 'Olsun App Store (CI)';
const DIR = 'credentials';
const ENC = `${DIR}/ios.enc`;
const API = 'https://api.appstoreconnect.apple.com/v1';

// Anahtarı düzgün PEM biçimine getir (yapıştırırken satır sonları bozulmuş olabilir)
const rawKey = fs.readFileSync(KEY_PATH, 'utf8');
const body = rawKey.replace(/-----[^-]*-----/g, '').replace(/\\n/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
const p8 = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
fs.writeFileSync(KEY_PATH, p8);
try { const fp = crypto.createHash('sha256').update(crypto.createPublicKey(p8).export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 12); console.log('Apple anahtarı okundu. Parmak izi:', fp, 'Key ID:', KEY_ID); }
catch (e) { throw new Error(`Apple anahtarı okunamadı (uzunluk ${body.length}). GitHub'daki ASC_API_KEY_P8 içeriğini kontrol edin: ${e.message}`); }
process.env.ENC_PASS = crypto.createHash('sha256').update(p8.replace(/\s+/g, '')).digest('hex');
const b64u = (b) => Buffer.from(b).toString('base64url');

let MODE = 'team';
function token() {
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const claims = MODE === 'individual'
    ? { sub: 'user', iat: now, exp: now + 1000, aud: 'appstoreconnect-v1' }
    : { iss: ISSUER, iat: now, exp: now + 1000, aud: 'appstoreconnect-v1' };
  const body = b64u(JSON.stringify(claims));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: p8, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}

async function api(method, path, data) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  });
  const text = await r.text();
  if (!r.ok && !(method === 'GET' && r.status === 404)) {
    throw new Error(`${method} ${path} -> ${r.status}: ${text.slice(0, 600)}`);
  }
  return r.status === 404 ? null : text ? JSON.parse(text) : {};
}

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ['pipe', 'pipe', 'inherit'], ...opts });

// Bağlantı testi (önce ekip anahtarı, olmazsa bireysel anahtar biçimi)
let test;
for (const m of ['team', 'individual']) {
  MODE = m;
  test = await fetch(API + '/apps?limit=1', { headers: { Authorization: `Bearer ${token()}` } });
  console.log(`Apple bağlantı testi (${m}):`, test.status, test.status === 200 ? 'başarılı' : (await test.text()).slice(0, 200));
  if (test.status !== 401) break;
}
if (test.status === 401) throw new Error('Apple anahtarı reddedildi: Key ID, Issuer ID veya GitHub\'daki ASC_API_KEY_P8 dosyası birbiriyle eşleşmiyor ya da anahtar iptal edilmiş.');

fs.mkdirSync(DIR, { recursive: true });
let state = null;

// 1) Kayıtlı şifreli sertifika varsa aç
if (fs.existsSync(ENC)) {
  try {
    const raw = sh('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-in', ENC, '-pass', 'env:ENC_PASS']);
    state = JSON.parse(raw.toString());
    const c = await api('GET', `/certificates/${state.certId}`);
    if (!c) { console.log('Kayıtlı sertifika Apple tarafında yok, yenisi oluşturulacak.'); state = null; }
    else console.log('Kayıtlı sertifika kullanılıyor:', state.certId);
  } catch (e) {
    console.log('Kayıtlı sertifika açılamadı, yenisi oluşturulacak:', e.message);
    state = null;
  }
}

// 2) Yoksa yeni sertifika oluştur
if (!state) {
  sh('openssl', ['genrsa', '-out', `${DIR}/dist.key`, '2048']);
  const csr = sh('openssl', ['req', '-new', '-key', `${DIR}/dist.key`, '-subj', '/CN=GizRa35 CI/C=TR']).toString();
  const csrContent = csr.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  let res;
  for (const certificateType of ['DISTRIBUTION', 'IOS_DISTRIBUTION']) {
    try {
      res = await api('POST', '/certificates', { data: { type: 'certificates', attributes: { certificateType, csrContent } } });
      break;
    } catch (e) {
      console.log(`${certificateType} oluşturulamadı: ${e.message}`);
    }
  }
  if (!res) {
    const list = await api('GET', '/certificates?limit=50').catch(() => null);
    console.log('Hesaptaki sertifikalar:');
    for (const c of list?.data || []) console.log(' -', c.attributes.certificateType, '|', c.attributes.name, '| bitiş:', (c.attributes.expirationDate || '').slice(0, 10), '| id:', c.id);
    throw new Error('Apple hesabında dağıtım sertifikası sınırı dolu. developer.apple.com > Certificates bölümünden kullanılmayan bir Distribution sertifikası iptal edilmeli.');
  }
  const certId = res.data.id;
  fs.writeFileSync(`${DIR}/dist.cer`, Buffer.from(res.data.attributes.certificateContent, 'base64'));
  sh('openssl', ['x509', '-inform', 'DER', '-in', `${DIR}/dist.cer`, '-out', `${DIR}/dist.pem`]);
  const password = crypto.randomBytes(18).toString('base64url');
  sh('openssl', ['pkcs12', '-export', '-inkey', `${DIR}/dist.key`, '-in', `${DIR}/dist.pem`, '-out', `${DIR}/dist.p12`,
    '-passout', `pass:${password}`, '-certpbe', 'PBE-SHA1-3DES', '-keypbe', 'PBE-SHA1-3DES', '-macalg', 'sha1']);
  state = { certId, password, p12: fs.readFileSync(`${DIR}/dist.p12`).toString('base64') };
  sh('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-iter', '200000', '-salt', '-out', ENC, '-pass', 'env:ENC_PASS'],
    { input: JSON.stringify(state) });
  for (const f of ['dist.key', 'dist.cer', 'dist.pem']) fs.rmSync(`${DIR}/${f}`, { force: true });
  console.log('Yeni sertifika oluşturuldu:', certId);
  fs.writeFileSync(`${DIR}/.new`, '1');
}
fs.writeFileSync(`${DIR}/dist.p12`, Buffer.from(state.p12, 'base64'));

// 3-5) Her hedef (uygulama + widget) için uygulama kimliği, yetenekler ve App Store profili
const TARGETS = [
  { target: 'Olsun', bundle: BUNDLE, name: 'Olsun', profile: PROFILE_NAME, push: true, groups: true },
  { target: 'ExpoWidgetsTarget', bundle: `${BUNDLE}.widgets`, name: 'Olsun Widget', profile: 'Olsun Widget App Store (CI)', push: false, groups: true },
];

const creds = {};
for (const t of TARGETS) {
  const ids = await api('GET', `/bundleIds?filter[identifier]=${encodeURIComponent(t.bundle)}&limit=50`);
  let bundle = (ids?.data || []).find((b) => b.attributes.identifier === t.bundle && b.attributes.platform !== 'MAC_OS');
  if (!bundle) {
    const made = await api('POST', '/bundleIds', {
      data: { type: 'bundleIds', attributes: { identifier: t.bundle, name: t.name, platform: 'IOS' } },
    });
    bundle = made.data;
    console.log('Apple uygulama kimliği oluşturuldu:', t.bundle);
  }

  if (t.push) {
    // Hatırlatma bildirimleri için "Push Notifications" yeteneği açık olmalı (expo-notifications bunu ister)
    const caps = await api('GET', `/bundleIds/${bundle.id}/bundleIdCapabilities`);
    if (!(caps?.data || []).some((c) => c.attributes.capabilityType === 'PUSH_NOTIFICATIONS')) {
      await api('POST', '/bundleIdCapabilities', {
        data: {
          type: 'bundleIdCapabilities',
          attributes: { capabilityType: 'PUSH_NOTIFICATIONS' },
          relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } } },
        },
      });
      console.log('Bildirim yeteneği açıldı.');
    }
  }

  if (t.groups) {
    // Widget ile uygulama aynı klasörü paylaşır (App Groups). Grubun kendisi (group.com.gizra35.olsun)
    // API ile oluşturulamaz: developer.apple.com > Identifiers bölümünde bir kez oluşturulup iki kimliğe de seçilir.
    const caps = await api('GET', `/bundleIds/${bundle.id}/bundleIdCapabilities`);
    if (!(caps?.data || []).some((c) => c.attributes.capabilityType === 'APP_GROUPS')) {
      await api('POST', '/bundleIdCapabilities', {
        data: {
          type: 'bundleIdCapabilities',
          attributes: { capabilityType: 'APP_GROUPS' },
          relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } } },
        },
      });
      console.log('App Groups yeteneği açıldı:', t.bundle);
    }
  }

  // Eski CI profilini sil, yenisini oluştur
  const old = await api('GET', `/profiles?filter[name]=${encodeURIComponent(t.profile)}&limit=50`);
  for (const p of old?.data || []) {
    if (p.attributes.name === t.profile) await api('DELETE', `/profiles/${p.id}`).catch(() => {});
  }
  const prof = await api('POST', '/profiles', {
    data: {
      type: 'profiles',
      attributes: { name: t.profile, profileType: 'IOS_APP_STORE' },
      relationships: {
        bundleId: { data: { type: 'bundleIds', id: bundle.id } },
        certificates: { data: [{ type: 'certificates', id: state.certId }] },
      },
    },
  });
  const path = `${DIR}/${t.target}.mobileprovision`;
  fs.writeFileSync(path, Buffer.from(prof.data.attributes.profileContent, 'base64'));
  creds[t.target] = {
    provisioningProfilePath: path,
    distributionCertificate: { path: `${DIR}/dist.p12`, password: state.password },
  };
  console.log(`Profil hazır: ${t.target} (${t.bundle})`);
}

// EAS için credentials.json (birden çok hedef)
fs.writeFileSync('credentials.json', JSON.stringify({ ios: creds }, null, 2));
console.log('iPhone imzalama dosyaları hazır.');
