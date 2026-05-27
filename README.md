# RealPulse — Real-Time Urban Incident Intelligence Platform

> Aggregate, process, and visualize live city events — traffic accidents, power outages, floods, fires, and crime hotspots — into one real-time situational picture for citizens and city officials.

RealPulse is a production-grade, fully Dockerized **microservices** platform. Citizens and IoT sources report incidents; events stream through **Kafka** to analytics and notification services; a **dark-ops React dashboard** renders a live map, animated analytics, and a streaming feed over WebSockets. The whole stack comes up with a single command.

---

## The Problem

Urban emergency response is **fragmented** (data trapped in siloed systems), **slow** (manual triage while incidents escalate), and **deaf to citizens** (no fast channel for people on the scene). RealPulse unifies crowdsourced reports and sensor data into a single real-time operating picture with severity scoring, geospatial heatmaps, and instant alerts.

---

## Architecture

```
                                  ┌───────────────────────────────┐
                                  │      Frontend (React + Vite)   │
                                  │   Nginx  ·  http://localhost:3000
                                  └───────────────┬───────────────┘
                                       /api/**     │   /ws/**  (SockJS+STOMP)
                                                   ▼
                                  ┌───────────────────────────────┐
                                  │   gateway-service  :8080       │
                                  │  Spring Cloud Gateway          │
                                  │  · JWT validation filter       │
                                  │  · Redis rate limiting (IP)    │
                                  │  · CORS · route load-balancing │
                                  └───┬──────┬──────┬──────┬───────┘
            ┌─────────────────────────┘      │      │      └─────────────────────┐
            ▼                                 ▼      ▼                            ▼
   ┌─────────────────┐         ┌─────────────────┐  ┌──────────────────┐  ┌──────────────────┐
   │  auth-service   │         │ incident-service│  │ analytics-service│  │notification-svc  │
   │     :8081       │         │     :8082       │  │     :8083        │  │     :8084        │
   │ JWT issue/      │         │ CRUD + publish  │  │ Kafka consumer   │  │ Kafka consumer   │
   │ refresh/validate│         │ Redis cache     │  │ heatmap / stats  │  │ WebSocket push   │
   │ BCrypt          │         │                 │  │ Redis cache      │  │ recent alerts    │
   └────────┬────────┘         └───┬─────────┬───┘  └───┬──────────┬───┘  └───┬──────────┬───┘
            │                      │         │          │          │          │          │
            ▼                      ▼         │          ▼          │          │          │
   ┌────────────────┐    ┌────────────────┐ │  ┌────────────────┐ │          │          │
   │  postgres-auth │    │postgres-incident│ │  │postgres-analytx│ │          │          │
   │    auth_db     │    │  incident_db   │  │  │  analytics_db  │ │          │          │
   └────────────────┘    └────────────────┘ │  └────────────────┘ │          │          │
                                             ▼                     ▼          ▼          ▼
                              ┌─────────────────────────────┐  ┌─────────────────────────────┐
                              │   Apache Kafka  (+ Zookeeper)│  │       Redis (cache /         │
                              │  topics:                    │  │  rate-limit / recent alerts) │
                              │   incident.created          │  └─────────────────────────────┘
                              │   incident.updated          │
                              │   analytics.computed        │   ┌──────────────────────────┐
                              │   alert.dispatched          │   │ discovery-service :8761   │
                              └─────────────────────────────┘   │ Eureka registry (all svc) │
                                                                 └──────────────────────────┘

   Observability (bonus):  Prometheus :9090  →  scrapes /actuator/prometheus  →  Grafana :3001
```

**Event flow:** `POST /api/incidents` → incident-service persists + publishes `incident.created` → analytics-service updates heatmap/stats projection (Redis) **and** notification-service broadcasts to `/topic/incidents` (and `/topic/alerts/{city}` for HIGH/CRITICAL) → the React feed/map update within ~1–2s, no polling.

---

## Quick Start

**Prerequisites:** Docker + Docker Compose v2.

```bash
git clone <repo-url> realpulse
cd realpulse
docker compose up --build
```

Then open:

| URL | What |
| --- | --- |
| http://localhost:3000 | **RealPulse UI** (the app) |
| http://localhost:8761 | Eureka dashboard (all services registered) |
| http://localhost:8080/actuator/health | Gateway health |
| http://localhost:9090 | Prometheus |
| http://localhost:3001 | Grafana (`admin` / `admin`) |

First boot takes a few minutes (Kafka + Maven dependency download for each service). Services wait on healthchecks via `depends_on: condition: service_healthy`, so they start in the right order automatically.

### Demo accounts (seeded)

| Email | Password | Role |
| --- | --- | --- |
| `citizen@demo.com` | `Demo@123` | CITIZEN |
| `official@demo.com` | `Demo@123` | OFFICIAL |

The incident DB is seeded with **50 realistic incidents** across **Mumbai, Delhi, and Bangalore** (spread over the last 7 days), and those are republished to Kafka on startup so analytics and the map are populated immediately.

---

## API Reference

