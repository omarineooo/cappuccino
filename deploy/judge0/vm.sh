#!/usr/bin/env bash
# Judge0 in its own virtual machine on a Linux PC. Needs KVM and systemd, not root:
#   sudo apt install qemu-system-x86 qemu-utils bubblewrap
#
#   ./vm.sh build    create the VM (downloads about 5 GB, once)
#   ./vm.sh start    run it; Judge0 answers on 127.0.0.1:2358 only
#   ./vm.sh stop | status | token
#
# Every start uses a fresh copy of the disk, so nothing done inside the VM survives.
# The qemu process has no network and cannot see your files: even someone who
# breaks out of the VM itself lands in an empty box. The one way in is a unix
# socket that leads to Judge0's port: the box gets it already open and never sees
# its path, so it cannot swap it for another socket of yours.
set -euo pipefail
umask 077

HERE=$(cd "$(dirname "$0")" && pwd)
DIR=${JUDGE0_VM_DIR:-$HOME/.local/share/cappuccino-judge0}
QEMU=${QEMU:-qemu-system-x86_64}
QEMU_IMG=${QEMU_IMG:-qemu-img}
PORT=${JUDGE0_PORT:-2358}
MEM=${JUDGE0_VM_MEM:-2560M}
CPUS=${JUDGE0_VM_CPUS:-4}
UNIT=${JUDGE0_UNIT:-cappuccino-judge0}
PROXY=/usr/lib/systemd/systemd-socket-proxyd
IMAGE=jammy-server-cloudimg-amd64.img
IMAGE_URL=https://cloud-images.ubuntu.com/jammy/current

die() { echo "$*" >&2; exit 1; }
need() { local c; for c; do command -v "$c" >/dev/null || die "Missing $c. See the top of this file."; done; }
running() { systemctl --user -q is-active "$UNIT.service"; }

# Fills VM with the qemu command. $1 = disk, $2 = -netdev options
qemu_command() {
  # shellcheck disable=SC2206
  VM=("$QEMU" ${QEMU_EXTRA:-} -name cappuccino-judge0 -machine q35,accel=kvm -cpu host
    -smp "$CPUS" -m "$MEM" -nodefaults -no-user-config -display none
    -sandbox on,obsolete=deny,elevateprivileges=deny,spawn=deny,resourcecontrol=deny
    -drive "file=$1,if=virtio,format=qcow2" -device virtio-rng-pci
    -netdev "user,id=n0,ipv6=off$2" -device virtio-net-pci,netdev=n0,romfile=)
}

build() {
  need "$QEMU" "$QEMU_IMG" curl openssl
  [[ -r /dev/kvm && -w /dev/kvm ]] || die "No access to /dev/kvm."
  [[ ! -e $DIR/disk.qcow2 ]] || die "$DIR already has a VM. Delete that folder to rebuild."
  mkdir -p "$DIR/seed"

  curl -fL --retry 3 -o "$DIR/$IMAGE" "$IMAGE_URL/$IMAGE"
  (cd "$DIR" && curl -fsSL "$IMAGE_URL/SHA256SUMS" | grep " \*\?$IMAGE\$" | sha256sum -c -)

  printf 'AUTHN_TOKEN=%s\nPOSTGRES_PASSWORD=%s\nREDIS_PASSWORD=%s\nBIND_ADDR=0.0.0.0\n' \
    "$(openssl rand -hex 32)" "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > "$DIR/env"

  # No user, password or SSH key: nobody logs in to this machine.
  echo "instance-id: cappuccino-judge0" > "$DIR/seed/meta-data"
  {
    echo "#cloud-config"
    echo "users: []"
    echo "ssh_pwauth: false"
    echo "write_files:"
    local f src
    for f in compose.yaml setup.sh .env; do
      src=$HERE/$f; [[ $f == .env ]] && src=$DIR/env
      printf -- '- path: /opt/judge0/%s\n  encoding: b64\n  content: %s\n' "$f" "$(base64 -w0 "$src")"
    done
    echo "runcmd:"
    # cloud-init is switched off afterwards: the finished VM takes no outside config.
    echo "- [bash, -c, 'bash /opt/judge0/setup.sh > /dev/ttyS0 2>&1; systemctl disable ssh.service ssh.socket; touch /etc/cloud/cloud-init.disabled; poweroff']"
  } > "$DIR/seed/user-data"

  "$QEMU_IMG" create -q -f qcow2 -F qcow2 -b "$DIR/$IMAGE" "$DIR/disk.qcow2" 25G
  echo "Installing inside the VM; progress is in $DIR/console.log"
  # Only our own files run in this phase, so it may reach the internet.
  qemu_command "$DIR/disk.qcow2" ""
  "${VM[@]}" -no-reboot -serial "file:$DIR/console.log" \
    -drive "file.driver=vvfat,file.dir=$DIR/seed,file.label=CIDATA,if=virtio,format=raw,read-only=on"
  rm -rf "$DIR/seed"
  grep -q JUDGE0-SETUP-OK "$DIR/console.log" || { rm "$DIR/disk.qcow2"; die "Setup failed, see $DIR/console.log"; }
  chmod 400 "$DIR/disk.qcow2" "$DIR/$IMAGE"
  echo "Built. Next: $0 start"
}

