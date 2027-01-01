import { mkdir, writeFile } from 'node:fs/promises';

const candidates = [
  'https://www.fut.gg/api/fut/players/27/?count=5',
  'https://www.fut.gg/api/fut/players/27/?page=1&count=5',
  'https://www.fut.gg/api/fut/players/?game=27&count=5'
];
const headers = {
  accept: 'application/json, text/plain, */*',
  referer: 'https://www.fut.gg/players/',
  'x-requested-with': 'XMLHttpRequest',
  'user-agent': 'Mozilla/5.0 (compatible; FC27GalleryTracker/1.0)'
};
const attempts = [];
let found = null;
for (const url of candidates) {
  try {
    const response = await fetch(url, { headers });
    const text = await response.text();
    let json;
    try { json = JSON.parse(text); } catch {}
    attempts.push({
      url,
      status: response.status,
      contentType: response.headers.get('content-type'),
      keys: json && typeof json === 'object' ? Object.keys(json) : [],
      dataKeys: json?.data && typeof json.data === 'object' ? Object.keys(json.data) : [],
      sample: json?.data?.data?.[0] ?? json?.data?.[0] ?? json?.data ?? null,
      preview: json ? undefined : text.slice(0, 250)
    });
    if (response.ok && json) { found = { url, json }; break; }
  } catch (error) {
    attempts.push({ url, error: String(error) });
  }
}
await mkdir('data', { recursive: true });
await writeFile('data/futgg-probe.json', JSON.stringify({ checkedAt: new Date().toISOString(), found: !!found, attempts, response: found?.json ?? null }, null, 2));
console.log(JSON.stringify({ found: !!found, attempts: attempts.map(({url,status,contentType,keys,dataKeys,error}) => ({url,status,contentType,keys,dataKeys,error})) }, null, 2));
if (!found) process.exitCode = 2;
