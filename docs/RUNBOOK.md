# Runbook: ReachDesk on your own Oracle Cloud VM, from an iPhone

Everything here works in Safari on an iPhone: the Oracle Cloud console, its **Cloud Shell** (a terminal inside the
console, the `>_` icon at the top; turn the phone sideways for more room) and ReachDesk itself. No laptop is needed.
Commands are shown in boxes; copy them into Cloud Shell. Words in CAPITALS are yours to fill in.

Contents: A. First setup · B. Every day · C. Something is wrong · D. Storage problem · E. Phone lost or new phone ·
F. Move to a new server (restore) · G. Upgrade or roll back · H. Bring your laptop history · I. Switch Gmail on ·
J. What the installer changes · K. On Azure for Students

Sections A–J describe Oracle Cloud. The owner's install runs on Azure for Students instead: section K lists what is
different there (console commands, backups, the end of the free year). Everything inside the VM is the same.

## A. First setup (about an hour, once)

1. **Oracle account.** Sign up at [signup.cloud.oracle.com](https://signup.cloud.oracle.com/). Choose the home region
   *India West (Mumbai)* or *India South (Hyderabad)*; it cannot be changed later, and Always Free VMs live only there.
   Oracle verifies your card with a temporary hold. Stay on the free account (no upgrade needed).
2. **SSH key, made inside Cloud Shell** (so the private key never needs to be on the phone). Open Cloud Shell and run:
   ```
   ssh-keygen -t ed25519 -f ~/.ssh/reachdesk -N "" && cat ~/.ssh/reachdesk.pub
   ```
   Copy the line it prints (starts with `ssh-ed25519`).
3. **Network.** Menu → Networking → Virtual cloud networks → *Start VCN Wizard* → *Create VCN with Internet
   Connectivity* → defaults → Create. Open the new VCN → *Public subnet* → its security list → *Add Ingress Rules*:
   source `0.0.0.0/0`, TCP, destination port `80`; add a second rule the same with port `443`. (Port 22 is already open.)
4. **VM.** Menu → Compute → Instances → *Create instance*:
   - Image: *Canonical Ubuntu 24.04*. Shape: *Ampere* → `VM.Standard.A1.Flex`, **1 OCPU, 2 GB memory**
     (docs/CLOUD.md explains why 2 GB).
   - Networking: the public subnet from step 3, *Automatically assign public IPv4 address* on.
   - SSH keys: *Paste public keys* → paste the line from step 2.
   - Advanced options → Management: choose *Require an authorization header* for the instance metadata service.
   - Create. Note the **public IP address** shown on the instance page.
   - "Out of capacity"? Try another availability domain, or try again later; Oracle says the free shapes come back.
5. **Data volume.** Menu → Storage → Block volumes → *Create block volume*: name `reachdesk-data`, the **same
   availability domain** as the VM, 50 GB, default performance. Then open the VM → *Attached block volumes* → *Attach*:
   *Paravirtualized*, read/write. (Total used: 47 GB boot + 50 GB data, inside the free 200 GB.)
6. **Duck DNS name.** At [duckdns.org](https://www.duckdns.org/) sign in, add a subdomain (for example
   `purvam-reachdesk`) and copy your **token** from the top of the page. Your address will be
   `https://purvam-reachdesk.duckdns.org`.
7. **Install.** In Cloud Shell:
   ```
   ssh -i ~/.ssh/reachdesk ubuntu@PUBLIC_IP
   lsblk
   ```
   `lsblk` lists the disks; the 50 GB one with no partitions is the data volume (usually `sdb`). Then:
   ```
   sudo apt-get update && sudo apt-get install -y git
   sudo git clone -b reachdesk-v2 https://github.com/purvammm/Action-Plan.git /opt/reachdesk/src
   sudo /opt/reachdesk/src/deploy/install.sh --domain NAME.duckdns.org --data-device /dev/sdb --format --new
   ```
   It asks for the Duck DNS token (typing is hidden), takes 5–10 minutes, runs its checks (`PASS`/`WARN` lines) and
   prints a **one-time enrollment code** (valid 30 minutes). `--format` only ever formats a disk that has no filesystem.
   Code expired before you used it? `sudo reachdesk-admin enroll-code` makes a new one; add `--minutes 1440` for one
   that lasts a day. A new code also lifts the 15-minute lock that wrong codes cause.
8. **Your passkey.** On the iPhone open `https://NAME.duckdns.org` → *Set up this ReachDesk* → enter the code → tick
   *This is my own phone* → *Create passkey* (Face ID). Save the 10 **recovery codes** it shows (Passwords app note or
   your password manager). Then Share → *Add to Home Screen*.
9. **Backups.**
   - In ReachDesk: Settings → Backups → *Create recovery key*. It is shown **once** (*Download* saves it to Files):
     keep it like the recovery codes, off this server. Without it no backup can be opened, including by you.
   - Off the VM: Oracle menu → Storage → Buckets → *Create bucket* `reachdesk-backups` (Standard, turn on *Object
     versioning*). Open it → *Pre-authenticated requests* → *Create*: target *Bucket*, access *Permit object writes*
     (no reads, no listing), expiry about a year ahead (put a reminder in your calendar). Copy the URL (shown once).
     Then in Cloud Shell, on the VM:
     ```
     sudo reachdesk-admin backup-upload-url
     sudo reachdesk-admin backup
     ```
     The second command writes and uploads an archive now; the dashboard then says "Copy stored off this server".
   - Optional: bucket → *Lifecycle policy rules* → delete objects older than 60 days, and previous versions older than
     30 days. Daily archives are small, so this keeps far under the free 20 GB.
10. **First saved search.** ReachDesk → Find → choose roles and places → *Run now and repeat*. Close the app; it keeps
    going.

## B. Every day

- **Home** starts with *Since your last visit*: new people, companies checked, what was sent or failed. Tap any number
  to see the records behind it. *Mark as seen* moves the starting point to now.
- **Keep searching until N are ready**: Saved searches → *Keep going until 300 ready* (or choose "keep going until"
  on Find people). The card shows how many named people you can email and why it is waiting (goal reached, resting
  between runs, daily page limit, nothing left to check). *Every 6 hours instead* switches back.
- **Email lookup (optional)**: create a Hunter account, copy its API key, then on the VM
  `sudo reachdesk-admin provider-key hunter` (from Azure Run Command, where nothing can be typed in:
  `printf '%s\n' 'YOUR_KEY' | reachdesk-admin provider-key hunter`). In ReachDesk: Settings → Connectors → turn Hunter on
  with a credit budget, and allow provider-reported addresses. Remove it with `provider-key hunter --remove`.
- **Pause all sending** (top right) works instantly and never asks for Face ID. Resuming, approving, live mode, exports
  and settings ask for a fresh Face ID check (within 10 minutes).
- Emergency stop from the console, whatever the web page is doing:
  ```
  sudo reachdesk-admin stop-sending            # add --resume to undo
  sudo systemctl stop reachdesk-sender         # hard stop of the sender itself
  ```
- Health: `sudo reachdesk-admin status` (services, timers, last backup) and `sudo reachdesk-admin logs SERVICE`
  (`web`, `discovery`, `sender`, `tick`, `backup`, `duckdns`, `caddy`).

## C. Something is wrong

| What you see | Do this |
|---|---|
| The page does not load at all | Oracle console → the VM: is it *Running*? Start it. In Cloud Shell, `dig +short NAME.duckdns.org` must print the VM's public IP; if not, `sudo reachdesk-admin duckdns-token` and check the token. |
| "ReachDesk could not answer (502)" | A service is restarting. Wait a minute. Still there: `sudo reachdesk-admin status`, then `sudo reachdesk-admin logs web`. |
| "ReachDesk stopped safely: …" | Section D. |
| Dashboard: worker, sender or timer offline | `sudo systemctl restart reachdesk.target`, then `sudo reachdesk-admin status`. |
| Certificate warning in Safari | Ports 80 and 443 open in the security list (A3)? DNS right (first row)? Then `sudo reachdesk-admin logs caddy`. |
| "No verified backup in the last 26 hours" | `sudo reachdesk-admin backup` and read the error. "Not configured" upload or "HTTP 4xx": the upload link expired; make a new one (A9). |
| Signed out too often | Tick *This is my own phone* when signing in (30 days on that device). |

## D. Storage problem

ReachDesk refuses to run on the wrong storage rather than start empty and lose track of who was contacted. The page
names the problem:

- **"the data volume … is missing" / "is not a mounted volume"**: the block volume is detached or not mounted. Oracle
  console → VM → *Attached block volumes*: attach `reachdesk-data` again (A5). Then:
  ```
  sudo mount -a && sudo systemctl restart reachdesk.target
  ```
- **"the volume marker … is missing" / "belongs to a different install"**: a different volume is attached. Attach the
  right one.
- **"the database … is missing", "is an empty file", "cannot be read", "failed its integrity check"**: restore the
  newest backup on the same VM (section F, steps 2–5, adding `--replace` to the restore command). The damaged file is
  moved aside, not deleted.
- **"the '…' table is unexpectedly empty"**: the database has fewer rows than ReachDesk has seen before, which usually
  means an old or wrong copy. Restore from a backup. Only if you are sure the data is right (for example you deleted
  everything on purpose), add `REACHDESK_ACCEPT_STORAGE=DEPLOYMENT_ID` to `/etc/reachdesk/reachdesk.env` (the id is in
  `sudo cat /var/lib/reachdesk/.reachdesk-volume`), restart, then remove that line again.
- **"the database is not writable"**: the disk was remounted read-only after an error. `sudo dmesg | tail -50` shows
  why; reboot the VM from the console. If it repeats, restore onto a new volume.
- **"database schema is version …"**: code and data do not match: `sudo reachdesk-admin upgrade` (or `rollback`).

## E. Phone lost or new phone

- **New iPhone with the same Apple Account**: the passkey arrives through iCloud Keychain; just sign in.
- **Lost phone**: in Cloud Shell, on the VM:
  ```
  sudo reachdesk-admin sessions --revoke-all
  sudo reachdesk-admin enroll-code
  ```
  On the new phone choose *Use an enrollment code* and create a passkey. Or use one of your recovery codes (*Use a
  recovery code*). Afterwards: Settings → *Sign-in and devices* → remove the old passkey and make new recovery codes.
- Change your Apple Account password if the lost phone could be unlocked.

## F. Move to a new server (restore)

Use this when the VM is gone (reclaimed, deleted, account trouble) or you move to the paid fallback.

1. Create the network, VM, volume and Duck DNS entry as in A3–A7, but run the installer **without** `--new`. It stops
   at "No database on the data volume yet".
2. Get the newest archive. In Cloud Shell (the Oracle CLI there is already signed in as you):
   ```
   oci os object list --bucket-name reachdesk-backups --query 'data[].name' --all
   oci os object get --bucket-name reachdesk-backups --name ARCHIVE.rdbk --file ARCHIVE.rdbk
   scp -i ~/.ssh/reachdesk ARCHIVE.rdbk ubuntu@NEW_PUBLIC_IP:
   ```
   (An archive you downloaded to Files: Cloud Shell menu → *Upload*, then the `scp` line.)
3. On the new VM:
   ```
   sudo reachdesk-admin restore ~/ARCHIVE.rdbk
   ```
   It asks for the recovery key (hidden), checks and decrypts the archive, restores it **in lockdown**, starts the
   services and runs the checks. Afterwards `rm ~/ARCHIVE.rdbk`.
4. Same web address: your passkey works as before. New address: `sudo reachdesk-admin enroll-code`.
5. Follow the lockdown steps on the dashboard before any live sending: look in Gmail *Sent* for anything sent after the
   backup time and record it, record replies and bounces, reconnect Gmail if you use it. Sending stays paused, live mode
   off and every unused approval revoked until you do. The new server has new signing keys, so people are emailable
   only after discovery finds their address again (saved searches do this on their own).

## G. Upgrade or roll back

```
sudo reachdesk-admin upgrade        # newest commit of reachdesk-v2; or give a commit or tag
sudo reachdesk-admin rollback       # back to the release that ran before
```
The upgrade builds the new release while the old one keeps serving, stops the services, writes an encrypted
pre-upgrade archive, switches, migrates (keeping a copy of the database from before), starts and checks. If a step
fails it switches back by itself. A rollback across a schema change puts that copy back and keeps the newer database
aside; it asks first.

## H. Bring your laptop history (optional)

On the laptop: *Pause all sending*, quit ReachDesk. On the phone: Settings → *Import from your laptop* → pick
`~/.reachdesk/db/reachdesk.sqlite3` (AirDrop or Files) or a safe export. You see a dry run first (what would be added,
merged, conflicts); *Apply* takes a snapshot first. Suppressions and do-not-contact states always win; past outreach
becomes read-only history that makes the "already contacted" checks stricter; nobody imported can be emailed until
discovery finds their address again. Sending is paused afterwards. From the console instead:
`sudo reachdesk-admin import-laptop FILE` (dry run), then add `--apply`.

## I. Switch Gmail on (optional, later)

Follow [GMAIL_SETUP.md](GMAIL_SETUP.md), section "On the cloud server". In short: a Google Cloud project in *Personal*
mode, a *Web application* OAuth client with the redirect URI `https://NAME.duckdns.org/oauth/gmail/callback`, then:
```
sudo reachdesk-admin gmail-client ~/client_secret_....json
sudo nano /etc/reachdesk/reachdesk.env      # REACHDESK_GMAIL_ENABLED=1 and REACHDESK_OWNER_GMAIL=you@gmail.com
sudo systemctl restart reachdesk.target
```
Connect in Settings → Gmail. Live mode stays off until you turn it on, and each batch still needs your approval.

## J. What the installer changes

- Packages: `ca-certificates curl git gnupg`, and Caddy from Caddy's own apt repository (its key fingerprint is
  checked).
