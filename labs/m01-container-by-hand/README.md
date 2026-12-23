# Lab 01: A container by hand

Module 1, "Linux foundations for containers". About 60 minutes.

Priya wants proof that a container is just a Linux process with isolation and limits, and that exit code 137 is something you can reproduce and explain. In this lab you build a container ("the box") from Linux primitives only, with no Docker and no container runtime:

- an **Alpine 3.25.1 root filesystem on overlayfs**: two read-only layers (the Alpine base and a layer with `curl` and `tini`, built the way a Dockerfile `RUN` step builds one) plus a writable container layer;
- **`unshare`** for new PID, mount, UTS and network namespaces (plus IPC and cgroup namespaces);
- a **cgroup** with 64 MiB of memory (and no swap) and a limit of 50 tasks;
- a **veth pair** to the host: `veth-ss-host` (10.200.0.1/24) on the host, `eth0` (10.200.0.2/24) in the box.

**Done when** the box's main process is PID 1, its hostname is `ss-box`, a process in it is OOM-killed (seen in `memory.events`), a fork bomb stops at 50 processes, and `curl` inside the box reaches a server on the host. `verify.sh` checks all of it.

```text
  host (root namespaces)                          the box
  ----------------------                          -------
  /var/lib/ss-box/layers/app     (read-only) --+
  /var/lib/ss-box/layers/alpine  (read-only) --+--> overlayfs --> /  (after pivot_root)
  /var/lib/ss-box/box/upper      (writable)  --+
  /sys/fs/cgroup/ss-box: memory.max 64M, memory.swap.max 0, pids.max 50
  veth-ss-host 10.200.0.1/24  <==== veth pair ====>  eth0 10.200.0.2/24
                                                     PID 1: tini -> sleep, hostname ss-box
```

## You need

- **A Linux kernel with cgroup v2 and systemd, and root (`sudo`).** Ubuntu 26.04 or 24.04 in **WSL 2** works (lessons 1.1 and 1.4 set it up); so does any recent Linux machine or VM. On **macOS**, run the lab inside a Linux VM, for example Multipass (`multipass launch 24.04 --name ss-linux`, then `multipass shell ss-linux`) or Colima (`colima start`, then `colima ssh`). Docker Desktop's VM is not suitable: you need a root shell on a normal Linux system.
- Kernel 5.14 or later (for `cgroup.kill`). Check with `uname -r`.
- `curl`, `python3`, `iproute2` and `util-linux` (`unshare`, `nsenter`, `pivot_root`, `findmnt`). Ubuntu has them all.
- Internet access for the first run: about 4 MB for the Alpine download and about 3 MB of Alpine packages.
- Peak memory: about 150 MB on top of what WSL already uses (estimate; the box itself is capped at 64 MiB; CI measures it).

Check the workstation before you start:

```bash
stat -fc %T /sys/fs/cgroup         # must print cgroup2fs
ps -p 1 -o comm=                   # systemd
cat /sys/fs/cgroup/cgroup.controllers   # must include memory and pids
```

### cgroup v2 on WSL

If `stat -fc %T /sys/fs/cgroup` prints `tmpfs`, WSL is using the old mixed cgroup layout. In Windows, add this line under `[wsl2]` in `%UserProfile%\.wslconfig`:

```ini
kernelCommandLine = cgroup_no_v1=all systemd.unified_cgroup_hierarchy=1
```

Then run `wsl --shutdown` and `wsl --update` in PowerShell, wait about 8 seconds, open Ubuntu again and re-check.

## Files

| Path | What it is |
|---|---|
| `starter/box.sh` | The script you complete: nine numbered gaps (`gap 1` … `gap 9`), each with a comment saying what it must do. Until a gap is filled, the script stops there with a message. |
| `solution/box.sh` | The complete, working script. Look only after you have tried. |
| `verify.sh` | Checks every "done when" item against the running box, then cleans up. Run with `sudo`. |
| `verify.ps1` | Runs `verify.sh` inside WSL from PowerShell. |
| `expected-output.txt` | What a passing `verify.sh` run looks like. |
| `cleanup.sh` | Removes everything the lab created, including the downloads in `/var/lib/ss-box`. |

