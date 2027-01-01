#!/usr/bin/env node
// Fetch FC 27 base player items from EA's official public ratings feed.
import { mkdir, writeFile } from 'node:fs/promises';

const ENDPOINT = 'https://drop-api.ea.com/rating/ea-sports-fc';
const HEADERS = {
  accept: 'application/json',
  'drop-referrer': 'https://www.ea.com/games/ea-sports-fc/ratings',
};
const PAGE_SIZE = 100;
const CONCURRENCY = 5;

async function getPage(offset) {
  const url = new URL(ENDPOINT);
  url.searchParams.set('locale', 'en');
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('offset', String(offset));
  url.searchParams.set('_e', 'fc27');
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`EA returned HTTP ${response.status} for offset ${offset}`);
  const data = await response.json();
  if (!Array.isArray(data.items)) throw new Error('EA response has no items array');
  return data;
}

function mapPlayer(p) {
  const rating = p.overallRating ?? 0;
  const stats = p.stats ?? {};
  const value = key => stats[key]?.value ?? null;
  return {
    id: p.id,
    name: p.commonName || [p.firstName, p.lastName].filter(Boolean).join(' '),
    rating,
    tier: rating >= 75 ? 'Gold' : rating >= 65 ? 'Silver' : 'Bronze',
    position: p.position?.shortLabel ?? '',
    altPositions: (p.alternatePositions ?? []).map(x => x.shortLabel),
    nation: p.nationality?.label ?? '',
    club: p.team?.label ?? '',
    league: p.leagueName ?? '',
    gender: p.gender?.id === 1 ? 'W' : 'M',
    image: p.shieldUrl ?? p.avatarUrl ?? '',
    stats: { pac:value('pac'), sho:value('sho'), pas:value('pas'), dri:value('dri'), def:value('def'), phy:value('phy') }
  };
}

const first = await getPage(0);
const total = first.totalItems ?? first.items.length;
const all = [...first.items];
const offsets = [];
for (let offset = PAGE_SIZE; offset < total; offset += PAGE_SIZE) offsets.push(offset);
for (let i = 0; i < offsets.length; i += CONCURRENCY) {
  const pages = await Promise.all(offsets.slice(i, i + CONCURRENCY).map(getPage));
  for (const page of pages) all.push(...page.items);
}
const unique = new Map();
for (const item of all) if (item?.id != null && !unique.has(item.id)) unique.set(item.id, mapPlayer(item));
const players = [...unique.values()].sort((a,b) => b.rating-a.rating || a.name.localeCompare(b.name));
if (players.length < total * 0.98) throw new Error(`Incomplete import: ${players.length}/${total}`);
await mkdir('data', { recursive: true });
await writeFile('data/players.json', JSON.stringify({ game:'FC 27', source:'EA SPORTS FC Ratings', fetchedAt:new Date().toISOString(), count:players.length, players }));
console.log(`Saved ${players.length} FC 27 base player items.`);
