#!/usr/bin/env bash
# Prepares a fresh Ubuntu 22.04 amd64 machine that will run nothing but Judge0.
# Run as root inside that machine, with compose.yaml and .env in /opt/judge0.
# Reboot afterwards: isolate needs cgroup v1.
set -euo pipefail

[[ $EUID -eq 0 ]] || { echo "Run as root, inside the Judge0 machine." >&2; exit 1; }
[[ $(uname -m) == x86_64 ]] || { echo "Judge0 1.13.1 has no ARM image." >&2; exit 1; }
cd /opt/judge0
[[ -f compose.yaml && -f .env ]] || { echo "compose.yaml and .env must be in /opt/judge0." >&2; exit 1; }
chmod 700 . && chmod 600 .env

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq docker.io docker-compose-v2 unattended-upgrades

mkdir -p /etc/default/grub.d
echo 'GRUB_CMDLINE_LINUX="$GRUB_CMDLINE_LINUX systemd.unified_cgroup_hierarchy=0"' \
  > /etc/default/grub.d/99-judge0-cgroup-v1.cfg
update-grub

# Starts from an empty database each boot: old submissions and tests do not pile up.
cat > /etc/systemd/system/judge0.service <<'UNIT'
[Unit]
Description=Judge0
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/judge0
ExecStartPre=/usr/bin/docker compose down -v
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down -v
TimeoutStartSec=300

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable judge0.service

docker compose pull --quiet
echo "JUDGE0-SETUP-OK"