start() {
  need "$QEMU" "$QEMU_IMG" bwrap systemd-run systemd-socket-activate "$PROXY"
  running && die "Already running."
  [[ -f $DIR/disk.qcow2 ]] || die "Run '$0 build' first."
  rm -rf "$DIR/run" && mkdir "$DIR/run"
  "$QEMU_IMG" create -q -f qcow2 -F qcow2 -b "$DIR/disk.qcow2" "$DIR/run/disk.qcow2"

  # No console file: a guest that prints forever would fill this PC's disk.
  qemu_command "$DIR/run/disk.qcow2" ",restrict=on,hostfwd=tcp:127.0.0.1:2358-:2358"
  # The box holds programs and three disk files. Only the throwaway disk is writable.
  local box=(bwrap --unshare-all --unshare-user --disable-userns --die-with-parent --new-session
    --clearenv --cap-drop ALL --hostname judge0
    --ro-bind /usr/lib /usr/lib --ro-bind-try /usr/lib64 /usr/lib64
    --symlink usr/lib /lib --symlink usr/lib64 /lib64
    --ro-bind "$(readlink -f /bin/sh)" /bin/sh --ro-bind "$(readlink -f "$(command -v "$QEMU")")" "$(command -v "$QEMU")"
    --ro-bind-try /usr/share/qemu /usr/share/qemu --ro-bind-try /usr/share/seabios /usr/share/seabios
    --ro-bind-try /etc/ld.so.cache /etc/ld.so.cache
    --proc /proc --dev /dev --dev-bind /dev/kvm /dev/kvm --size 16777216 --tmpfs /tmp
    --ro-bind "$DIR/$IMAGE" "$DIR/$IMAGE" --ro-bind "$DIR/disk.qcow2" "$DIR/disk.qcow2"
    --bind "$DIR/run/disk.qcow2" "$DIR/run/disk.qcow2")
  [[ -z ${QEMU_ROOT:-} ]] || box+=(--ro-bind "$QEMU_ROOT" "$QEMU_ROOT")
  # Nothing in the box may start programs that gain rights, use odd socket types, write
  # more than 10 GB, swap, or take the processor away from the person at the PC.
  local limits=(-p NoNewPrivileges=yes -p LockPersonality=yes -p RestrictRealtime=yes
    -p SystemCallArchitectures=native -p "RestrictAddressFamilies=AF_UNIX AF_INET AF_NETLINK"
    -p MemoryMax=5G -p MemorySwapMax=0 -p TasksMax=256 -p LimitCORE=0 -p LimitFSIZE=10G
    -p "CPUQuota=$((CPUS * 100 + 50))%" -p CPUWeight=20 -p IOWeight=20 -p OOMScoreAdjust=500)

  # The listening socket is made out here and handed in as file descriptor 3. The
  # first connection starts the box. A unix socket, not TCP: an open TCP socket
  # could be reused in there to connect to this PC's network.
  # shellcheck disable=SC2016
  local launch='LISTEN_FDS=1 /bin/sh -c "LISTEN_PID=\$\$ exec $1 127.0.0.1:2358" & shift; exec 3<&-; exec "$@"'
  # systemd expands "$" in commands, hence the doubling.
  systemd-run --user -q --collect --unit="$UNIT" "${limits[@]}" -- \
    systemd-socket-activate -l "$DIR/run/judge0.sock" "${box[@]}" \
    /bin/sh -c "${launch//\$/\$\$}" sh "$PROXY" "${VM[@]}"
  systemctl --user -q stop "$UNIT-port.socket" "$UNIT-port.service" 2>/dev/null || true
  systemd-run --user -q --collect --unit="$UNIT-port" --socket-property=ListenStream="127.0.0.1:$PORT" \
    "$PROXY" "$DIR/run/judge0.sock"

  local token; token=$(sed -n 's/^AUTHN_TOKEN=//p' "$DIR/env")
  for _ in $(seq 120); do
    running || die "The VM stopped. See: journalctl --user -u $UNIT"
    if curl -fsS -m 3 -o /dev/null -H @- "http://127.0.0.1:$PORT/about" <<<"X-Auth-Token: $token" 2>/dev/null; then
      echo "Judge0 is ready on http://127.0.0.1:$PORT"; return
    fi
    sleep 2
  done
  die "Judge0 did not answer within 4 minutes. See: journalctl --user -u $UNIT"
}

stop() {
  systemctl --user stop "$UNIT-port.socket" "$UNIT-port.service" "$UNIT.service" 2>/dev/null || true
  # systemd forgets a stopped unit a moment later; a start before that would fail.
  systemctl --user reset-failed "$UNIT.service" "$UNIT-port.service" 2>/dev/null || true
  for _ in $(seq 50); do
    [[ $(systemctl --user show -p LoadState --value "$UNIT.service") == not-found ]] && break
    sleep 0.2
  done
  rm -rf "$DIR/run"
  echo "Stopped."
}

case ${1:-} in
  build) build ;;
  start) start ;;
  stop) stop ;;
  status) running && echo "Running." || echo "Not running." ;;
  token) sed -n 's/^AUTHN_TOKEN=//p' "$DIR/env" ;;
  *) sed -n '2,14p' "$0"; exit 1 ;;
esac