- Users `rd-web`, `rd-disc`, `rd-send`, `rd-tick`, `rd-backup` (no login shell) in the group `reachdesk`.
- The data volume: formatted only with `--format` and only if blank, added to `/etc/fstab` by UUID (`nofail`), mounted at
  `/var/lib/reachdesk`. A copy of the old `/etc/fstab` is kept next to it.
- `/opt/reachdesk`: Python 3.12.16 (checksum pinned), `src/` (this repository), `releases/COMMIT/` each with its own
  virtualenv from `requirements-cloud.lock` (hashes required), and `current` pointing at the running one.
- `/etc/reachdesk`: `reachdesk.env` (settings, no secrets), `keys/` (public keys readable by the group; each private
  key readable only by its service), `secrets/` (sender, backup and Duck DNS secrets, one folder per user).
- `/var/backups/reachdesk`: encrypted archives (boot disk, so they survive a lost data volume).
- systemd units from `deploy/systemd/` (`reachdesk.target` starts them all), `/etc/caddy/Caddyfile` (the old one is
  kept as `Caddyfile.before-reachdesk`), the Duck DNS timer, and iptables rules opening TCP 80 and 443 (saved with
  `netfilter-persistent`).
- `/usr/local/sbin/reachdesk-admin`.

## K. On Azure for Students

