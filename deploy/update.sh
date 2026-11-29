#!/bin/sh
# Mettre le site à jour, sur le serveur : ./deploy/update.sh
# Récupère main, reconstruit et redémarre ce qui a changé, puis attend que l'API réponde.
# La base se met à jour seule au démarrage de l'API (alembic upgrade head, dans backend/Dockerfile).
set -eu
cd "$(dirname "$0")/.."
compose() { docker compose -f compose.prod.yaml "$@"; }
since=$(date -u +%Y-%m-%dT%H:%M:%SZ)

git pull --ff-only
compose up -d --build --wait

# L'API migre la base avant de démarrer : on attend qu'elle réponde, une minute au plus.
tries=0
until compose exec -T backend python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" 2>/dev/null; do
  tries=$((tries + 1))
  if [ "$tries" -ge 30 ]; then
    echo "L'API ne répond pas. Ses journaux : docker compose -f compose.prod.yaml logs backend" >&2
    exit 1
  fi
  sleep 2
done

# Ce que la base a appris, s'il y a eu des migrations.
compose logs --since "$since" backend | grep "Running upgrade" || echo "Pas de migration."

# Les images des versions précédentes ne servent plus : on libère la place.
docker image prune -f >/dev/null

echo "À jour : $(git log -1 --format='%h %s')"