## The commands

```bash
sudo ./starter/box.sh up                      # build the layers (first run), start the box, wire the network
sudo ./starter/box.sh exec sh                 # a shell inside the box, like docker exec
sudo ./starter/box.sh exec --cgroup bomb sh   # the same, in a child cgroup (for the fork bomb)
sudo ./starter/box.sh status                  # PID, namespaces, root filesystem, cgroup counters
sudo ./starter/box.sh down                    # stop the box and remove its cgroup, veth pair and container layer
sudo ./verify.sh                              # check the running box, then clean up (KEEP_BOX=1 keeps it)
sudo ./cleanup.sh                             # remove everything, including /var/lib/ss-box
```

Use `solution/box.sh` instead of `starter/box.sh` to see the finished box. If you downloaded the lab as a zip and the scripts are no longer executable, run `chmod +x starter/box.sh solution/box.sh *.sh` first. The lab page in the course app walks through the gaps one by one.

## Fixed names

| Thing | Value |
|---|---|
| Lab directory (layers, download cache, container layer) | `/var/lib/ss-box` (override with `SS_BOX_STATE`) |
| cgroup | `/sys/fs/cgroup/ss-box` |
| Host end of the veth pair | `veth-ss-host`, 10.200.0.1/24 |
| Box end | `veth-ss-box`, renamed `eth0` inside the box, 10.200.0.2/24 |
| Server port used by `verify.sh` | 18080 on 10.200.0.1 |

If your VPN or office network uses 10.200.0.0/24, change `HOST_IP` and `BOX_IP` in the script and in `verify.sh`.

**arm64:** the script reads `uname -m` and downloads `alpine-minirootfs-3.25.1-aarch64.tar.gz` on arm64 machines (Apple silicon VMs, Graviton), with its own published SHA-256 (`ec3045bc27d4fdb0a6f4405f7f8a71058477832225c03f853f062e949d442964`). The x86_64 file's SHA-256 is `b1382140c8e6c1b83d2aa7a1e2f1ea96d049110e9e75f79ea64af63ec0fa5a53`.

## When something goes wrong

| Symptom | Likely cause | Fix |
|---|---|---|
| `box: error: /sys/fs/cgroup is not cgroup v2` | WSL is using the mixed v1/v2 layout | Apply the `.wslconfig` fix above, then `wsl --shutdown` |
| The download or `apk add` fails (timeouts, "TLS: server certificate not trusted") | A proxy, a TLS-inspecting firewall or DNS on your network | Try `curl -I https://dl-cdn.alpinelinux.org/` on the host. Behind a proxy, export `https_proxy` and run `sudo -E ./starter/box.sh up` so the setting survives `sudo` |
| `curl` in the box times out or says "No route to host" | Gaps 7 or 8 incomplete, a host firewall (for example `ufw`) dropping traffic on `veth-ss-host`, or a VPN route for 10.200.0.0/24 | Compare `ip -br addr` on the host with `sudo ./starter/box.sh exec ip -br addr`, check `sudo ufw status`, or change the subnet |

If a run stops half-way, `sudo ./starter/box.sh down` (or `sudo ./cleanup.sh`) removes what was created, so the next `up` starts clean.

## How CI checks this lab

```bash
sudo ./solution/box.sh up && sudo ./verify.sh
```

The lab creates its cgroup directly under `/sys/fs/cgroup` to keep every step visible. On a real node, systemd owns that tree, and runtimes create cgroups through it (`systemd-run`, or slices for Pods with the `systemd` cgroup driver), as lesson 1.4 explains.

## Clean-up

`sudo ./verify.sh` already stops the box and removes its cgroup, veth pair, mounts and container layer. `sudo ./cleanup.sh` also deletes `/var/lib/ss-box`. Nothing in this lab runs in the cloud, so there is no cost beyond a few megabytes of disk.