The owner's install (21 Dec 2026): resource group `reachdesk` in India South Central (Hyderabad) with the VM
`reachdesk` (Standard_B2ats_v2, Ubuntu 24.04), a 64 GB system disk, a 64 GB data disk, a static public IPv4
address, a network security group that lets only ports 80 and 443 in, and a storage account for backups.

**Console commands without SSH.** Azure Cloud Shell (portal → `>_`, choose Bash) keeps no files between sessions, so
it is not a good place for an SSH key. Run console commands through Azure instead; they run as root on the VM:
```
az vm run-command invoke -g reachdesk -n reachdesk --command-id RunShellScript --scripts "reachdesk-admin status" --query "value[0].message" -o tsv
```
Replace `reachdesk-admin status` with any command from this runbook, for example `reachdesk-admin enroll-code
--minutes 1440` (new phone; the code then works for a day), `reachdesk-admin stop-sending` or
`reachdesk-admin sessions --revoke-all`. Leave out `sudo`. Each call takes
about a minute and shows the last few thousand characters of output.

**Installing on a new Azure VM.** Attach the data disk first. Azure's device names are not stable (the data disk was
`/dev/sda` and the system disk `/dev/sdb` here), so name the disk by its slot:
```
sudo /opt/reachdesk/src/deploy/install.sh --domain NAME.duckdns.org --data-device /dev/disk/azure/scsi1/lun0 --format --new --seed-registry
```
Use `--seed-registry` on a new install so Find people starts with the employer list, as the laptop app does.

