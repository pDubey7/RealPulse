#!/usr/bin/env bash
# Loads a synthetic, realistic-size dataset for the cache benchmark:
#   N incidents (default 500k) spread uniformly over the last 365 days,
#   across Mumbai / Delhi / Bangalore with the same ~6 km jitter as the seeder,
#   random type / severity / status. Rows get ids >= 10,000,000 so they never
#   collide with real ones and can be removed with unload-dataset.sh.
# The same rows are copied into analytics_db.incident_records (the read model),
# i.e. the state Kafka would have produced, without pushing 500k events through.
set -euo pipefail
cd "$(dirname "$0")/../.."
N=${1:-500000}
U=$(grep ^POSTGRES_USER .env | cut -d= -f2)
IDB=$(grep ^INCIDENT_DB_NAME .env | cut -d= -f2)
ADB=$(grep ^ANALYTICS_DB_NAME .env | cut -d= -f2)

docker exec -i realpulse-postgres-incident psql -q -U "$U" -d "$IDB" <<SQL
SELECT setseed(0.42);
INSERT INTO incidents (id, title, type, severity, latitude, longitude, description, city,
                       reported_by, status, image_url, deleted, created_at, updated_at)
SELECT 10000000 + g,
       'bench incident ' || g,
       (ARRAY['FIRE','FLOOD','ACCIDENT','POWER_OUTAGE','CRIME','OTHER'])[1 + floor(random()*6)::int],
       (ARRAY['LOW','MEDIUM','HIGH','CRITICAL'])[1 + floor(random()*4)::int],
       c.lat + (random() - 0.5) * 0.12,
       c.lng + (random() - 0.5) * 0.12,
       'synthetic benchmark row', c.name, 'bench@realpulse.dev',
       (ARRAY['REPORTED','VERIFIED','RESOLVED'])[1 + floor(random()*3)::int],
       NULL, false, t.ts, t.ts
FROM generate_series(1, $N) g
CROSS JOIN LATERAL (SELECT now() - random() * interval '365 days' + 0 * g * interval '1 second' AS ts) t   -- refers to g so it is evaluated per row
CROSS JOIN LATERAL (SELECT * FROM (VALUES ('Mumbai',19.0760,72.8777),('Delhi',28.6139,77.2090),('Bangalore',12.9716,77.5946)) v(name,lat,lng)
                    OFFSET (g % 3) LIMIT 1) c;
ANALYZE incidents;
SQL

docker exec realpulse-postgres-incident psql -q -U "$U" -d "$IDB" -c \
  "\copy (SELECT id, city, created_at, latitude, longitude, severity, status, type, updated_at FROM incidents WHERE id >= 10000000) TO STDOUT" \
| docker exec -i realpulse-postgres-analytics psql -q -U "$U" -d "$ADB" -c \
  "\copy incident_records (id, city, created_at, latitude, longitude, severity, status, type, updated_at) FROM STDIN"
docker exec realpulse-postgres-analytics psql -q -U "$U" -d "$ADB" -c "ANALYZE incident_records;"

echo "incident_db:  $(docker exec realpulse-postgres-incident psql -tA -U "$U" -d "$IDB" -c 'select count(*) from incidents')"
echo "analytics_db: $(docker exec realpulse-postgres-analytics psql -tA -U "$U" -d "$ADB" -c 'select count(*) from incident_records')"
