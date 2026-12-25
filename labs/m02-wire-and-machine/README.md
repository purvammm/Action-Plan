<!-- Generated from src/content/m02/lab.yaml by tools/gen-lab-docs.mjs; edit the YAML -->

# Lab: see the wire and the machine (WSL 2)

Module 2, *Networks and operating systems for designers* · 60 minutes · Memory: About 1 GB

## Goal

Measure on your own machine what lessons 2.1 to 2.4, 2.7 and 2.9 describe, and explain every number. On the wire: time DNS, the TCP handshake, the TLS 1.3 handshake and the first byte with `dig` and `curl -w` over HTTP/1.1, HTTP/2 and HTTP/3, watch a connection being reused and multiplexed, and read a TLS 1.3 handshake message by message with `openssl s_client`. In the machine: run 10,000 blocking tasks on a pool of 200 platform threads and on virtual threads, and compare buffered writes with writes forced to the disk, in Java 25.

The result is `results.md`, a table of 21 rows, each with your number and one sentence that explains it. The sentence is the skill being trained: an interviewer who asks why HTTP/3 connects faster wants the round trip it saves, not an adjective. SangamPlay's T20 final is the reason to care: every hop you time sits between a wicket and the notification on a fan's phone.

## Set-up

You need the course set-up: Windows 11 with WSL 2 and Ubuntu 26.04, JDK 25 inside WSL, and Docker Desktop with the WSL 2 back end (or Docker Engine inside WSL). Install the three network tools in Ubuntu and check the versions:

```bash
sudo apt update && sudo apt install -y bind9-dnsutils curl openssl unzip
java -version                                    # 25.0.5.1 or later
dig -v && curl -V | head -1 && openssl version   # OpenSSL 3.5 or later for the post-quantum handshake
```

- **Memory: about 1 GB.** The Java benchmarks peak at about 250 MB of resident memory and briefly start about 1,100 OS threads; the toolbox container is limited to 256 MB and runs only while a command does.
- **Network: a handful of requests.** The lab talks only to `cloudflare-quic.com`, Cloudflare's public HTTP/3 test site that lesson 2.3, *HTTP/1.1, HTTP/2 and HTTP/3* uses, and its name servers: one run of `wire.sh` sends 13 HTTPS requests and 4 DNS queries. Run it once or twice, never in a loop: you do not own these servers.
- **The first Maven build** downloads Maven 3.9.16 through the wrapper, plus JUnit and AssertJ, from Maven Central.

On macOS or a Linux machine without WSL the commands are the same; wherever a tool is missing or too old, run the measurement inside the lab's container (step 2 shows how).

## Steps

### 1. Unpack the lab and build the toolbox container

Download the lab files with **Download lab files** at the top of the lab page (`m02-wire-and-machine.zip`), or take `labs/m02-wire-and-machine` from the course repository, and unpack them in your Linux home folder:

```bash
mkdir -p ~/sangam/labs && cd ~/sangam/labs
explorer.exe .     # opens this folder in Windows: drag the downloaded zip into it
unzip -o m02-wire-and-machine.zip && cd m02-wire-and-machine
curl -V | grep -c HTTP3            # 0: Ubuntu 26.04's curl has no HTTP/3
docker compose build               # once: Debian 13 with curl, OpenSSL and dig, about 30 MB
docker compose run --rm wire sh -c 'curl -V | head -1; curl -V | grep -o HTTP3'
```

Ubuntu 26.04's `curl` package depends on no QUIC library, so it cannot speak HTTP/3. The container in `compose.yaml` is `debian:trixie-20261218-slim` with Debian's curl 8.14.1, which is built with HTTP/3 through OpenSSL's QUIC stack; the last command should print `HTTP3`. curl still calls that support experimental, so `wire.sh` asks for `--http3-only`, which fails loudly instead of quietly falling back to HTTP/2.

> [!NOTE]
> The course's build machine has no Docker, so its recording used a curl 8.24.0 built with HTTP/3 instead; the container route was checked from Debian's package metadata, not run there. If `HTTP3` does not appear, see the first failure below.

### 2. Measure the wire

From the lab folder, run the script and keep its output:

```bash
bash starter/wire.sh | tee starter/wire-output.txt
```

It times one host at every layer of lesson 2.1, *DNS, anycast and the path of a request* to lesson 2.4, *TLS 1.3, certificates and mTLS* and prints rows 1 to 16 of `results.md`, each line starting with its row number. `curl -w` reports four moments of each request, measured from the start:

```text
start ── DNS ──> namelookup ── TCP ──> connect ── TLS ──> appconnect ── request ──> starttransfer (first byte)
```

| Rows | What is measured | Tool |
|---|---|---|
| 1 to 3 | a lookup through your resolver, the same lookup again, and the authoritative server's answer | `dig` |
| 4 to 7 | one HTTP/1.1 request on a new connection: TCP, TLS, the request and the total | `curl --http1.1 -w` |
| 8 to 10 | the same over HTTP/2, and over HTTP/3 where QUIC does transport and TLS in one handshake | `curl --http2`, `curl --http3-only` |
| 11 to 13 | a second request on an open connection, and four parallel requests over HTTP/1.1 and HTTP/2 | `curl --parallel` |
| 14 to 16 | the size of the ClientHello with and without the post-quantum key share, and of the certificate chain | `openssl s_client -msg` |