**Backups.** Archives go to the container `reachdesk-backups` through a link that can create files only: it cannot
read, list, overwrite or delete them. The link is tied to the container's access policy `backup-writer`, which
expires on 21 Dec 2027. To keep backups going after that, extend the policy in Cloud Shell (the link stays the same):
```
SA=$(az storage account list -g reachdesk --query "[0].name" -o tsv)
az storage container policy update --account-name $SA -c reachdesk-backups -n backup-writer --expiry 2028-12-21T00:00Z
```
Archives older than 90 days are deleted automatically. To fetch one for a restore (section F, step 2):
```
az storage blob list --account-name $SA -c reachdesk-backups --query "[].name" -o tsv
az storage blob download --account-name $SA -c reachdesk-backups -n ARCHIVE.rdbk -f ARCHIVE.rdbk
```
Both the VM and the storage account belong to the same student subscription, so keep a copy outside Azure too:
download an archive now and then (Settings → Backups → *Download*) and keep it in Files.

**Credit and the end of the free year.** Your remaining credit is at
[microsoftazuresponsorships.com/Balance](https://www.microsoftazuresponsorships.com/Balance). The VM and disks are
free for 12 months from your Azure sign-up (about 21 Dec 2027); the address uses about $3.65 of credit a month. Before the free year ends, move to a new server
with section F (a new Oracle or Azure account, or the paid fallback in docs/CLOUD.md), then delete the resource group
`reachdesk` in the portal.

