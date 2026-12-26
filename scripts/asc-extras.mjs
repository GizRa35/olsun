// App Store: mağaza görsellerini yükler ve Premium aboneliklerini oluşturur.
// Görseller: store/screenshots/iphone-*.png  ·  Abonelikler: olsun_aylik, olsun_yillik (grup: Olsun Pro)
// Fiyat: ABD temel fiyatından tüm ülkelere eşitlenir, Türkiye için ayrıca TL fiyatı verilir.
import crypto from 'node:crypto';
import fs from 'node:fs';

const KEY_ID = process.env.EXPO_ASC_KEY_ID;
const ISSUER = process.env.EXPO_ASC_ISSUER_ID;
const APP_ID = process.env.ASC_APP_ID || fs.readFileSync('store/asc-app-id.txt', 'utf8').trim();
if (!APP_ID) throw new Error('store/asc-app-id.txt dosyasına App Store Connect uygulama numarası (Apple ID) yazılmalı.');
const M = JSON.parse(fs.readFileSync('store/appstore-tr.json', 'utf8'));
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
  const url = path.startsWith('/v') ? 'https://api.appstoreconnect.apple.com' + path : 'https://api.appstoreconnect.apple.com/v1' + path;
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${t.slice(0, 700)}`);
  return t ? JSON.parse(t) : {};
}
const results = [];
async function step(name, fn) {
  try { const m = await fn(); results.push(`✅ ${name}${m ? ' — ' + m : ''}`); }
  catch (e) { results.push(`❌ ${name} — ${e.message}`); }
}


import path from 'node:path';
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');

async function uploadAsset(createPath, createType, relName, relType, relId, file) {
  const buf = fs.readFileSync(file);
  const made = await api('POST', createPath, {
    data: { type: createType, attributes: { fileName: path.basename(file), fileSize: buf.length },
      relationships: { [relName]: { data: { type: relType, id: relId } } } },
  });
  for (const op of made.data.attributes.uploadOperations) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const r = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error(`yükleme ${r.status}`);
  }
  await api('PATCH', `${createPath}/${made.data.id}`, { data: { type: createType, id: made.data.id, attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
  return made.data.id;
}

const versions = await api('GET', `/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&limit=10`);
const version = versions.data[0];

for (const [locale, prefix] of [['tr', 'iphone-tr-'], ['en-US', 'iphone-en-']]) {
await step(`Mağaza görselleri (${locale}, iPhone 6.7"/6.9")`, async () => {
  const locs = await api('GET', `/appStoreVersions/${version.id}/appStoreVersionLocalizations`);
  const loc = locs.data.find((l) => l.attributes.locale === locale);
  if (!loc) throw new Error(`${locale} dili yok — önce "App Store bilgilerini doldur" çalıştırılmalı`);
  const sets = await api('GET', `/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_67');
  if (!set) {
    set = (await api('POST', '/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } })).data;
  }
  const files = fs.existsSync('store/screenshots') ? fs.readdirSync('store/screenshots').filter((f) => f.startsWith(prefix)).sort() : [];
  if (!files.length) return 'görsel henüz hazır değil';
  const old = await api('GET', `/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of old.data) await api('DELETE', `/appScreenshots/${s.id}`);
  for (const f of files) await uploadAsset('/appScreenshots', 'appScreenshots', 'appScreenshotSet', 'appScreenshotSets', set.id, `store/screenshots/${f}`);
  return `${files.length} görsel yüklendi`;
});
}


const getAll = async (p) => {
  const out = [];
  let next = p;
  while (next) {
    const r = await api('GET', next.replace('https://api.appstoreconnect.apple.com', ''));
    out.push(...r.data);
    next = r.links && r.links.next;
  }
  return out;
};

// Yıllık ve aylık aynı düzeyde: aynı özellikler, yalnızca süre farklı
const PLANS = [
  { sku: 'olsun_yillik', period: 'ONE_YEAR', level: 1, usd: 19.99, tl: 399.99,
    tr: ['Olsun Pro Yıllık', 'Sınırsız pano, video, yedekleme'], en: ['Olsun Pro Yearly', 'Unlimited boards, video, backup'] },
  { sku: 'olsun_aylik', period: 'ONE_MONTH', level: 1, usd: 3.99, tl: 79.99,
    tr: ['Olsun Pro Aylık', 'Sınırsız pano, video, yedekleme'], en: ['Olsun Pro Monthly', 'Unlimited boards, video, backup'] },
];

let groupId = null;
await step('Abonelik grubu (Olsun Pro)', async () => {
  const groups = await api('GET', `/apps/${APP_ID}/subscriptionGroups?limit=50`);
  const g = groups.data.find((x) => x.attributes.referenceName === 'Olsun Pro');
  if (g) { groupId = g.id; return 'zaten var'; }
  groupId = (await api('POST', '/subscriptionGroups', { data: { type: 'subscriptionGroups', attributes: { referenceName: 'Olsun Pro' },
    relationships: { app: { data: { type: 'apps', id: APP_ID } } } } })).data.id;
  for (const [locale, name] of [['tr', 'Olsun Pro'], ['en-US', 'Olsun Pro']]) {
    await api('POST', '/subscriptionGroupLocalizations', { data: { type: 'subscriptionGroupLocalizations', attributes: { locale, name },
      relationships: { subscriptionGroup: { data: { type: 'subscriptionGroups', id: groupId } } } } });
  }
  return 'oluşturuldu';
});

const territories = groupId ? (await api('GET', '/territories?limit=200')).data.map((x) => x.id) : [];

for (const plan of groupId ? PLANS : []) {
  let subId = null;
  await step(`Abonelik ${plan.sku}`, async () => {
    const subs = await api('GET', `/subscriptionGroups/${groupId}/subscriptions?limit=50`);
    const f = subs.data.find((x) => x.attributes.productId === plan.sku);
    if (f) { subId = f.id; return 'zaten var'; }
    subId = (await api('POST', '/subscriptions', { data: { type: 'subscriptions',
      attributes: { name: plan.en[0], productId: plan.sku, subscriptionPeriod: plan.period, groupLevel: plan.level, familySharable: false,
        reviewNote: 'Auto-renewable subscription. Unlocks unlimited boards, the 1-minute video export, all templates, fonts and stickers, and backup. To find it: Settings tab > Olsun Pro.' },
      relationships: { group: { data: { type: 'subscriptionGroups', id: groupId } } } } })).data.id;
    return 'oluşturuldu';
  });
  if (!subId) continue;
  await step(`${plan.sku}: Türkçe/İngilizce ad`, async () => {
    const ex = await api('GET', `/subscriptions/${subId}/subscriptionLocalizations`);
    for (const [locale, [name, description]] of [['tr', plan.tr], ['en-US', plan.en]]) {
      if (ex.data.some((l) => l.attributes.locale === locale)) continue;
      await api('POST', '/subscriptionLocalizations', { data: { type: 'subscriptionLocalizations', attributes: { locale, name, description },
        relationships: { subscription: { data: { type: 'subscriptions', id: subId } } } } });
    }
  });
  await step(`${plan.sku}: satış ülkeleri`, async () => {
    await api('POST', '/subscriptionAvailabilities', { data: { type: 'subscriptionAvailabilities', attributes: { availableInNewTerritories: true },
      relationships: { subscription: { data: { type: 'subscriptions', id: subId } },
        availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } } } });
    return `${territories.length} ülke`;
  });
  await step(`${plan.sku}: fiyatlar`, async () => {
    const existing = await api('GET', `/subscriptions/${subId}/prices?limit=1`);
    if (existing.data.length) return 'zaten var';
    const pick = async (terr, want) => {
      const pts = await getAll(`/v1/subscriptions/${subId}/pricePoints?filter[territory]=${terr}&limit=200`);
      return pts.map((p) => ({ id: p.id, price: Number(p.attributes.customerPrice) })).filter((p) => p.price > 0)
        .sort((a, b) => Math.abs(a.price - want) - Math.abs(b.price - want))[0];
    };
    const usa = await pick('USA', plan.usd);
    const eq = await getAll(`/v1/subscriptionPricePoints/${usa.id}/equalizations?limit=200&include=territory`);
    const tur = await pick('TUR', plan.tl);
    const all = [{ id: usa.id, terr: 'USA' }, ...eq.map((p) => ({ id: p.id, terr: p.relationships?.territory?.data?.id }))]
      .filter((p) => p.terr !== 'TUR');
    all.push({ id: tur.id, terr: 'TUR' });
    let n = 0;
    for (const p of all) {
      try {
        await api('POST', '/subscriptionPrices', { data: { type: 'subscriptionPrices', attributes: { startDate: null, preserveCurrentPrice: false },
          relationships: { subscription: { data: { type: 'subscriptions', id: subId } }, subscriptionPricePoint: { data: { type: 'subscriptionPricePoints', id: p.id } } } } });
        n++;
      } catch {}
    }
    return `ABD ${usa.price} $, Türkiye ${tur.price} TL, toplam ${n} ülke`;
  });
  if (plan.trial) await step(`${plan.sku}: ücretsiz deneme (${plan.trial})`, async () => {
    const ex = await api('GET', `/subscriptions/${subId}/introductoryOffers?limit=1`);
    if (ex.data.length) return 'zaten var';
    // Ücretsiz deneme ülke ülke tanımlanır (yeni aboneler için, her kullanıcıya bir kez)
    let n = 0;
    for (const terr of territories) {
      try {
        await api('POST', '/subscriptionIntroductoryOffers', { data: { type: 'subscriptionIntroductoryOffers',
          attributes: { duration: plan.trial, offerMode: 'FREE_TRIAL', numberOfPeriods: 1, startDate: null, endDate: null },
          relationships: { subscription: { data: { type: 'subscriptions', id: subId } }, territory: { data: { type: 'territories', id: terr } } } } });
        n++;
      } catch (e) { if (n === 0 && terr === territories[0]) throw e; }
    }
    return `${n} ülkede`;
  });
  await step(`${plan.sku}: inceleme görseli`, async () => {
    if (!fs.existsSync('store/review-premium.png')) return 'görsel henüz hazır değil';
    const cur = await api('GET', `/subscriptions/${subId}/appStoreReviewScreenshot`).catch(() => null);
    const st = cur?.data?.attributes?.assetDeliveryState?.state;
    if (cur?.data && st === 'COMPLETE') return 'zaten var';
    if (cur?.data) await api('DELETE', `/subscriptionAppStoreReviewScreenshots/${cur.data.id}`).catch(() => null);
    await uploadAsset('/subscriptionAppStoreReviewScreenshots', 'subscriptionAppStoreReviewScreenshots', 'subscription', 'subscriptions', subId, 'store/review-premium.png');
  });
}

console.log('\n===== ÖZET =====');
for (const r of results) console.log(r);

if (groupId) for (const x of (await api('GET', `/subscriptionGroups/${groupId}/subscriptions?limit=50`)).data) console.log(x.attributes.productId, x.attributes.subscriptionPeriod, x.attributes.state);
