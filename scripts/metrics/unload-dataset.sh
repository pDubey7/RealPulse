#!/usr/bin/env bash
# Removes the benchmark rows added by load-dataset.sh and flushes the caches.
set -euo pipefail
cd "$(dirname "$0")/../.."
U=$(grep ^POSTGRES_USER .env | cut -d= -f2)
docker exec realpulse-postgres-incident psql -q -U "$U" -d "$(grep ^INCIDENT_DB_NAME .env | cut -d= -f2)" -c "DELETE FROM incidents WHERE id >= 10000000" -c "VACUUM ANALYZE incidents"
docker exec realpulse-postgres-analytics psql -q -U "$U" -d "$(grep ^ANALYTICS_DB_NAME .env | cut -d= -f2)" -c "DELETE FROM incident_records WHERE id >= 10000000" -c "VACUUM ANALYZE incident_records"
docker exec realpulse-redis redis-cli EVAL "for _,k in ipairs(redis.call('KEYS','realpulse:*:*::*')) do redis.call('DEL',k) end return 1" 0 >/dev/null
echo "benchmark rows removed"
