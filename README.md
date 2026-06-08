<div align="center">

<br/>

```
██████╗ ███████╗ █████╗ ██╗     ██████╗ ██╗   ██╗██╗     ███████╗███████╗
██╔══██╗██╔════╝██╔══██╗██║     ██╔══██╗██║   ██║██║     ██╔════╝██╔════╝
██████╔╝█████╗  ███████║██║     ██████╔╝██║   ██║██║     ███████╗█████╗  
██╔══██╗██╔══╝  ██╔══██║██║     ██╔═══╝ ██║   ██║██║     ╚════██║██╔══╝  
██║  ██║███████╗██║  ██║███████╗██║     ╚██████╔╝███████╗███████║███████╗
╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝╚══════╝╚═╝      ╚═════╝ ╚══════╝╚══════╝╚══════╝
```

**Real-Time Urban Incident Intelligence Platform**

*Aggregate · Process · Visualize · Alert — in under 2 seconds*

<br/>

[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/projects/jdk/21/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.2-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Kafka](https://img.shields.io/badge/Apache_Kafka-7.5-231F20?style=flat-square&logo=apachekafka&logoColor=white)](https://kafka.apache.org)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)

<br/>

> **One command. Fifteen containers. A fully operational city intelligence dashboard.**

<br/>

</div>

---

## The Problem

Urban emergency response is broken in three ways:

- **Fragmented** — incident data is trapped in siloed systems that never talk to each other
- **Slow** — manual triage happens while incidents escalate in real time
- **One-directional** — citizens on the scene have no fast channel to report what they see

RealPulse fixes all three. Citizens and simulated IoT sources report incidents through a unified API. Events stream through Kafka to analytics and notification services within milliseconds. A dark-ops React dashboard renders a live map, animated analytics, and a streaming incident feed over WebSockets — with no polling, no page refreshes, and no delay.

---

## Live Demo

```
docker compose up --build
```

| Service | URL |
|---|---|
| RealPulse UI | http://localhost:3000 |
| Eureka Service Registry | http://localhost:8761 |
| Gateway Health | http://localhost:8080/actuator/health |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 — `admin / admin` |

**Demo accounts (pre-seeded):**

| Email | Password | Role |
|---|---|---|
| citizen@demo.com | Demo@123 | CITIZEN |
| official@demo.com | Demo@123 | OFFICIAL |

The database is seeded with **50 realistic incidents across Mumbai, Delhi, and Bangalore** spread over the last 7 days. They are republished to Kafka on startup so the analytics engine and live map are fully populated from the first boot.

---

## Architecture

```
                         ┌─────────────────────────────────┐
                         │      React 18 + Vite (TS)        │
                         │   GSAP · Framer Motion · Leaflet  │
                         │      Nginx · localhost:3000       │
                         └───────────────┬─────────────────┘
                              /api/**    │    /ws/**  (SockJS + STOMP)
                                         ▼
                         ┌─────────────────────────────────┐
                         │     gateway-service  :8080        │
                         │       Spring Cloud Gateway        │
                         │  JWT filter · Redis rate-limit    │
                         │  CORS · route load-balancing      │
                         └──┬──────┬──────┬──────┬──────────┘
           ┌────────────────┘      │      │      └──────────────────┐
           ▼                       ▼      ▼                         ▼
  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  ┌──────────────────┐
  │  auth-service    │  │ incident-service │  │  analytics-  │  │ notification-svc │
  │    :8081         │  │     :8082        │  │  service     │  │     :8084        │
  │                  │  │                  │  │  :8083       │  │                  │
  │ JWT issue        │  │ CRUD endpoints   │  │              │  │ Kafka consumer   │
  │ JWT validate     │  │ Kafka publish    │  │ Kafka        │  │ WebSocket push   │
  │ Refresh rotation │  │ Redis cache      │  │ consumer     │  │ City alerts      │
  │ BCrypt           │  │ Seed runner      │  │ Heatmap      │  │ Redis alert list │
  └────────┬─────────┘  └──────┬───────┬──┘  │ Stats/Trends │  └──────────────────┘
           │                   │       │      │ Redis cache  │
           ▼                   ▼       │      └──────┬───────┘
  ┌──────────────┐  ┌──────────────┐   │             │
  │  postgres-   │  │  postgres-   │   │             │
  │  auth        │  │  incident    │   │             │
  │  auth_db     │  │  incident_db │   │             │
  └──────────────┘  └──────────────┘   │             │
                                        ▼             ▼
                    ┌───────────────────────────────────────────┐
                    │           Apache Kafka + Zookeeper         │
                    │  incident.created  ·  incident.updated     │
                    │  analytics.computed  ·  alert.dispatched   │
                    └───────────────────────┬───────────────────┘
                                            │
                                            ▼
                    ┌───────────────────────────────────────────┐
                    │                    Redis 7                  │
                    │  API cache · rate limiting · alert list     │
                    │  realpulse:incidents:*                      │
                    │  realpulse:analytics:*                      │
                    │  realpulse:notifications:*                  │
                    └───────────────────────────────────────────┘

                    ┌───────────────┐     ┌──────────────────────┐
                    │  postgres-    │     │   discovery-service   │
                    │  analytics    │     │   Eureka  :8761        │
                    │  analytics_db │     │   All 5 services       │
                    └───────────────┘     │   registered           │
                                          └──────────────────────┘

  Observability:  Prometheus :9090  ──scrapes /actuator/prometheus──▶  Grafana :3001
```

### Event Flow

```
POST /api/incidents
  └─▶ incident-service  ──persists──▶  incident_db (PostgreSQL)
         │
         └──publishes──▶  Kafka: incident.created
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
     analytics-service               notification-service
     updates heatmap + stats         broadcasts to WebSocket
     caches in Redis (60s TTL)       /topic/incidents
              │                      /topic/alerts/{city}
              ▼                               │
     GET /api/analytics/*                     ▼
     returns in < 5ms (cache hit)    React feed + map update
                                     within ~1–2 seconds
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend language | Java 21 |
| Backend framework | Spring Boot 3.2, Spring Cloud 2023.0 |
| API gateway | Spring Cloud Gateway |
| Service discovery | Netflix Eureka |
| Security | Spring Security 6, JWT (HS256, jjwt), BCrypt |
| Messaging | Apache Kafka 7.5 + Zookeeper |
| Cache | Redis 7 |
| Databases | PostgreSQL 16 — one schema per service |
| Real-time | WebSocket (STOMP over SockJS) |
| Frontend framework | React 18, TypeScript, Vite |
| Styling | Tailwind CSS |
| Animations | Framer Motion, GSAP + ScrollTrigger |
| Maps | Leaflet + CARTO dark tiles (no token required) |
| Charts | Recharts |
| Data fetching | TanStack Query v5, Axios (auto-refresh interceptor) |
| Infrastructure | Docker, Docker Compose, Nginx |
| Observability | Prometheus, Grafana |

---

## Service Catalog

| Service | Port | Responsibility |
|---|---|---|
| `discovery-service` | 8761 | Eureka registry — all services register here on startup |
| `auth-service` | 8081 | Registration, login, JWT issuance, token refresh rotation, BCrypt |
| `incident-service` | 8082 | Incident CRUD, Kafka publishing, Redis-cached listing, seed runner |
| `analytics-service` | 8083 | Kafka consumer; heatmap clustering, city stats, trending zones — Redis cached |
| `notification-service` | 8084 | Kafka consumer; WebSocket broadcast + per-city alerts; recent alert history in Redis |
| `gateway-service` | 8080 | Edge routing, JWT enforcement, Redis rate limiting (100 req/min/IP), CORS |
| `frontend` | 3000 | Nginx serving the React build; proxies `/api` and `/ws` to the gateway |

---

## API Reference

All routes are exposed through the gateway at `http://localhost:8080`. The UI calls them via the `/api` prefix proxied by Nginx.

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | public | Register `{name, email, password, role}` → JWT pair |
| `POST` | `/api/auth/login` | public | Login → access token (15 min) + refresh token (7 days) |
| `POST` | `/api/auth/refresh` | public | Rotate refresh token → new token pair |
| `GET` | `/api/auth/validate` | bearer | Validate access token (called internally by gateway) |

### Incidents

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/incidents` | bearer | Report a new incident — publishes to Kafka |
| `GET` | `/api/incidents` | public | Paginated list; filters: `type`, `severity`, `city`, `from`, `to`, `page`, `size` |
| `GET` | `/api/incidents/{id}` | public | Single incident by ID |
| `PATCH` | `/api/incidents/{id}/status` | bearer | Advance status: `REPORTED → VERIFIED → RESOLVED` |
| `DELETE` | `/api/incidents/{id}` | OFFICIAL | Soft-delete an incident |

### Analytics

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/analytics/heatmap?city=` | public | GeoJSON FeatureCollection of 500m incident clusters |
| `GET` | `/api/analytics/stats?city=&period=24h\|7d\|30d` | public | Totals, type/severity/status breakdown, hourly trend |
| `GET` | `/api/analytics/trending` | public | Top 5 active zones with incident count delta |

### Notifications

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notifications/recent?limit=20` | public | Last N dispatched alerts from Redis list |
| `WS` | `/ws` (SockJS + STOMP) | public | Topics: `/topic/incidents`, `/topic/alerts/{city}` |

> **Auth policy:** browsing (GET incidents, all analytics, notifications, WebSocket) is public so the dashboard works without login. Writing/mutating requires a valid JWT; soft-delete additionally requires the `OFFICIAL` role.

---

## Frontend Pages

| Route | Page | Key Features |
|---|---|---|
| `/` | Landing | GSAP SVG city skyline draw, staggered headline, animated stat counters, live incident ticker |
| `/map` | Live Map | Leaflet dark map, animated markers, heatmap layer, WebSocket live updates, filter sidebar |
| `/dashboard` | Analytics | Recharts donut + bar charts, 7×24 density grid, trending zones, live WebSocket feed sidebar |
| `/feed` | Real-Time Feed | WebSocket-powered infinite scroll, Framer Motion enter/exit animations, filter pills |
| `/report` | Report Incident | 3-step Framer Motion form, map-click location picker, submit celebration animation |
| `/login` | Login | Split-screen, GSAP floating shapes, staggered form fields |
| `/register` | Register | Matches login layout, role selection |

---

## Quick Start

**Prerequisites:** Docker Desktop (includes Docker Compose v2).

```bash
# 1. Clone
git clone <repo-url> realpulse
cd realpulse

# 2. (Optional) review or override environment variables
cat .env

# 3. Build and start all 15 containers
docker compose up --build
```

First boot takes 3–5 minutes as Maven downloads dependencies for each service and Kafka reaches a healthy state. Services start in the correct order automatically via `depends_on: condition: service_healthy` healthchecks on Postgres and Kafka.

```bash
# Stop everything
docker compose down

# Stop and wipe all data (clean slate)
docker compose down -v
```

### Local Development (without Docker)

```bash
# Start infrastructure only (Kafka, Redis, Postgres, Eureka)
docker compose up zookeeper kafka redis postgres-auth postgres-incident postgres-analytics discovery-service

# Run any service locally (requires JDK 21)
cd services/incident-service
./mvnw spring-boot:run

# Run the frontend dev server (hot reload, proxies /api and /ws to localhost:8080)
cd frontend/realpulse-ui
npm install
npm run dev
# → http://localhost:5173
```

---

## Configuration

All configuration is in the root `.env` file. Override any value before `docker compose up`.

| Variable | Default | Description |
|---|---|---|
| `JWT_SECRET` | `(256-bit hex)` | HS256 signing key — change before any public deployment |
| `JWT_ACCESS_TTL_MS` | `900000` | Access token lifetime (15 min) |
| `JWT_REFRESH_TTL_MS` | `604800000` | Refresh token lifetime (7 days) |
| `POSTGRES_PASSWORD` | `realpulse` | Shared Postgres password across all three DBs |
| `REDIS_HOST` | `redis` | Redis hostname (Docker service name) |
| `KAFKA_BOOTSTRAP_SERVERS` | `kafka:9092` | Kafka broker address |
| `EUREKA_URL` | `http://discovery-service:8761/eureka` | Eureka registration URL |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Allowed CORS origins at the gateway |
| `VITE_MAPBOX_TOKEN` | *(empty)* | Optional — leave empty to use Leaflet + CARTO tiles |

---

## Design Decisions

**Why one database per service?**
True microservice isolation — each service owns its data model and can evolve its schema independently. The analytics service can switch from PostgreSQL to a time-series DB without touching any other service.

**Why Kafka instead of direct HTTP calls between services?**
Kafka decouples producers from consumers. The incident-service publishes one event; the analytics and notification services consume it independently. If the analytics service is down, it catches up from the Kafka offset when it restarts — no data loss.

**Why Leaflet over Mapbox?**
No API token required. The map renders correctly for every person who visits your deployed link without any configuration. To use Mapbox instead, set `VITE_MAPBOX_TOKEN` in `.env` and swap the map component.

**Why idempotent seed runners instead of SQL init scripts?**
BCrypt password hashes and Hibernate-managed schemas can't be reliably produced by a static SQL `INSERT`. The application runner checks whether data exists before inserting, and also republishes seeded incidents to Kafka so the analytics and notification services hydrate correctly on first boot.

**Consumer group design**
`analytics-service` reads from `earliest` offset — it needs to build the full stats projection from historical data. `notification-service` reads from `latest` — it only cares about new live alerts, not replay.

---

## Project Structure

```
realpulse/
├── .env                          # All environment configuration
├── docker-compose.yml            # 15-container orchestration
├── README.md
│
├── services/
│   ├── discovery-service/        # Eureka server
│   │   ├── Dockerfile
│   │   └── src/
│   ├── auth-service/             # JWT auth
│   │   ├── Dockerfile
│   │   └── src/
│   ├── incident-service/         # Core CRUD + Kafka producer
│   │   ├── Dockerfile
│   │   └── src/
│   ├── analytics-service/        # Kafka consumer + heatmap engine
│   │   ├── Dockerfile
│   │   └── src/
│   ├── notification-service/     # Kafka consumer + WebSocket
│   │   ├── Dockerfile
│   │   └── src/
│   └── gateway-service/          # Edge proxy + security
│       ├── Dockerfile
│       └── src/
│
└── frontend/
    └── realpulse-ui/
        ├── Dockerfile
        ├── nginx.conf
        └── src/
            ├── pages/            # Landing, Map, Dashboard, Feed, Report, Auth
            ├── components/       # Shared UI components
            ├── hooks/            # useWebSocket, useIncidents, useAnalytics
            ├── services/         # Axios API client with JWT interceptor
            └── store/            # Auth state
```

---

## Screenshots

| Landing Hero | Live Map |
|---|---|
| *(add screenshot)* | *(add screenshot)* |

| Analytics Dashboard | Real-Time Feed |
|---|---|
| *(add screenshot)* | *(add screenshot)* |

---

## What This Demonstrates

This project was built to showcase production-grade engineering decisions across the full stack:

- **Event-driven microservices** — decoupled services communicating via Kafka with stable consumer groups, offset management, and graceful replay
- **API gateway pattern** — single entry point with JWT validation, Redis-backed rate limiting, and load-balanced routing via Eureka
- **Caching strategy** — multi-TTL Redis cache with namespace isolation and write-through invalidation
- **Real-time architecture** — WebSocket push over STOMP, eliminating polling entirely
- **Resilient startup** — Docker healthchecks on every infrastructure service with ordered `depends_on` chains
- **Frontend performance** — code-split vendor chunks, skeleton loaders, TanStack Query background refresh, `prefers-reduced-motion` support, full mobile responsiveness

---

## Author

Built as a portfolio project demonstrating end-to-end microservices architecture, event-driven design, and a polished real-time frontend.

> *Open to full-stack, backend, and platform engineering roles.*