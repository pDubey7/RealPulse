// Reproducible measurements behind docs/METRICS.md.
//
//   node metrics.mjs latency [events]     incident -> browser latency: 30 s polling vs WebSocket push
//   node metrics.mjs cache [rounds]       Redis cache hit vs miss on the main read endpoints
//   node metrics.mjs zero-polling [sec]   opens the real UI in headless Chrome, counts API calls
//
// Needs the stack running (docker compose up). Talks to the gateway on :8080
// and, for the cache benchmark, straight to incident-service :8082 and
// analytics-service :8083 so gateway / rate-limit time is not mixed in.
import { Client } from '@stomp/stompjs';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const GW = process.env.GW ?? 'http://localhost:8080';
const UI = process.env.UI ?? 'http://localhost:3000';
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const METRICS_CITY = 'MetricsCity';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- helpers
function pct(values, p) {
  // nearest-rank percentile: the smallest value with at least p% of samples <= it
  const s = [...values].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)];
}
function summary(values) {
  const r = (x) => Math.round(x * 10) / 10;
  return { n: values.length, p50: r(pct(values, 50)), p95: r(pct(values, 95)), p99: r(pct(values, 99)), max: r(Math.max(...values)) };
}
async function http(method, url, body, token) {
  const t0 = performance.now();
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, ms: performance.now() - t0, text };
}
async function login() {
  const r = await http('POST', `${GW}/api/auth/login`, { email: 'citizen@demo.com', password: 'Demo@123' });
  if (r.status !== 200) throw new Error(`login failed ${r.status} ${r.text}`);
  return JSON.parse(r.text).accessToken;
}
function stomp() {
  const client = new Client({ brokerURL: GW.replace('http', 'ws') + '/ws', reconnectDelay: 0 });
  return new Promise((resolve) => {
    client.onConnect = () => resolve(client);
    client.activate();
  });
}
const redis = (cmd) => execSync(`docker exec realpulse-redis redis-cli ${cmd}`).toString().trim();
const delKeys = (pattern) =>
  redis(`EVAL "for _,k in ipairs(redis.call('KEYS',ARGV[1])) do redis.call('DEL',k) end return 1" 0 '${pattern}'`);