The script finds a curl with HTTP/3 by itself: the local one if `curl -V` lists `HTTP3`, otherwise the container (`docker compose run --rm wire curl …`). If your OpenSSL is older than 3.5 or a tool is missing, run the whole measurement in the container instead: `docker compose run --rm wire bash starter/wire.sh`.

From PowerShell 7 on Windows, `pwsh ./starter/wire.ps1` takes the same measurements from Windows itself: DNS through `Resolve-DnsName` and the Windows DNS client, HTTP through `curl.exe`, and the container for what Windows lacks (HTTP/3, and OpenSSL 3.5). Its numbers differ a little from WSL's, because WSL 2 reaches the network through a virtual switch.

### 3. Read the TLS 1.3 handshake

The end of the output lists the handshake as `openssl s_client -msg` saw it. Run it once yourself and scroll through the whole conversation:

```bash
echo | openssl s_client -connect cloudflare-quic.com:443 -servername cloudflare-quic.com -msg | less
```

```text
client -> server  ClientHello            1565 bytes   key shares for X25519MLKEM768 and X25519, SNI, ALPN h2
server -> client  ServerHello            1210 bytes   the server's share: an ML-KEM ciphertext plus X25519
server -> client  EncryptedExtensions      19 bytes   everything from here on is encrypted: ALPN h2 chosen
server -> client  Certificate            2519 bytes   the chain: cloudflare-quic.com, WE1, GTS Root R4
server -> client  CertificateVerify        80 bytes   a signature that proves the server holds the private key
server -> client  Finished                 52 bytes   a MAC over the whole handshake
client -> server  Finished                 52 bytes   sent together with the first request: one round trip in all
```

That is the 1-RTT handshake of lesson 2.4, *TLS 1.3, certificates and mTLS*: the client's first flight carries its key shares, so one round trip later both sides have the keys. Rows 14 and 15 show what the hybrid post-quantum share costs (it pushes the ClientHello past one TCP segment), and row 16 shows why the server's flight is the large one. The sizes above come from the course's run; yours may differ by a few bytes, and the chain changes when Cloudflare rotates its certificates.

### 4. Build the benchmarks and read the failing tests

```bash
cd starter/bench
sh mvnw -q -B verify
```

The build ends with `Tests run: 8, Failures: 1, Errors: 2` and names three tests: `ThreadModeTest.platformThreadPerTask`, `ThreadModeTest.virtualThreadPerTask` and `DurableWritesTest.forcedEachForcesOncePerRecord`. They are the progress check for the next step. The other five tests check the measuring harness, which is complete: `BlockingTasks` runs tasks and records the peak concurrency, the threads used and the peak OS threads, and `DurableWrites` times every write with an injected clock.

Use `sh mvnw` rather than `./mvnw`: the zip from the course page does not keep the executable bit. In PowerShell on Windows the wrapper is `.\mvnw.cmd`.

### 5. Finish the two benchmarks

Three small changes, each marked "Lab step 5" in the code. They are the lines that lesson 2.7, *Processes, threads and virtual threads* and lesson 2.9, *Memory, the page cache, disks and durability* are about:

1. In `ThreadMode.java`, return an executor that starts **one new platform thread per task**: `Executors` has a factory that takes a `ThreadFactory`, and `Thread.ofPlatform().factory()` builds one.
2. In the same file, return an executor that starts **one virtual thread per task**.
3. In `DurableWrites.java`, make every record **durable before the next write starts**. Without that line the "forced" benchmark measures the page cache twice, which is the classic way a database benchmark lies.

Run `sh mvnw -q -B verify` again. No output means all eight tests pass; `sh mvnw -B verify | grep 'Tests run:'` shows the count.

### 6. Run the benchmarks

