// California Highway Patrol live incidents (CAD feed) -> trafficnowusa.com
import { get, push } from './lib.mjs';

const xml = await get('https://media.chp.ca.gov/sa_xml/sa.xml', { timeout: 90000 });
const v = (b, t) => { const m = b.match(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>')); return m ? m[1].replace(/^"|"$/g, '').trim() : ''; };
const off = (new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'shortOffset' }).match(/GMT([+-]\d+)/) || [, '-8'])[1];
const tz = (off.startsWith('-') ? '-' : '+') + String(Math.abs(+off)).padStart(2, '0') + ':00';
const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

// CHP shorthand -> plain English
const CODES = { JEO: 'just east of', JWO: 'just west of', JNO: 'just north of', JSO: 'just south of', ONR: 'on-ramp', OFR: 'off-ramp',
  NB: 'northbound', SB: 'southbound', EB: 'eastbound', WB: 'westbound', CON: 'connector', MM: 'mile marker' };
const plain = s => s.replace(/\b(JEO|JWO|JNO|JSO|ONR|OFR|NB|SB|EB|WB|CON|MM)\b/g, k => CODES[k]);
const kind = t => t.replace(/^\d+[A-Z]?-/, '').replace(/^Trfc /i, 'Traffic ')
  .replace(/Collision-No Inj/i, 'Collision, no injuries').replace(/Collision-Unkn Inj/i, 'Collision, injuries unknown')
  .replace(/Collision-Minor Inj/i, 'Collision, minor injuries').replace(/Collision-1141 Enrt/i, 'Collision, ambulance responding')
  .replace(/Collision-1141/i, 'Collision, ambulance requested');
const out = [], seen = new Set();
let logs = 0;
for (const m of xml.matchAll(/<Log\s+ID\s*=\s*"([^"]+)"\s*>([\s\S]*?)<\/Log>/g)) {
  logs++;
  const id = m[1], b = m[2];
  if (seen.has(id)) continue; seen.add(id);
  const typ = v(b, 'LogType'), lt = typ.toLowerCase();
  let type = null;
  if (/collision/.test(lt)) type = 'crash';
  else if (/sig ?alert|closure|road closed/.test(lt)) type = 'closure';
  else if (/hazard|debris|fire|flood|animal|wrong way/.test(lt)) type = 'hazard';
  if (!type) continue;
  const loc = v(b, 'Location');
  const r = loc.match(/\b(I|US|SR)\s*-?\s*(\d+)\s*([NSEW])?\b/i);
  if (!r) continue;
  const road = (r[1].toUpperCase() === 'I' ? 'I' : r[1].toUpperCase()) + '-' + r[2];
  const ll = v(b, 'LATLON').split(':');
  const lat = ll.length === 2 ? Number(ll[0]) / 1e6 : 0, lon = ll.length === 2 ? -Number(ll[1]) / 1e6 : 0;
  let start = '';
  const t = v(b, 'LogTime').match(/(\w{3})\s+(\d+)\s+(\d{4})\s+(\d+):(\d+)\s*(AM|PM)/i);
  if (t) {
    const h = (+t[4] % 12) + (t[6].toUpperCase() === 'PM' ? 12 : 0);
    start = `${t[3]}-${String(MON[t[1]] || 1).padStart(2, '0')}-${t[2].padStart(2, '0')}T${String(h).padStart(2, '0')}:${t[5]}:00${tz}`;
  }
  const ab = t => t.replace(/\bSr\s?(\d+)/gi, 'SR-$1').replace(/\bI\s?(\d+)\b/g, 'I-$1').replace(/\bOnr\b/gi, 'on-ramp').replace(/\bOfr\b/gi, 'off-ramp')
    .replace(/\bCon\b/g, 'connector').replace(/^(.+?)\s+([NSEW])o$/, (m, x, d) => ({N: 'north', S: 'south', E: 'east', W: 'west'})[d] + ' of ' + x)
    .replace(/\b(EO|WO|NO|SO)\b/g, m => ({EO: 'east of', WO: 'west of', NO: 'north of', SO: 'south of'})[m]);
  const cross = ab((loc.split('/')[1] || '').trim()), area = v(b, 'Area'), ld = v(b, 'LocationDesc');
  out.push({ id, road, dir: r[3] ? r[3].toUpperCase() : '', type,
             desc: kind(typ),
             loc: [cross ? (/^(north|south|east|west) of /.test(cross) ? '' : 'at ') + cross + (ld ? ' (' + plain(ld) + ')' : '') : plain(ld), area].filter(Boolean).join(', '), county: '', lat, lon, start });
}
console.log(`CHP feed: ${xml.length} bytes, ${logs} logs, ${out.length} highway incidents kept`);
if (!logs) { console.log(xml.slice(0, 1500)); throw new Error('No <Log> entries found: feed format changed?'); }
await push('CA', 'incidents', out);
