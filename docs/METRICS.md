# RealPulse: measured numbers

Every number on the resume comes from this file, and every number here comes from a script in
[`scripts/metrics/`](../scripts/metrics) that you can re-run. Measured on 8 December 2026.

## Test environment

| | |
|---|---|
| Machine | one laptop: AMD Ryzen 5 5600H (6 cores / 12 threads), 7.1 GB RAM, Linux 6.14 |
| Stack | `docker compose up` (all services on one host, one Docker network) |
| Memory caps | JVMs capped with `JAVA_TOOL_OPTIONS=-Xmx150m …`, Kafka heap 256 MB (laptop has ~3 GB free) |
| Noise | other, unrelated Docker containers were running on the same laptop (e.g. a Neo4j at ~130% CPU) |
| Client | Node 24, on the same host, talking to the gateway on `localhost:8080` (or straight to the services for the cache test) |

Absolute numbers are from a single laptop with no network between client and server. Treat them as
"this design on modest hardware", not as production capacity numbers.

---

## 1. Incident → browser latency: push vs the old 30-second polling

**Command:** `cd scripts/metrics && npm install && node metrics.mjs latency 220`

### Results (220 events, demo dataset of ~300 incidents)

| What is timed | p50 | p95 | p99 | max | lost |
|---|---|---|---|---|---|
| **Push: heatmap update** on `/topic/heatmap/{city}` (POST → message) | 41 ms | 68 ms | 221 ms | 344 ms | 0 / 220 |
| Push: raw incident marker on `/topic/incidents` | 15 ms | 24 ms | 37 ms | 264 ms | 0 / 220 |
| Push: stats after `alert.dispatched` (pipeline 2, HIGH/CRITICAL only) | 42 ms | 72 ms | 92 ms | 221 ms | 0 / 110 |
| **Old design: 30 s stats poll** (POST → first poll showing it) | 15.5 s | 28.2 s | 29.4 s | 29.6 s | 0 / 220 |

Warm-up (first 10 events after a restart, not counted above): incident push 22–47 ms for 9 of 10, one outlier at 918 ms (JIT/connection warm-up).

### How it was measured (say it like this)

- "I wrote a Node script that logs in as a demo user and opens a STOMP WebSocket through the gateway,
  exactly like the browser does."
- "It creates 220 incidents through the real API, one every 1 to 5 seconds at random, all in a test
  city. Just before each POST it records a timestamp."
- "For **push**, it waits for the heatmap message on `/topic/heatmap/{city}`. Each message carries the
  incident id that triggered it, so I match the message to its POST and take the difference. Same
  process, same clock, so there's no clock-skew problem."
- "For **the old design**, the same script runs a second client that does what the dashboard used to do:
  call the stats endpoint every 30 seconds. An incident counts as seen on the first poll whose total
  includes it. The poller starts at a random offset, and incidents are created at random times, so
  each incident waits a random fraction of the 30 s interval, like a real user."
- "Both designs see the same incidents in the same run, so the comparison is fair."
- "The first 10 events after a restart are a warm-up and aren't counted, because the JVM is still
  compiling code. I report that cold-start number separately."

What the numbers include: gateway rate-limit + JWT validation call, the insert, Kafka in and out twice
(`incident.created`, then `analytics.computed`), the read-model upsert, the full recompute of
heatmap + stats + trending, and the STOMP push. What they don't include: browser rendering, and a
real network between user and server.

**The interview line:** "Incident-to-screen latency went from about 15.5 s median (29.4 s p99) with
30-second polling to 41 ms median (221 ms p99) with push, measured over 220 events."

### Same test with 500,000 incidents in the database (40 events)

| What is timed | p50 | p95 | p99 | max | lost |
|---|---|---|---|---|---|
| Push: heatmap update | 1.18 s | 1.41 s | 1.66 s | 1.66 s | 0 / 40 |
| Push: raw incident marker | 13 ms | 18 ms | 22 ms | 22 ms | 0 / 40 |
| Push: stats after `alert.dispatched` | 1.27 s | 1.42 s | 1.68 s | 1.68 s | 0 / 20 |
| Old design: 30 s poll | 14.8 s | 27.7 s | 29.8 s | 29.8 s | 0 / 40 |

**What this shows.** The marker is still instant, but the heatmap and stats now take about 1.2 s,
because after every event analytics recomputes the views the dashboard shows (6 stats windows,
2 heatmaps, trending) over ~41k rows of the last 30 days, on the single consumer thread. Still under
2 s at p99, but with little headroom. **Bursts queue up:** in a first attempt, 10 quick warm-up events
arrived together and the first measured events waited behind them (7.1 s, 5.3 s, 3.0 s). The script
now waits for the warm-up backlog to drain before measuring. The fix at scale is to debounce the
recompute per city (at most one per city per second) or to keep counters incrementally, and to add
partitions so cities are processed in parallel.

**Interview line:** "With 500k rows the push is about 1.2 s median, 1.7 s p99, because I recompute the
dashboard views on every event. Under bursts it queues, so the next step is debouncing per city."

