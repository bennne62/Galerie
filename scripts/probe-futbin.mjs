import { mkdir, writeFile } from 'node:fs/promises';

const candidates = [
  'https://www.futbin.com/players?page=1&year=27',
  'https://www.futbin.com/players?page=1',
  'https://www.futbin.com/27/players?page=1',
  'https://www.futbin.com/players?page=1&version=gold&year=27',
  'https://www.futbin.com/players?page=1&sort=Player_Rating&order=desc&year=27'
];
const headers = {
  accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
  referer: 'https://www.futbin.com/'
};
const attempts = [];
for (const url of candidates) {
  try {
    const response = await fetch(url, { headers, redirect: 'follow' });
    const body = await response.text();
    const markers = ['player-table', 'player_name_players', 'data-playerid', '__NEXT_DATA__', 'csrf-token', 'cloudflare'];
    attempts.push({
      requestedUrl: url,
      finalUrl: response.url,
      status: response.status,
      contentType: response.headers.get('content-type'),
      bytes: body.length,
      markers: Object.fromEntries(markers.map(m => [m, body.toLowerCase().includes(m.toLowerCase())])),
      sample: body.slice(0, 1200),
      playerRowSample: (body.match(/<tr[^>]*>[sS]{0,2000}?<\/tr>/i) || [null])[0]
    });
  } catch (error) {
    attempts.push({ requestedUrl: url, error: String(error) });
  }
}
await mkdir('data', { recursive: true });
await writeFile('data/futbin-probe.json', JSON.stringify({ checkedAt: new Date().toISOString(), attempts }, null, 2));
console.log(JSON.stringify(attempts.map(({requestedUrl,finalUrl,status,contentType,bytes,markers,error}) => ({requestedUrl,finalUrl,status,contentType,bytes,markers,error})), null, 2));