// ---------------------------------------------------------------- latency
// One run measures both designs on the same events:
//  * PUSH  : a STOMP client subscribed to /topic/heatmap/metricscity (the
//            heatmap the map page now listens to). Latency = time from just
//            before the POST is sent to the moment the heatmap message carrying
//            that incidentId arrives.
//  * POLL  : a client that does what the old Dashboard did: GET stats for the
//            city every 30 s (React Query refetchInterval: 30000). An event is
//            "seen" by the first poll whose total includes it. Latency = time
//            from the POST to the end of that poll. The poller starts at a
//            random phase, and events are spaced 1-5 s apart at random, so
//            event times are independent of poll times, like a real user.
//  * Also recorded: raw incident push (/topic/incidents), the stats push
//    after alert.dispatched (pipeline 2) for HIGH/CRITICAL incidents.
async function latency(events = 200) {
  const token = await login();
  // Warm-up: the first events after a service starts pay JIT / connection-pool
  // cost (~2 s once). 10 events are sent and ignored; their cold-start time is
  // printed so it can be reported separately.
  const coldClient = await stomp();
  const cold = [];
  const warmHeatmapIds = new Set();
  coldClient.subscribe('/topic/heatmap/metricscity', (m) => warmHeatmapIds.add(JSON.parse(m.body).incidentId));
  for (let w = 0; w < 10; w++) {
    const t0 = performance.now();
    const got = new Promise((res) => {
      const sub = coldClient.subscribe('/topic/incidents', (m) => {
        if (JSON.parse(m.body).title === `metrics warmup ${w}`) { sub.unsubscribe(); res(performance.now() - t0); }
      });
    });
    await http('POST', `${GW}/api/incidents`, {
      title: `metrics warmup ${w}`, type: 'OTHER', severity: 'LOW', latitude: 19.05, longitude: 72.85,
      description: 'scripts/metrics warm-up', city: METRICS_CITY,
    }, token);
    cold.push(await Promise.race([got, sleep(10000).then(() => NaN)]));
  }
  // Wait until analytics has finished recomputing for the warm-up burst (its
  // heatmap push for the last warm-up incident arrives), so the measured events
  // don't queue behind the warm-up backlog.
  const lastWarm = await http('GET', `${GW}/api/incidents?city=${METRICS_CITY}&size=1`);
  const lastWarmId = JSON.parse(lastWarm.text).content?.[0]?.id;
  for (const t0 = performance.now(); !warmHeatmapIds.has(lastWarmId) && performance.now() - t0 < 120000;) await sleep(200);
  coldClient.deactivate();
  console.error('warm-up incident push ms:', cold.map((x) => Math.round(x)).join(' '));
  await sleep(3000);

  const client = await stomp();
  const sent = new Map();           // incidentId -> t0
  const order = [];                 // incidentIds in creation order
  const pushHeatmap = new Map(), pushIncident = new Map(), pushAlertStats = new Map();
  const tStart = new Map();         // POST start time by sequence number (used before id is known)

  client.subscribe('/topic/heatmap/metricscity', (m) => {
    const t = performance.now();
    const id = JSON.parse(m.body).incidentId;
    const env = JSON.parse(m.body);
    if (env.trigger?.startsWith('INCIDENT_CREATED') && !pushHeatmap.has(id)) pushHeatmap.set(id, t);
  });
  client.subscribe('/topic/incidents', (m) => {
    const t = performance.now();
    const inc = JSON.parse(m.body);
    if (inc.city === METRICS_CITY && !pushIncident.has(inc.id)) pushIncident.set(inc.id, t);
  });
  client.subscribe('/topic/stats/metricscity', (m) => {
    const t = performance.now();
    const env = JSON.parse(m.body);
    if (env.trigger === 'ALERT_DISPATCHED' && !pushAlertStats.has(env.incidentId)) pushAlertStats.set(env.incidentId, t);
  });

  // old design: poll stats every 30 s
  const pollSeen = new Map();       // sequence index -> time of first poll that showed it
  const base = JSON.parse((await http('GET', `${GW}/api/analytics/stats?city=${METRICS_CITY}&period=24h`)).text).total;
  let polling = true, polls = 0;
  const poller = (async () => {
    await sleep(Math.random() * 30000);          // random phase
    while (polling) {
      const r = await http('GET', `${GW}/api/analytics/stats?city=${METRICS_CITY}&period=24h`);
      const tEnd = performance.now();
      polls++;
      if (r.status === 200) {
        const visible = JSON.parse(r.text).total - base;   // how many of our events are visible
        for (let k = 0; k < Math.min(visible, order.length); k++) if (!pollSeen.has(k)) pollSeen.set(k, tEnd);
      }
      await sleep(30000 - (performance.now() - tEnd) % 30000);
    }
  })();

  const severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  for (let k = 0; k < events; k++) {
    const t0 = performance.now();
    tStart.set(k, t0);
    const r = await http('POST', `${GW}/api/incidents`, {
      title: `metrics latency ${k}`, type: 'OTHER', severity: severities[k % 4],
      latitude: 19.0 + Math.random() * 0.1, longitude: 72.8 + Math.random() * 0.1,
      description: 'scripts/metrics latency probe', city: METRICS_CITY,
    }, token);
    if (r.status !== 201 && r.status !== 200) { console.error('POST failed', r.status, r.text); continue; }
    const id = JSON.parse(r.text).id;
    sent.set(id, t0);
    order.push(id);
    if (k % 20 === 0) console.error(`sent ${k + 1}/${events}`);
    await sleep(1000 + Math.random() * 4000);
  }
  // wait for the last poll to see everything (max 35 s) and pushes to drain
  const deadline = performance.now() + 40000;
  while (performance.now() < deadline && pollSeen.size < order.length) await sleep(500);
  polling = false;
  await poller.catch(() => {});
  client.deactivate();

  const d = (m) => [...sent].filter(([id]) => m.has(id)).map(([id, t0]) => m.get(id) - t0);
  const pollLat = order.map((id, k) => (pollSeen.has(k) ? pollSeen.get(k) - sent.get(id) : null)).filter((x) => x !== null);
  const alertsExpected = order.filter((_, k) => severities[k % 4] === 'HIGH' || severities[k % 4] === 'CRITICAL').length;
  const result = {
    events: order.length,
    polls,
    poll30s_ms: summary(pollLat),
    push_heatmap_ms: summary(d(pushHeatmap)),
    push_incident_ms: summary(d(pushIncident)),
    push_stats_after_alert_dispatched_ms: summary(d(pushAlertStats)),
    lost: {
      heatmap: order.filter((id) => !pushHeatmap.has(id)).length,
      incident: order.filter((id) => !pushIncident.has(id)).length,
      alertStats: alertsExpected - order.filter((id) => pushAlertStats.has(id)).length,
      poll: order.length - pollLat.length,
    },
  };
  console.log(JSON.stringify(result, null, 2));
  writeFileSync(`latency-${Date.now()}.json`, JSON.stringify({ result, raw: { poll: pollLat, push: d(pushHeatmap) } }));
}