All routes are exposed through the gateway at `http://localhost:8080`. The UI calls them via the relative `/api` prefix (proxied by Nginx).

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Register `{name,email,password,role}` → JWT pair |
| POST | `/api/auth/login` | public | Login → access (15m) + refresh (7d) tokens |
| POST | `/api/auth/refresh` | public | Rotate refresh token → new token pair |
| GET | `/api/auth/validate` | bearer | Validate access token (used by gateway) |
| POST | `/api/incidents` | bearer | Report a new incident (publishes to Kafka) |
| GET | `/api/incidents` | public | Paginated list; filters: `type,severity,city,from,to,page,size,limit` |
| GET | `/api/incidents/{id}` | public | Single incident |
| PATCH | `/api/incidents/{id}/status` | bearer | Update status `REPORTED→VERIFIED→RESOLVED` |
| DELETE | `/api/incidents/{id}` | OFFICIAL | Soft-delete an incident |
| GET | `/api/analytics/heatmap?city=` | public | GeoJSON FeatureCollection of 500m clusters |
| GET | `/api/analytics/stats?city=&period=24h\|7d\|30d` | public | Totals, type/severity/status breakdown, trend |
| GET | `/api/analytics/trending` | public | Top 5 active zones with count delta |
| GET | `/api/notifications/recent?limit=20` | public | Recent dispatched alerts (Redis list) |
| WS | `/ws` (SockJS+STOMP) | public | Topics: `/topic/incidents`, `/topic/alerts/{city}` |

> **Public vs protected:** browsing data (GET incidents, all analytics, notifications, WebSocket) is public so the dashboard works without login. Reporting/mutating incidents requires a valid JWT; soft-delete additionally requires the `OFFICIAL` role.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Java 21, Spring Boot 3.2, Spring Cloud 2023.0 (Gateway, Eureka), Spring Security 6, Spring Data JPA |
| Auth | JWT (jjwt, HS256, 256-bit secret), BCrypt, refresh-token rotation |
| Messaging | Apache Kafka + Zookeeper (Confluent 7.5) |
| Cache / Store | Redis 7, PostgreSQL 16 (one DB per service) |
| Realtime | WebSocket (STOMP over SockJS) |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Animation | Framer Motion, GSAP + ScrollTrigger |
| Maps / Charts | Leaflet + CARTO dark tiles, leaflet.heat, Recharts |
| Data fetching | TanStack Query v5, Axios (JWT + refresh interceptors) |
| Infra | Docker, Docker Compose, Nginx, Prometheus, Grafana |

---

## Service Catalog

| Service | Port | Responsibility |
| --- | --- | --- |
| `discovery-service` | 8761 | Eureka service registry |
| `auth-service` | 8081 | User registration, login, JWT issuance/validation, refresh rotation |
| `incident-service` | 8082 | Incident CRUD, Kafka publishing, Redis-cached listing, seed data |
| `analytics-service` | 8083 | Kafka consumer; heatmap clustering, city stats, trending zones (Redis cached) |
| `notification-service` | 8084 | Kafka consumer; WebSocket broadcast + city alerts; recent-alert history |
| `gateway-service` | 8080 | Edge routing, JWT enforcement, Redis rate limiting (100 req/min/IP), CORS |
| `frontend` | 3000 | Nginx serving the React build; proxies `/api` and `/ws` to the gateway |

---

## Design Notes & Quality

- **Resilient startup** — Postgres and Kafka expose healthchecks; dependents use `condition: service_healthy`.
- **Decoupled events** — Kafka payloads are published as JSON strings and consumed with lenient deserialization (`@JsonIgnoreProperties`), so services share no classes.
- **Consumer groups** — each consumer has a stable `group-id`; analytics reads from `earliest` (hydrates from seed), notification from `latest` (live alerts only).
- **Namespaced Redis keys** — `realpulse:incidents:*`, `realpulse:analytics:*`, `realpulse:notifications:*`.
- **Per-cache TTLs** — incidents list 30s; analytics heatmap 60s, stats 30s, trending 60s; caches evicted on write / new event.
- **No hardcoded hosts** — services talk via Docker service names and Eureka; everything configurable via the root `.env`.
- **Frontend** — zero TypeScript errors, code-split vendor chunks, skeleton loaders, custom toast system, `prefers-reduced-motion` respected, responsive mobile→desktop.

### Seeding approach
Demo users and the 50 incidents are created by idempotent application runners (only when their tables are empty) rather than raw SQL `INSERT`s. This is intentional: BCrypt hashes and Hibernate-managed schemas can't be reliably produced by a static SQL script, and the runner also republishes seeded incidents to Kafka so downstream services hydrate. The Postgres init-script mount points (`infra/postgres-*`) remain available for additional DB-level bootstrapping.

---

## Configuration

All configuration lives in the root [`.env`](./.env): JWT secret + TTLs, DB credentials, Kafka brokers, Redis host, Eureka URL, CORS origins, and host ports. Override any value before `docker compose up`.

The map uses **Leaflet + CARTO dark tiles** (no API token required). To use Mapbox instead, set `VITE_MAPBOX_TOKEN` in `.env` and adapt the map component.

---

## Local Development (without Docker)

```bash
# Each service:
cd services/<service> && ./mvnw spring-boot:run   # needs JDK 21 + infra running

# Frontend (Vite dev server proxies /api and /ws to localhost:8080):
cd frontend/realpulse-ui && npm install && npm run dev   # http://localhost:5173
```

---

## Screenshots

_Placeholder — add captures of the Landing hero, Live Map, Analytics Dashboard, and Real-Time Feed here._

---

## Author

Built as a portfolio piece demonstrating end-to-end microservices architecture, event-driven design, and a polished real-time frontend.
