// App Store: mağaza görsellerini yükler ve Premium aboneliklerini oluşturur.
// Görseller: store/screenshots/iphone-*.png  ·  Abonelikler: olsun_haftalik, olsun_yillik (grup: Olsun Premium) · Ömür boyu: olsun_omur_boyu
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
  const old = await api('GET', `/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of old.data) await api('DELETE', `/appScreenshots/${s.id}`);
  const files = fs.readdirSync('store/screenshots').filter((f) => f.startsWith(prefix)).sort();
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

const PLANS = [
  { sku: 'olsun_yillik', period: 'ONE_YEAR', level: 1, trial: process.env.TRIAL_DURATION || 'THREE_DAYS', usd: Number(process.env.PRICE_YEAR_USD || '24.99'), tl: Number(process.env.PRICE_YEAR_TL || '399.99'),
    tr: ['Olsun Premium Yıllık', 'Tüm sesler, ağlama algılama, reklamsız. Yıllık.'], en: ['Olsun Premium Yearly', 'All sounds, cry detection, no ads. Yearly.'] },
  { sku: 'olsun_haftalik', period: 'ONE_WEEK', level: 2, usd: Number(process.env.PRICE_WEEK_USD || '2.99'), tl: Number(process.env.PRICE_WEEK_TL || '49.99'),
    tr: ['Olsun Premium Haftalık', 'Tüm sesler, ağlama algılama, reklamsız. Haftalık.'], en: ['Olsun Premium Weekly', 'All sounds, cry detection, no ads. Weekly.'] },
];

let groupId = null;
await step('Abonelik grubu (Olsun Premium)', async () => {
  const groups = await api('GET', `/apps/${APP_ID}/subscriptionGroups?limit=50`);
  const g = groups.data.find((x) => x.attributes.referenceName === 'Olsun Premium');
  if (g) { groupId = g.id; return 'zaten var'; }
  groupId = (await api('POST', '/subscriptionGroups', { data: { type: 'subscriptionGroups', attributes: { referenceName: 'Olsun Premium' },
    relationships: { app: { data: { type: 'apps', id: APP_ID } } } } })).data.id;
  for (const [locale, name] of [['tr', 'Olsun Premium'], ['en-US', 'Olsun Premium']]) {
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
        reviewNote: 'Auto-renewable subscription. Unlocks all 12 sounds, cry-triggered auto restart, unlimited mixing and recordings, all-night timer, and removes ads. Open the app > tap any locked sound (lock icon) or Settings tab > Olsun Premium.' },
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
    await uploadAsset('/subscriptionAppStoreReviewScreenshots', 'subscriptionAppStoreReviewScreenshots', 'subscription', 'subscriptions', subId, 'store/review-premium.png');
  });
}

let iapId = null;
const SKU = 'olsun_omur_boyu';
await step('Ömür boyu ürünü (olsun_omur_boyu)', async () => {
  const list = await api('GET', `/v1/apps/${APP_ID}/inAppPurchasesV2?limit=50`);
  const found = list.data.find((p) => p.attributes.productId === SKU);
  if (found) { iapId = found.id; return 'zaten var'; }
  const made = await api('POST', '/v2/inAppPurchases', { data: { type: 'inAppPurchases',
    attributes: { name: 'Olsun Premium Lifetime', productId: SKU, inAppPurchaseType: 'NON_CONSUMABLE', familySharable: false,
      reviewNote: 'One-time (lifetime) purchase. Same benefits as the subscription: all sounds, cry-triggered auto restart, unlimited mixing and recordings, all-night timer, no ads. Open the app > tap any locked sound or Settings tab > Olsun Premium.' },
    relationships: { app: { data: { type: 'apps', id: APP_ID } } } } });
  iapId = made.data.id;
  return 'oluşturuldu';
});

if (iapId) {
  await step('Ömür boyu: Türkçe/İngilizce ad ve açıklama', async () => {
    const ex = await api('GET', `/v2/inAppPurchases/${iapId}/inAppPurchaseLocalizations`);
    if (!ex.data.some((l) => l.attributes.locale === 'en-US')) await api('POST', '/inAppPurchaseLocalizations', { data: { type: 'inAppPurchaseLocalizations',
      attributes: { locale: 'en-US', name: 'Olsun Premium Lifetime', description: 'All sounds, cry detection, no ads. One-time.' },
      relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iapId } } } } });
    if (ex.data.some((l) => l.attributes.locale === 'tr')) return 'zaten var';
    await api('POST', '/inAppPurchaseLocalizations', { data: { type: 'inAppPurchaseLocalizations',
      attributes: { locale: 'tr', name: 'Olsun Premium Ömür Boyu', description: 'Tüm sesler, ağlama algılama, reklamsız. Tek sefer.' },
      relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iapId } } } } });
  });
  await step('Ömür boyu: fiyat', async () => {
    const pick = async (terr, want) => {
      let next = `/v2/inAppPurchases/${iapId}/pricePoints?filter[territory]=${terr}&limit=200`;
      const points = [];
      while (next) {
        const r = await api('GET', next.replace('https://api.appstoreconnect.apple.com', ''));
        points.push(...r.data);
        next = r.links && r.links.next;
      }
      return points.map((p) => ({ id: p.id, price: Number(p.attributes.customerPrice) })).filter((p) => p.price > 0)
        .sort((a, b) => Math.abs(a.price - want) - Math.abs(b.price - want))[0];
    };
    const usa = await pick('USA', Number(process.env.PRICE_LIFE_USD || '39.99'));
    const tur = await pick('TUR', Number(process.env.PRICE_LIFE_TL || '699.99'));
    await api('POST', '/inAppPurchasePriceSchedules', {
      data: { type: 'inAppPurchasePriceSchedules', relationships: {
        inAppPurchase: { data: { type: 'inAppPurchases', id: iapId } },
        baseTerritory: { data: { type: 'territories', id: 'USA' } },
        manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }, { type: 'inAppPurchasePrices', id: '${p1}' }] } } },
      included: [
        { type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
          relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: usa.id } } } },
        { type: 'inAppPurchasePrices', id: '${p1}', attributes: { startDate: null },
          relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: tur.id } } } },
      ],
    });
    return `ABD ${usa.price} $, Türkiye ${tur.price} TL (diğer ülkeler otomatik)`;
  });
  await step('Ömür boyu: satış ülkeleri', async () => {
    const t = await api('GET', '/territories?limit=200');
    await api('POST', '/inAppPurchaseAvailabilities', { data: { type: 'inAppPurchaseAvailabilities',
      attributes: { availableInNewTerritories: true },
      relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iapId } },
        availableTerritories: { data: t.data.map((x) => ({ type: 'territories', id: x.id })) } } } });
    return `${t.data.length} ülke`;
  });
  await step('Ömür boyu: inceleme görseli', async () => {
    await uploadAsset('/inAppPurchaseAppStoreReviewScreenshots', 'inAppPurchaseAppStoreReviewScreenshots', 'inAppPurchaseV2', 'inAppPurchases', iapId, 'store/review-premium.png');
  });
}

console.log('\n===== ÖZET =====');
for (const r of results) console.log(r);