// ---------------------------------------------------------------- cache
// For each endpoint, `rounds` times: delete that endpoint's Redis keys, then
//   GET once  -> MISS (service queries Postgres, computes, writes Redis)
//   GET again -> HIT  (served from Redis)
// Interleaving miss/hit cancels out drift (JIT, GC, background load).
// The first 5 rounds are warm-up and discarded. Requests go straight to the
// service (not the gateway) so only service + cache time is measured; the
// client runs on the same host, so it includes HTTP + JSON serialisation.
async function cache(rounds = 60) {
  const A = 'http://localhost:8083', I = 'http://localhost:8082';
  const endpoints = [
    ['GET /analytics/heatmap?city=Mumbai', `${A}/analytics/heatmap?city=Mumbai`, 'realpulse:analytics:heatmap::*'],
    ['GET /analytics/heatmap (all cities)', `${A}/analytics/heatmap`, 'realpulse:analytics:heatmap::*'],
    ['GET /analytics/stats?city=Mumbai&period=24h', `${A}/analytics/stats?city=Mumbai&period=24h`, 'realpulse:analytics:stats::*'],
    ['GET /analytics/stats?period=7d (all)', `${A}/analytics/stats?period=7d`, 'realpulse:analytics:stats::*'],
    ['GET /analytics/stats?period=30d (all)', `${A}/analytics/stats?period=30d`, 'realpulse:analytics:stats::*'],
    ['GET /analytics/trending', `${A}/analytics/trending`, 'realpulse:analytics:trending::*'],
    ['GET /incidents?page=0&size=20', `${I}/incidents?page=0&size=20`, 'realpulse:incidents:incidentList::*'],
    ['GET /incidents?city=Delhi&page=0&size=20', `${I}/incidents?city=Delhi&page=0&size=20`, 'realpulse:incidents:incidentList::*'],
  ];
  const rows = [];
  for (const [name, url, pattern] of endpoints) {
    const miss = [], hit = [];
    for (let r = 0; r < rounds + 5; r++) {
      delKeys(pattern);
      const m = await http('GET', url);
      const h = await http('GET', url);
      if (m.status !== 200 || h.status !== 200) throw new Error(`${name}: ${m.status}/${h.status}`);
      if (r >= 5) { miss.push(m.ms); hit.push(h.ms); }
    }
    const M = summary(miss), H = summary(hit);
    const row = { endpoint: name, bytes: (await http('GET', url)).text.length, miss: M, hit: H,
      saved_p50_pct: Math.round((1 - H.p50 / M.p50) * 100), saved_p95_pct: Math.round((1 - H.p95 / M.p95) * 100) };
    rows.push(row);
    console.error(`${name}: miss p50 ${M.p50} p95 ${M.p95} | hit p50 ${H.p50} p95 ${H.p95} | saved p50 ${row.saved_p50_pct}%`);
  }
  console.log(JSON.stringify(rows, null, 2));
  writeFileSync(`cache-${Date.now()}.json`, JSON.stringify(rows, null, 2));
}

// ---------------------------------------------------------------- zero polling
// Opens the Dashboard and the Map in headless Chrome, waits for the initial
// load, then counts every /api/ request for `seconds`. While watching, it
// creates one incident through the API and checks the pages update from the
// WebSocket alone (the Dashboard's total and the map's heatmap layer).
async function zeroPolling(seconds = 150) {
  const puppeteer = (await import('puppeteer-core')).default;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const report = {};
  try {
    for (const path of ['/dashboard', '/map']) {
      const page = await browser.newPage();
      const apiCalls = [], wsFrames = [];
      let watching = false;
      page.on('request', (rq) => { if (watching && rq.url().includes('/api/')) apiCalls.push(`${rq.method()} ${rq.url()}`); });
      const cdp = await page.createCDPSession();
      await cdp.send('Network.enable');
      cdp.on('Network.webSocketFrameReceived', (f) => {
        const d = f.response.payloadData;
        const dest = /destination:([^\\\n]+)/.exec(d)?.[1];
        if (watching && dest) wsFrames.push(dest);
      });
      await page.goto(UI + path, { waitUntil: 'networkidle0', timeout: 60000 });
      await sleep(3000);
      watching = true;
      const token = await login();
      await sleep(seconds * 500);
      await http('POST', `${GW}/api/incidents`, {
        title: 'metrics zero-polling probe', type: 'FIRE', severity: 'HIGH',
        latitude: 19.07, longitude: 72.88, description: 'scripts/metrics', city: 'Mumbai',
      }, token);
      await sleep(seconds * 500);
      watching = false;
      const counts = wsFrames.reduce((a, d) => ((a[d] = (a[d] ?? 0) + 1), a), {});
      report[path] = { watched_s: seconds, api_requests_after_load: apiCalls.length, api_requests: apiCalls, ws_messages_by_destination: counts };
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(report, null, 2));
  writeFileSync(`zero-polling-${Date.now()}.json`, JSON.stringify(report, null, 2));
}

const [mode, arg] = process.argv.slice(2);
if (mode === 'latency') await latency(Number(arg ?? 200));
else if (mode === 'cache') await cache(Number(arg ?? 60));
else if (mode === 'zero-polling') await zeroPolling(Number(arg ?? 150));
else console.error('usage: node metrics.mjs latency [events] | cache [rounds] | zero-polling [seconds]');
