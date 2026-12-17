#!/bin/sh
# Le service de sauvegarde : une sauvegarde chaque nuit à 3 h 30 (UTC), sans fin.
#
# Si BACKUP_PING_URL est réglée (#61), chaque nuit le dit à un service de surveillance : cette
# adresse si la sauvegarde a réussi, la même suivie de /fail sinon. Une nuit sans signal du tout
# (service arrêté, serveur tombé) l'alerte aussi.
set -u

ping() {
  [ -n "${BACKUP_PING_URL:-}" ] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null "$BACKUP_PING_URL$1" \
    || echo "Le signal de surveillance n'est pas passé" >&2
}

AT=$((3 * 3600 + 30 * 60))

while true; do
  now=$(($(date -u +%s) % 86400))
  wait=$(((AT - now + 86400) % 86400))
  [ "$wait" -eq 0 ] && wait=86400
  sleep "$wait"
  # Une nuit ratée ne doit pas arrêter les suivantes : le message reste dans les journaux.
  if backup.sh; then
    ping ""
  else
    echo "ÉCHEC de la sauvegarde du $(date -u +%Y-%m-%d)" >&2
    ping /fail
  fi
done
