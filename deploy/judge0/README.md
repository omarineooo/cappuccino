# Judge0 for Cappuccino

Judge0 runs code written by strangers, and its workers have to be privileged
containers. So it lives alone in a virtual machine, and everything valuable
(Supabase service key, AI keys, the site) stays outside it. Container services
(Vercel, or a normal Railway service) cannot run it.

```
browser -> site (/api/judge) -> Cloudflare Tunnel -> VM 127.0.0.1:2358 -> Judge0
```

| Layer | What it stops |
|---|---|
| `isolate` sandbox | Submitted code: no network, CPU, memory and process limits |
| `workers` container | On an internal Docker network, no published port |
| `server` container | The only one with a port. No privileges, no capabilities |
| VM | Root in a container is still not a machine that matters |
| Tunnel | Only `/submissions` is reachable, no open port |
| `AUTHN_TOKEN` | 256-bit random token on every request |

What remains: someone who breaks out of the sandbox can read the submissions and
tests that are inside the VM, and can falsify verdicts until it is rebuilt. After a
suspected break-in, delete the VM, build a new one and change the token.

## The VM

Ubuntu 22.04, **amd64** (Judge0 has no ARM image), at least 4 GB of RAM, nothing
else on it. Put `compose.yaml` and `.env` in `/opt/judge0`, run `setup.sh` as root,
reboot. `.env` holds `AUTHN_TOKEN`, `POSTGRES_PASSWORD` and `REDIS_PASSWORD`, each
from `openssl rand -hex 32`. The port listens on 127.0.0.1 only. Allow no inbound
port except SSH from your own address, give the VM no cloud role or identity, and
block outbound traffic to the metadata address 169.254.169.254.

Check it, on the VM. It must end with ALL PASS:

```sh
JUDGE0_AUTH_TOKEN=<AUTHN_TOKEN> python3 check.py
```

## Or on a Linux PC

`vm.sh` builds and runs the same VM with QEMU, as an ordinary user. It needs an x86
CPU with KVM, 3 GB of free RAM and about 25 GB of disk.

```sh
sudo apt install qemu-system-x86 qemu-utils bubblewrap
./vm.sh build     # once, downloads about 5 GB
./vm.sh start
JUDGE0_AUTH_TOKEN="$(./vm.sh token)" python3 check.py    # must end with ALL PASS
```

It adds three layers: the running VM cannot open connections to the PC, the home
network or the internet; the qemu process has no network, no capabilities and cannot
see your files; and every start begins from a fresh copy of the disk. After a
suspected break-in, `./vm.sh stop` and `./vm.sh start` are enough. The PC must stay
on and awake while people use the site.

## Connect it to the domain (free Cloudflare plan, domain's DNS at Cloudflare)

```sh
cloudflared tunnel login        # on the machine that runs Judge0
cloudflared tunnel create cappuccino-judge
cloudflared tunnel route dns cappuccino-judge judge.YOUR-DOMAIN
```

`~/.cloudflared/config.yml`:

```yaml
tunnel: cappuccino-judge
credentials-file: /home/YOU/.cloudflared/TUNNEL-ID.json
ingress:
  - hostname: judge.YOUR-DOMAIN
    path: ^/submissions(/[0-9a-f-]+)?$
    service: http://127.0.0.1:2358
  - service: http_status:404
```

```sh
cloudflared tunnel ingress validate
cloudflared tunnel run cappuccino-judge
```

## Settings of the site

```
JUDGE0_URL=https://judge.YOUR-DOMAIN
JUDGE0_AUTH_TOKEN=<AUTHN_TOKEN>
JUDGE_MAX_ACTIVE=8
```

Set them in the host's environment settings, never in git. The browser must never
see either one, so do not prefix them with `NEXT_PUBLIC_`.