Still in `starter/bench`, on the Linux disk (`~/sangam`, not `/mnt/c`, where the write benchmark would measure Windows' file sharing instead of the disk):

```bash
java -cp target/classes example.sangam.machine.Main | tee ../bench-output.txt
```

It takes about 15 seconds and prints rows 17 to 21. Read them against the lessons: the pool of 200 cannot beat Little's law's floor of 10,000 ÷ (200 ÷ 0.1 s) = 5 s; one platform thread per task is limited by starting OS threads; virtual threads wait together on a handful of carrier threads; and a write forced to the device costs about a thousand times a buffered one. The same command works in PowerShell, where it measures the Windows disk.

### 7. Explain every number in results.md

Open `starter/results.md` and fill in each row: your number in the **Number** column (plain, without its unit: `12.5`, `1,565`, `0`) and **one sentence** in the last column that says what the number measures and why it has that size. Name the mechanism, and compare with a neighbouring row where that helps. For example, from a laptop in Pune:

> The TCP handshake took 18 ms, one round trip from Pune to Cloudflare's data centre in Mumbai.

Hints by group:

- **DNS:** a cache answers in about a millisecond or less; a server that has to ask another costs a network round trip or more.
- **HTTP/1.1 and HTTP/2:** a new connection costs one round trip for TCP, one for TLS 1.3 and one for the request, plus the server's time, so the first byte comes after about three round trips.
- **HTTP/3:** QUIC sets up transport and TLS together, which saves one round trip; how much that matters depends on your round trip.
- **Connections:** HTTP/1.1 carries one request at a time per connection; HTTP/2 multiplexes streams on one.
- **TLS:** count the key shares and the certificates.
- **Threads:** Little's law for the pool; unmounting and carrier threads for virtual threads.
- **Writes:** the page cache against a flush to the device; group commit (lesson 2.9, *Memory, the page cache, disks and durability*) is how databases get both.

Under the table, note where you measured: the machine, Wi-Fi or a cable, the city and the data centre that answered. The model answer in `solution/results.md` comes from the course's build machine in Northern Virginia, about a millisecond from Cloudflare, so its network rows are much smaller than yours will be.

### 8. Verify

From the lab folder:

```bash
bash verify.sh | tail -4
```

In PowerShell 7:

```powershell
pwsh ./verify.ps1 | Select-Object -Last 4
```

The last line must be `PASS`. Paste it into the box under **Verify** on the lab page, where the course records it as self-checked.

## Expected output

A passing run shows the test count, a quick run of the benchmarks (fewer tasks and writes, so its numbers are smaller than step 6's), all 21 rows of your table and `PASS`. Your numbers differ from the model solution's:

```text
Build and tests: starter/bench (sh mvnw -q -B clean verify)
  Tests run: 8, Failures: 0, Errors: 0, Skipped: 0
...
Results table: starter/results.md
  ok     1  9 ms  DNS: first lookup through your resolver
...
  ok    21  2.11 ms per write  100-byte writes with a force after each (median)
Rows with a number and a one-sentence explanation: 21 of 21

PASS
```

The full expected output is in [`expected-output.txt`](expected-output.txt).

## Verify

Run `bash verify.sh` (or `pwsh ./verify.ps1`) in the lab folder. It needs Java 25, starts no containers and sends no requests to the endpoints `wire.sh` measures. It runs `sh mvnw -q -B clean verify` in `starter/bench`, runs the benchmarks once in quick mode, and reads `starter/results.md`. **PASS** means that the benchmarks compile and pass all eight tests, that their quick run prints rows 17 to 21, and that every one of the 21 rows has a plain number and an explanation of at least six words in one sentence. `bash verify.sh --solution` checks the model solution in `solution/` by the same rules.

## Done when

Done when every number in the results table is explained in one sentence: all 21 rows of `starter/results.md` hold your own number and a one-sentence explanation, the Java benchmarks build, pass their tests and run, and `verify.sh` prints `PASS`.

## If something goes wrong

### `[9]  HTTP/3: not measured`, or `--http3-only` ends in a time-out

**Cause:** No curl with HTTP/3 was found (Ubuntu's has none and the container is not built yet), or the network drops UDP port 443, which QUIC uses

**Fix:** Run `docker compose build`, then `docker compose run --rm wire sh -c 'curl -V | grep -o HTTP3'`. If that prints `HTTP3` and the request still times out, the network blocks QUIC, which is common on office and campus Wi-Fi and on some VPNs: try a phone hotspot. If QUIC stays blocked, write `0` in rows 9 and 10 and explain that UDP 443 is blocked; that is exactly the case in which browsers fall back to HTTP/2.

### `FAIL: 3 of 8 benchmark tests fail`, or the build stops with `release version 25 not supported`

**Cause:** Step 5 is not finished yet, or Maven is running on an older JDK because `JAVA_HOME` points at Java 17 or 21

**Fix:** The names of the failing tests say which change is missing. For the release error, check `java -version` and `echo $JAVA_HOME`, switch with `sdk use java 25.0.5.1-tem` (or point `JAVA_HOME` at the JDK 25 folder), and run `sh mvnw -q -B verify` again.

### `todo` next to a row, with `the explanation looks like more than one sentence` or `has 4 words, 6 needed`

**Cause:** The explanation is a fragment or two sentences, or the Number column holds words

**Fix:** Write one sentence of six words or more that names the mechanism, for example: "HTTP/1.1 carries one request at a time per connection, so four parallel requests needed four connections." Join two thoughts with a comma, "because" or "so" instead of a full stop, and keep the Number column plain (`12.5`, `1,565`).

## Clean-up

The benchmark deletes its own log file. Remove the build output, then the toolbox container's network and image:

```bash
cd ~/sangam/labs/m02-wire-and-machine
(cd starter/bench && sh mvnw -q clean)      # deletes target/
docker image rm debian:trixie-20261218-slim # optional: the 30 MB base image, if no other project uses it
docker compose down -v --rmi local
```

`docker compose run --rm` already removed each container when its command finished, so the last command clears what is left. Keep `results.md`: the phase checkpoint's live-score design leans on these numbers.

## Reflection

Which row of your table would most change the design of SangamPlay's live-score service for 5 million phones, and how?
