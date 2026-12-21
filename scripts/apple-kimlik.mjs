import crypto from 'node:crypto';
import fs from 'node:fs';
const body = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8').replace(/-----[^-]*-----/g, '').replace(/\\n/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
const p8 = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
const b = (x) => Buffer.from(x).toString('base64url');
const tok = () => { const n = Math.floor(Date.now() / 1000); const h = `${b(JSON.stringify({ alg: 'ES256', kid: process.env.EXPO_ASC_KEY_ID, typ: 'JWT' }))}.${b(JSON.stringify({ iss: process.env.EXPO_ASC_ISSUER_ID, iat: n, exp: n + 900, aud: 'appstoreconnect-v1' }))}`; return `${h}.${b(crypto.sign('sha256', Buffer.from(h), { key: p8, dsaEncoding: 'ieee-p1363' }))}`; };
const api = async (m, p, d) => { const r = await fetch('https://api.appstoreconnect.apple.com/v1' + p, { method: m, headers: { Authorization: `Bearer ${tok()}`, 'Content-Type': 'application/json' }, body: d && JSON.stringify(d) }); const t = await r.text(); if (!r.ok) throw new Error(`${m} ${p} ${r.status} ${t.slice(0, 400)}`); return t ? JSON.parse(t) : {}; };
for (const [identifier, name, caps] of [['com.gizra35.olsun', 'Olsun', ['PUSH_NOTIFICATIONS', 'APP_GROUPS', 'IN_APP_PURCHASE']], ['com.gizra35.olsun.widgets', 'Olsun Widget', ['APP_GROUPS']]]) {
  const l = await api('GET', `/bundleIds?filter[identifier]=${identifier}&limit=50`);
  let x = l.data.find((i) => i.attributes.identifier === identifier);
  if (!x) { x = (await api('POST', '/bundleIds', { data: { type: 'bundleIds', attributes: { identifier, name, platform: 'IOS' } } })).data; console.log('oluşturuldu', identifier); } else console.log('zaten var', identifier);
  const have = (await api('GET', `/bundleIds/${x.id}/bundleIdCapabilities`)).data.map((c) => c.attributes.capabilityType);
  for (const capabilityType of caps) if (!have.includes(capabilityType)) await api('POST', '/bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType }, relationships: { bundleId: { data: { type: 'bundleIds', id: x.id } } } } }).then(() => console.log(' +', capabilityType), (e) => console.log(' !', capabilityType, e.message));
}