---

## 2. Redis cache: hit vs miss on a realistic dataset

**Commands:**
```
scripts/metrics/load-dataset.sh 500000     # 500k incidents over the last 365 days, 3 cities
cd scripts/metrics && node metrics.mjs cache 60
scripts/metrics/unload-dataset.sh          # removes them again
```

### Results (500,000 incidents; 60 miss/hit pairs per endpoint)

| Endpoint | Miss p50 | Miss p95 | Hit p50 | Hit p95 | Saved p50 | Saved p95 |
|---|---|---|---|---|---|---|
| `/analytics/heatmap?city=Mumbai` (heatmap, one city (7 days, ~3.2k rows)) | 69 ms | 81.7 ms | 3.5 ms | 5.9 ms | **95%** | 93% |
| `/analytics/heatmap (all cities)` (heatmap, all cities (~9.6k rows)) | 456 ms | 585.2 ms | 7.9 ms | 16.3 ms | **98%** | 97% |
| `/analytics/stats?city=Mumbai&period=24h` (stats, one city, 24h) | 6.9 ms | 8.3 ms | 1 ms | 1.4 ms | **86%** | 83% |
| `/analytics/stats?period=7d (all)` (stats, all, 7d (~9.6k rows)) | 53.8 ms | 77.5 ms | 1.2 ms | 2.3 ms | **98%** | 97% |
| `/analytics/stats?period=30d (all)` (stats, all, 30d (~41k rows)) | 320.3 ms | 394 ms | 1.7 ms | 2.2 ms | **99%** | 99% |
| `/analytics/trending` (trending (7d)) | 70.5 ms | 90.1 ms | 1.1 ms | 1.5 ms | **98%** | 98% |
| `/incidents?page=0&size=20` (incident list, page 0) | 27.9 ms | 31.9 ms | 2.4 ms | 3 ms | **91%** | 91% |
| `/incidents?city=Delhi&page=0&size=20` (incident list, city=Delhi) | 52.2 ms | 62.2 ms | 2.2 ms | 3.6 ms | **96%** | 94% |


### How it was measured (say it like this)

- "I loaded 500,000 synthetic incidents spread evenly over the last year across the three cities,
  with the same kinds of fields as real reports, into both the incident database and the analytics
  read model."
- "For each endpoint, I deleted that endpoint's keys in Redis, called it once (a **miss**: it queries
  Postgres, computes, and writes Redis), then called it again (a **hit**: it's served from Redis).
  I repeated that 60 times and threw away the first 5 rounds as warm-up."
- "Misses and hits are interleaved, so anything that drifts during the run, like garbage collection
  or another process on the laptop, affects both sides equally."
- "I called the services directly, not through the gateway, so the number is the cache effect only.
  Each time includes HTTP and JSON on localhost."
- "Saved % is `1 − hit/miss` at the same percentile."

**The interview line:** "On 500,000 incidents, a Redis hit cut median response time by 86 to 99 percent: for example 30-day stats went from 320 ms to 1.7 ms, and the first page of the incident list from 28 ms to 2.4 ms. On the 50-row demo data the saving was smaller, 47 to 62 percent, because a miss has almost nothing to compute."

---

## 3. Zero polling

**Command:** `cd scripts/metrics && node metrics.mjs zero-polling 150`

| Page | Watched | REST calls to `/api/` after the first load | WebSocket messages received (one test incident created mid-way) |
|---|---|---|---|
| `/dashboard` | 120 s | **0** | `/topic/incidents` 1 · `/topic/stats/all` 2 · `/topic/trending` 2 |
| `/map` | 120 s | **0** | `/topic/incidents` 1 · `/topic/heatmap/all` 2 |

Each incident produces two analytics pushes: one after `incident.created`, and one after its
`alert.dispatched` (the test incident was HIGH).

**How it was measured (say it like this):** "I opened the real React app in headless Chrome, waited for
the page to finish loading, then recorded every network request for two minutes while creating one
incident through the API halfway through. Zero REST requests, and the stats, trending and heatmap
updates all arrived over the WebSocket. Code-wise, there are no `refetchInterval`s or `setInterval`s
left in `useData.ts`; REST is used for the first load, when the user changes a filter, and after the
user's own report."

---

## 4. Counts behind the resume

| Claim | Real number | How checked |
|---|---|---|
| Docker services | **15** | `docker compose config --services \| wc -l`: zookeeper, kafka, redis, 3 × postgres, 6 Spring services, frontend, prometheus, grafana |
| Cities | **3** | seeder `DataSeeder.java:34-37`; 50 seed incidents: Mumbai 18, Delhi 15, Bangalore 17 (also checked in the DB) |
| Spring Boot services | **6** | discovery, auth, incident, analytics, notification, gateway |
| Kafka pipelines | **2** | `incident.*` → analytics → `analytics.computed` → notification; notification → `alert.dispatched` → analytics |
