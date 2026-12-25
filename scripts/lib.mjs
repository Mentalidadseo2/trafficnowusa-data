// Shared helpers: fetch with timeout and push to trafficnowusa.com
export const UA = 'Mozilla/5.0 (compatible; TrafficNowUSA/1.0; +https://trafficnowusa.com)';

export async function get(url, { timeout = 60000, json = false } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': json ? 'application/json' : '*/*' }, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
    return json ? r.json() : r.text();
  } finally { clearTimeout(t); }
}

export async function push(state, kind, items) {
  const key = process.env.TNU_KEY;
  if (!key) throw new Error('Missing TNU_KEY secret');
  const r = await fetch('https://trafficnowusa.com/wp-json/tnu/v1/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-TNU-Key': key, 'User-Agent': UA },
    body: JSON.stringify({ state, kind, items }),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Push ${state}/${kind} failed: HTTP ${r.status} ${txt.slice(0, 200)}`);
  console.log(`Pushed ${state}/${kind}: ${items.length} items -> ${txt}`);
}
