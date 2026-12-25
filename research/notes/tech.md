# Build-time research, Part T (tech)

Checked on **25 December 2026** (UTC) unless an entry says otherwise. Method: official pages read with `web_fetch` and `curl`; GitHub, Maven Central, Docker Hub, npm, IETF Datatracker, RFC Editor, NVD, AWS Price List and ASF JIRA read through their APIs; Cloudflare Radar read in headless Chromium (Playwright) because its pages sit behind a bot challenge. Where a claim could be run, it was run in the build sandbox: PostgreSQL 19.0, Valkey 9.2.2, HAProxy 3.4.11, Kafka 4.4.0, JDK 25.0.5.1 (Corretto, the sandbox default), Temurin 27.0.1.1+4 (downloaded to scratch and checksum-verified), H3 4.6.0, curl 8.24.0 with HTTP/3. Scratch files and raw outputs are in `/projects/sandbox/.work/research-tech/` (outside the repository).

"Secondary" marks blogs, aggregators, resellers and third-party write-ups. Everything else is the publisher's own page, repository or data.

Facts written from these notes: `src/content/facts-tech.yaml`. Versions page rows: `src/content/sources-tech.yaml`.

---

## 1. JDK, CVE-2026-114938 and the Adoptium incident

**1. Eclipse Temurin guidance for CVE-2026-114938 "java4shell"**. Eclipse Adoptium. https://adoptium.net/news/2026/11/temurin-november-2026-cspu-java4shell. Dated 18 Nov 2026 (news index). Checked 2026-12-25.
- Says: memory corruption in OpenJDK 17 and later allows unauthenticated remote code execution on x64 when the CPU supports AVX-512 VBMI. Temurin versions with the fix: 27.0.1.1+4, 25.0.5.1+2, 21.0.13.1+2, 17.0.21.1+2; JDK 11 and 8 not affected. Interim mitigation: start the JVM with `-XX:-UseBASE64Intrinsics`.
- Changes: A7 and lesson set-up pin **Temurin 25.0.5.1+2**; the JDK 27 demos use **27.0.1.1+4**. Fact `jdk25-patch`.

**2. Eclipse Temurin 8u514, 11.0.33.1, 17.0.21.1, 21.0.13.1, 25.0.5.1 and 27.0.1.1 Available**. Eclipse Adoptium. https://adoptium.net/news/2026/11/eclipse-temurin-8u514-110331-170211-210131-25051-27011-available. Dated 27 Nov 2026. Checked 2026-12-25.
- Says: the release set is out and includes the CVE-2026-114938 fix.
- Changes: confirms the guidance in entry 1 was delivered on every channel (binaries, packages, images).

**3. Release jdk-25.0.5.1+2**. adoptium/temurin25-binaries on GitHub. https://github.com/adoptium/temurin25-binaries/releases/tag/jdk-25.0.5.1%2B2. Published 2026-11-18T19:34Z. Checked 2026-12-25.
- Says: Linux x64 tarball SHA-256 `760f91b22c3efc9bd1b64ff950598231be82928cc807e30691a0e7a2995a62c0`, the same value in GitHub's asset digest, the `.sha256.txt` file and the Adoptium API. Asset uploaded by `eclipse-temurin-bot` and last updated 2026-11-18T21:05Z, five weeks before the incident in entry 5. The 27 release (temurin27-binaries, jdk-27.0.1.1+4, published 2026-11-18) downloaded here matched its published SHA-256 `005e57ee…6d107`.
- Changes: lessons tell learners to check the SHA-256 after downloading. The environment developer also checked the GPG signature against the Adoptium key (docs/ENV.md).

**4. Adoptium API responses**. Eclipse Adoptium. https://api.adoptium.net/v3/info/available_releases. n.d. Checked 2026-12-25 at 05:03 UTC and 08:20 UTC.
- Says: at 05:03 UTC a request for the latest Temurin 25 assets returned an HTML page titled "API temporarily offline", saying the API had been taken offline as a precaution while a security incident is investigated (saved in scratch; the environment developer saw the same page). At 08:20 UTC the API answered normally (HTTP 200): most recent LTS 25, most recent feature release 27, latest Temurin 25 asset `jdk-25.0.5.1+2` with the checksum in entry 3.
- Changes: tools that read the API (SDKMAN!, setup scripts) may fail during the investigation. The course links the GitHub release pages as the fallback.

**5. Potential security incident: eclipse-temurin-bot account may be compromised (issue #4634)**. adoptium/infrastructure on GitHub. https://github.com/adoptium/infrastructure/issues/4634. Opened 2026-12-24T14:40Z, still open at 08:20 UTC on 2026-12-25. Checked 2026-12-25.
- Says (reported by an outside threat-intelligence team, not by Adoptium): on 24 Dec the `eclipse-temurin-bot` account pushed workflows that tried to obtain an Azure access token and print it to the public Actions log; the four runs failed to log in. A 14:54 UTC update says secrets were exposed in other Adoptium repositories and that a second account, `adoptium-bot`, is involved; details are in a private advisory on adoptium/ci-jenkins-pipelines. An Adoptium member replied at 18:18 UTC: "Looking into this now." The report itself says this is not a vulnerability in Temurin.
- Changes: see "What the incident changes" below.

**6. Pull requests #2269, #2270, #2271**. adoptium/api.adoptium.net on GitHub. https://github.com/adoptium/api.adoptium.net/pull/2270. 24 Dec 2026. Checked 2026-12-25.
- Says: #2269 ("Add oidc probe workflow") was opened by `eclipse-temurin-bot` and closed unmerged; infrastructure PRs #4632 and #4633 by the same account were also closed unmerged. #2270 by an Adoptium maintainer, merged 22:42 UTC, restricts Azure deployments to protected `production` and `staging` environments and narrows `id-token: write`; its description says the service principal stays disabled until the federated credentials are changed.
- Changes: shows remediation in progress; nothing here touches the release binaries.

**7. Adoptium Status**. Eclipse Adoptium (Atlassian Statuspage). https://status.adoptium.net/. n.d. Checked 2026-12-25 08:21 UTC.
- Says: "Partial System Outage" banner; Website, Packages and all APIs "Operational"; TRSS (test results service) "Major Outage"; no incident posted for 11–25 Dec. The Adoptium news page has no post about the incident.
- Changes: no official statement yet. Re-check entries 4–7 before the course is published.

What the incident changes in the course (decision for A7): keep **Eclipse Temurin 25.0.5.1+2** as the recommended JDK. The binaries were published on 2026-11-18, have not changed since, and match their published checksums and signature. Add one sentence to set-up: verify the download's SHA-256 (and, for the cautious, the signature); if Adoptium's downloads or API are unavailable, use Amazon Corretto 25.0.5.1.2 or the Microsoft Build of OpenJDK 25.0.5.1 (entry 18), which carry the same fix. Oracle's jdk.java.net no longer publishes JDK 25 updates (entry 17).

**8. OpenJDK Vulnerability Advisory: 2026/11/17**. OpenJDK Vulnerability Group. https://openjdk.org/groups/vulnerability/advisories/2026-11-17. Dated 2026-11-17, last update 2026-11-23. Checked 2026-12-25.
- Says: CVE-2026-114938, component hotspot/compiler, CVSS 3.1 base 8.1 (AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H); the risk matrix marks JDK 17, 21, 25 and 27 as affected and not 8 or 11. Nine other CVEs (114939–114947) are fixed in the same release.
- Changes: fact `cve-java4shell`; the network lesson can cite the advisory as the primary source.

**9. CVE-2026-114938**. NIST National Vulnerability Database. https://nvd.nist.gov/vuln/detail/CVE-2026-114938 (read through the NVD 2.0 API). Published 2026-11-17, last modified 2026-12-21. Checked 2026-12-25.
- Says: Oracle Java SE, GraalVM for JDK and GraalVM Enterprise, component Compiler; affected Oracle versions 8u511b33-perf, 17.0.21.0.3, 21.0.13.0.3, 25.0.5.0.3, 27.0.1.0.3; CVSS 8.1 (Oracle as CNA); CWE-122 heap-based buffer overflow (CISA ADP). References include the Oracle CSPU, the Calif write-up, Red Hat, Ubuntu, Apache Shiro, Siemens advisories and a CISA alert of 17 Nov 2026. CISA's SSVC entry from disclosure day records "exploitation: none".
- Changes: confirms the CVE exists, its name and its fix level. Fact `cve-java4shell` (only because it is real).

**10. Oracle Critical Security Patch Update Advisory, November 2026**. Oracle. https://www.oracle.com/security-alerts/cspunov2026.html. Rev 2, 4 Dec 2026. Checked 2026-12-25.
- Says: the risk-matrix row matches NVD (8.1, Compiler, versions above); credits include Albert Yang, Quang Luong of Calif.io, Chainguard and Hyunwoo Kim. A text search of the December 2026 CSPU page (https://www.oracle.com/security-alerts/cspudec2026.html) finds no Java SE entries.
- Changes: Oracle's "Critical Security Patch Update" is a monthly programme between the quarterly CPUs; the lesson can name both terms correctly.

**11. Critical Patch Updates, Critical Security Patch Updates, Security Alerts and Bulletins**. Oracle. https://www.oracle.com/security-alerts/. n.d. Checked 2026-12-25.
- Says: next CPUs 19 Jan 2027, 20 Apr 2027, 20 Jul 2027, 19 Oct 2027; CSPUs on the third Tuesday of Feb, Mar, May, Jun, Aug, Sep, Nov and Dec, next 16 Feb 2027. The first CSPU was on 28 May 2026.
- Changes: the next Java 25 update (25.0.6) is expected with the 19 Jan 2027 CPU; the course must be re-checked after that date.

**12. Java4Shell: Write once, RCE everywhere** (secondary: the finder's write-up). Calif. https://calif.io/java4shell. Dated 17 Nov 2026, timeline added 19 Nov. Checked 2026-12-25.
- Says: the x86-64 Base64 decode intrinsic used by C2 computes a wrong store mask for some padded tails, so a 64-byte masked store writes past the output buffer. Affects OpenJDK 17.0.6 and later and every distribution built from it; needs an x86-64 CPU with AVX-512 VBMI (Intel Xeon Ice Lake, Sapphire Rapids, Emerald Rapids, Granite Rapids; AMD Zen 4 and later); ARM64 is not affected. Mitigations: `-XX:-UseBASE64Intrinsics`, or `-XX:UseAVX=2` on x86-64 only (ARM JVMs refuse that flag). The bug had been reported publicly in June 2026 and a fix PR was closed unmerged before Calif's October report.
- Changes: the security lesson can use this as a case of a JIT intrinsic bug reachable from any Base64 input. The build sandbox itself is a Sapphire Rapids VM with `avx512vbmi`, so it is an affected CPU class (its JDK is patched).

**13. openjdk/jdk25u tags and commit 83e90e7d76**. OpenJDK on GitHub. https://github.com/openjdk/jdk25u/commit/83e90e7d76. Commit 2026-08-03. Checked 2026-12-25.
- Says: tag `jdk-25.0.5.1-ga` (commit 2026-11-15) is the latest OpenJDK 25 update; `jdk-25.0.6+7` (2026-12-15) is the newest build of the next update. Commit 83e90e7d76, "8314323: Implement JEP 527: TLS 1.3 Hybrid Key Exchange", is in `jdk-25.0.5-ga` and `jdk-25.0.5.1-ga` but not in `jdk-25.0.4-ga` (GitHub compare API).
- Changes: **JDK 25.0.5 and later already offer X25519MLKEM768 first by default**, so the TLS lesson can show post-quantum key agreement on Java 25 and needs JDK 27 only for the other previews. Measured in entry 36.

**14. JDK 27**. OpenJDK. https://openjdk.org/projects/jdk/27/. Last update 2026-09-15. Checked 2026-12-25.
- Says: GA on 15 Sep 2026. JEPs: 523 G1 default everywhere, 527 post-quantum hybrid key exchange for TLS 1.3, 531 Lazy Constants (third preview), 532 primitive types in patterns (fifth preview), 533 Structured Concurrency (seventh preview), 534 compact object headers by default, 536 JFR in-process data redaction, 537 Vector API (twelfth incubator), 538 PEM encodings (third preview).
- Changes: fact `jdk27-ga`. Demos for a design course: Structured Concurrency (fan-out with one failure policy) and primitive patterns (`switch` on an `int` status with guards). Both were run (entry 16).

**15. JDK 28**. OpenJDK. https://openjdk.org/projects/jdk/28/. Last update 2026-12-03. Checked 2026-12-25.
- Says: Rampdown Phase One since 3 Dec 2026, feature set frozen. Schedule: RDP2 14 Jan 2027, RC 4 Feb, final RC 16 Feb, **GA 9 Mar 2027**. JEPs include 401 Value Objects (preview), 540 Simple JSON API (incubator), 542 PEM encodings (final), **543 Structured Concurrency (final)**, 544 ahead-of-time code compilation, 547 Lazy Constants (fourth preview).
- Changes: fact `jdk28-ga`. The concurrency lesson can say the JDK 27 preview API becomes final in JDK 28 "without further change" (JEP 543).

**16. JEP pages and a JDK 27 run**. OpenJDK. https://openjdk.org/jeps/533 (and 527, 531, 532, 543). Checked 2026-12-25.
- Says: JEP 527, 531, 532, 533 Closed/Delivered in 27; 543 Integrated in 28 and finalises the API "without further change"; 532 re-previews unchanged. JEP 533 adds a third type parameter for the exception thrown by `join()`, a new `open(UnaryOperator)` and joiners that make `join()` throw `ExecutionException`. `javap` on 27.0.1.1 shows `StructuredTaskScope<T, Void, ExecutionException> open()`; on 25.0.5.1 it is `StructuredTaskScope<T, Void> open()` and `join()` throws only `InterruptedException`.
- Run: a 30-line `Fanout.java` (two subtasks sleeping 80 ms and 120 ms, plus a primitive-pattern `switch`) printed `Quote[fare=…, seats=…] in 130 ms`, `OK, server error 503, other 302` and `does not fit in int; fits 42` with `java --enable-preview --source 27` on Temurin 27.0.1.1+4. The same file also runs on JDK 25 with `--source 25`.
- Changes: demo code must catch or declare `ExecutionException` from `join()` on 27 and 28; code written for the JDK 25 preview may not compile there.

**17. jdk.java.net (25, 27, 28)**. Oracle. https://jdk.java.net/27/. n.d. Checked 2026-12-25.
- Says: "JDK 25 has been superseded"; OpenJDK GPL builds are offered for 27.0.1.1 GA and 28 early access (build 29, 2026-12-17).
- Changes: "Oracle OpenJDK builds" are not an option for Java 25 LTS updates; the alternatives list in A7 drops them for Java 25.

**18. Amazon Corretto 25 and Microsoft Build of OpenJDK**. Amazon (GitHub corretto/corretto-25) and Microsoft Learn. https://github.com/corretto/corretto-25/releases and https://learn.microsoft.com/en-us/java/openjdk/download. Corretto 25.0.5.1.2 released 2026-11-17; Microsoft page dated 2026-11-27. Checked 2026-12-25.
- Says: Corretto 25.0.5.1.2's CHANGELOG lists CVE-2026-114938; Microsoft offers 25.0.5.1.
- Changes: the two fallback JDKs for A7.

**19. SDKMAN! Java candidates**. SDKMAN!. https://api.sdkman.io/2/candidates/java/linuxx64/versions/list?installed=. n.d. Checked 2026-12-25.
- Says: identifiers `25.0.5.1+2-tem` (also the default Java candidate), `25.0.5.1.2-amzn`, `25.0.5.1+1-ms`, `25.0.5.1-oracle`, `27.0.1.1+4-tem`.
- Changes: set-up command `sdk install java 25.0.5.1+2-tem`; JDK 27 for demos `sdk install java 27.0.1.1+4-tem`.

**20. eclipse-temurin image tags**. Docker Hub. https://hub.docker.com/_/eclipse-temurin. Checked 2026-12-25.
- Says: `25-jdk` = `25.0.5.1_2-jdk` (pushed 2026-12-11); `25-jre-alpine` contains `JAVA_VERSION=jdk-25.0.5.1+2` (built 2026-11-20); `27.0.1.1_4-jdk` exists.
- Changes: lab Dockerfiles can use `eclipse-temurin:25.0.5.1_2-jdk` or the moving `25-jdk` tag.

## 2. Latency table (A12.3)

**21. Measurements in the build sandbox** (own measurement; method and output in the section "Measurements in the build sandbox" below). Intel Xeon Platinum 8488C (Sapphire Rapids) VM on AWS EC2 (KVM, 4 cores, 8 threads), measured core clock about 3.4 GHz. Run 2026-12-25.
- Says: L1 hit 1.4 ns (about 5 cycles); L2 hit 4.3 ns at 256 KiB (about 15 cycles); last-level cache about 35 ns at 8 MiB; DRAM 129 ns with 2 MiB pages and 178 ns with 4 KiB pages at a 1 GiB working set (TLB misses add the difference); branch mispredict about 6.7 ns (about 23 cycles); uncontended `pthread_mutex_lock` plus unlock 6.6 ns; compressing 1 KiB of JSON-like text: LZ4 1.10.0 0.36 µs, zlib level 1 5.7 µs, zlib level 6 7.6 µs.
- Changes: the latency table uses these as "2026 server CPU" rows, labelled "measured on one cloud VM". The classic 2012 table's 100 ns DRAM and 25 ns mutex are out of date in opposite directions. Facts `lat-l1`, `lat-l2`, `lat-branch-mispredict`, `lat-mutex`, `lat-dram`, `lat-compress-1k`.

**22. Micron 7600 NVMe SSD product brief**. Micron. https://www.micron.com/content/dam/micron/global/public/products/storage/ssds/data-center/7600/7600-nvme-ssd-product-brief.pdf. Rev. B 07/2026. Checked 2026-12-25.
- Says: PCIe Gen5 mainstream data-centre SSD; sequential read 12,000 MB/s for every capacity; 4 KB random read latency 55 µs typical and write 15 µs (fio, QD1, median); random read up to 2.1 million IOPS.
- Changes: `lat-nvme-4k` = 55 µs. `lat-ssd-seq-1mb` = 1 MB ÷ 12 GB/s ≈ 83 µs of transfer time (computed, excluding the first-byte latency).

**23. Ultrastar DC HC590 data sheet**. Western Digital. https://documents.westerndigital.com/content/dam/doc-library/en_us/assets/public/western-digital/product/data-center-drives/ultrastar-dc-hc500-series/data-sheet-ultrastar-dc-hc590.pdf. October 2024. Checked 2026-12-25.
- Says: 7,200 RPM, average latency 4.16 ms (half a rotation), sustained transfer up to 302 MB/s. No seek time is listed; the HC530 (2020), HC550 (2023), HC560 (2021) and HC580 (2024) data sheets in the same library list none either.
- Changes: `lat-hdd-rotation` = 4.16 ms (primary).

**24. Ultrastar DC HC530 listing** (secondary: reseller copy of the specification). ServerSupply. https://www.serversupply.com/HARD%20DRIVES/SAS-12GBPS/14TB-7200RPM/WESTERN%20DIGITAL/0F31000_313347.htm. n.d. Checked 2026-12-25 (search snippet).
- Says: seek time (read, typical) 7.7 ms; average latency 4.16 ms.
- Changes: `lat-hdd-seek` = 7.7 ms, marked secondary; a random 4 KB read on a 7,200 RPM drive ≈ 7.7 + 4.16 ≈ 12 ms.

**25. Fsync Performance on Storage Devices** (secondary; 2018 hardware). Percona blog. https://www.percona.com/blog/fsync-performance-storage-devices/. February 2018. Checked 2026-12-25.
- Says (1,000 synchronous 512-byte writes, each followed by `fsync`): 7,200 RPM HDDs 17–25 ms; consumer NVMe 3.8–9.6 ms (Samsung 960 PRO 3.8 ms); an enterprise NVMe with power-loss protection (Intel P3700) 0.14 ms; a RAID controller with a battery-backed cache 0.04 ms. Only drives with capacitors can acknowledge a flush from their write cache safely; a cheap drive that is "too fast" may be ignoring flushes.
- Changes: `lat-fsync-nvme` ≈ 0.14 ms (with PLP) and `lat-fsync-nvme-noplp` ≈ 3.8 ms, both labelled "order of magnitude, 2018 measurements". No vendor publishes fsync latency (the Micron brief does not mention power-loss protection), so nothing newer and primary was found.

**26. `pg_test_fsync` in the build sandbox** (own measurement). PostgreSQL 19.0 `pg_test_fsync -s 3` on `/projects/sandbox` (XFS on a loop device backed by an Amazon EBS volume; the NVMe device reports "Amazon Elastic Block Store", write cache "write through"). Run 2026-12-25.
- Says: one 8 kB write + `fdatasync` 1,399 µs (715 per second), + `fsync` 1,573 µs, `open_datasync` 1,298 µs; an unsynchronised 8 kB write 1 µs.
- Changes: `lat-fsync-ebs` ≈ 1.4 ms, a cloud block-storage data point for the `fsync` lesson (must-include question 7) and the reason group commit matters.

**27. Improving Performance and Reducing Cost Using Availability Zone Affinity**. AWS Architecture Blog. https://aws.amazon.com/blogs/architecture/improving-performance-and-reducing-cost-using-availability-zone-affinity/. 2021, updated April 2025. Checked 2026-12-25.
- Says: AZs in a Region are within 100 km and usually give single-digit-millisecond round trips; two instances in one AZ are typically below 1 ms with enhanced networking. Its worked example uses 300 µs p50 for intra-AZ (pings between t4g.small instances in us-east-1, us-west-2 and eu-west-1, no guarantee) and assumes 1.5 ms p50 (1 ms minimum) per AZ crossing.
- Changes: `lat-same-zone-rtt` ≈ 0.3 ms (AWS's measured figure) and `lat-cross-zone-rtt` ≈ 1.5 ms (AWS's example value, bounded by entry 28).

**28. What Are Azure Availability Zones?**. Microsoft Learn. https://learn.microsoft.com/en-us/azure/reliability/availability-zones-overview. Updated 2026-12-08. Checked 2026-12-25.
- Says: zones are usually within 100 km of each other; Microsoft aims for inter-zone round trips below about 2 ms, enough for synchronous replication across zones. It also lists "India South Central" among regions with zones.
- Changes: upper bound for `lat-cross-zone-rtt`; supports the "synchronous replication across zones, asynchronous across regions" rule in M4.

**29. CloudPing inter-region latency API**. CloudPing.co (independent site; Lambda functions in every AWS Region time TCP connections to AWS service endpoints in the other Regions every 6 hours, per its README). https://www.cloudping.co/api/latencies?percentile=p_50&timeframe=1M. Rolling 30 days to 2026-12-25. Checked 2026-12-25.
- Says (p50 / p90, ms): Mumbai `ap-south-1` → Hyderabad `ap-south-2` 13.5 / 14.2; Mumbai → Frankfurt `eu-central-1` 127.7 / 133.5; Mumbai → London 113.9; Mumbai → Ireland 122.9; within Mumbai 1.47 / 1.92 (Lambda to a regional endpoint, not instance to instance). AWS has no Region in the Netherlands.
- Changes: `lat-mum-hyd-rtt` = 13.5 ms and `lat-mum-fra-rtt` = 127.7 ms.

**30. Azure network round-trip latency statistics**. Microsoft Learn. https://learn.microsoft.com/en-us/azure/networking/azure-network-latency. Data for the 30 days ending 30 Jul 2026, page updated 2026-08-20. Checked 2026-12-25.
- Says (P50, ms, source region → destination): Central India (Pune) → West Europe (Netherlands) 139 and → Germany West Central (Frankfurt) 140; the reverse directions are 140 and 139. South India (Chennai) → West Europe 152; Central India → South India 20; Jio India West → Central India 29. The table has no Mumbai or Hyderabad region.
- Changes: `lat-mum-ams-rtt` = 139 ms (Pune is about 120 km from Mumbai), the only cloud backbone figure with an Amsterdam end.

**31. Ping times Mumbai → Hyderabad, Frankfurt, Amsterdam** (secondary: measurement site, public-internet hosts). WonderNetwork. https://wondernetwork.com/pings/Mumbai/Amsterdam (and /Frankfurt, /Hyderabad). Hourly runs of 30 pings, 11–25 Dec 2026. Checked 2026-12-25.
- Says (median of 336 hourly averages; latest run in brackets): Hyderabad 15.4 ms (14.3), Frankfurt 157.8 ms (137.9), Amsterdam 130.3 ms (118.2).
- Changes: notes only. Public-internet paths between hosting providers differ from the cloud figures in both directions (Frankfurt 30 ms slower than AWS's, Amsterdam 9 ms faster than Azure's from Pune) and changed by up to 20 ms during the fortnight; the lesson can use this to show that the route, not the distance, sets a round trip.

## 3. Cloudflare Radar and curl with HTTP/3 (A12.4)

**32. Adoption & Usage, worldwide**. Cloudflare Radar. https://radar.cloudflare.com/adoption-and-usage?dateRange=28d. Rolling 28 days, 2026-11-27 08:00 UTC to 2026-12-25 07:00 UTC. Checked 2026-12-25 (chart data captured in Chromium; the Radar API needs a token and plain `curl` gets a bot challenge).
- Says, HTTP version share of requests (Radar groups 1.0 and 1.1 as "HTTP/1.x"): human traffic (Radar's default view) HTTP/2 58.6%, HTTP/3 33.3%, HTTP/1.x 8.1%; all traffic HTTP/2 51.7%, HTTP/1.x 26.9%, HTTP/3 21.4%. Last 7 days, human: 58.9 / 33.4 / 7.7. Secure-protocol share, human: TLS 1.3 63.8%, QUIC 33.5%, TLS 1.2 2.7%; all traffic: 73.0 / 22.3 / 4.7. HTTPS 99.5% of requests; IPv6 42.2%.
- Changes: lesson 2.3 uses the human-traffic split (facts `radar-http3-share`, `radar-http2-share`, `radar-http1-share`) and explains that bots keep HTTP/1.x high in the all-traffic view.

**33. Post-Quantum Encryption, worldwide**. Cloudflare Radar. https://radar.cloudflare.com/post-quantum?dateRange=28d. Same 28 days. Checked 2026-12-25.
- Says: HTTPS requests using post-quantum key agreement: human traffic 73.2%, all traffic 66.7%; 7 days, human 73.4%. Scanned origin servers supporting X25519MLKEM768: 31.5% (7 days to 2026-12-24).
- Changes: lesson 2.4 uses 73.2% (fact `radar-pq-share`) and the 31.5% origin figure (fact `radar-pq-origin-share`) to show that browsers moved first and servers lag.

**34. 2026 Year in Review**. Cloudflare Radar and Cloudflare blog. https://radar.cloudflare.com/year-in-review/2026 and https://blog.cloudflare.com/radar-2026-year-in-review/. 16 Dec 2026. Checked 2026-12-25.
- Says: post-quantum share of human HTTPS requests rose from about 60% to nearly 73% over 2026 (weekly data: 59.36% in the week of 5 Jan, 72.68% in the week of 30 Nov), using the hybrid X25519MLKEM768 key agreement. Bots sent about three in five HTML requests in 2026 (confirms the prompt's source 29). The 2026 review has no HTTP-version section.
- Changes: a dated trend line for lesson 2.4; the bot share can back the Tatkal bot-defence deep dive.

**35. 2025 Year in Review** (for comparison). Cloudflare blog. https://blog.cloudflare.com/radar-2025-year-in-review/. 15 Dec 2025. Checked 2026-12-25 (saved copy).
- Says: in 2025, 50% of requests to Cloudflare used HTTP/2, 29% HTTP/1.x and 21% HTTP/3.
- Changes: with entry 32, shows the all-traffic split barely moved in a year (HTTP/3 21% → 21.4%).

**36. Key exchange seen by Cloudflare's trace endpoint** (own test). https://cloudflare.com/cdn-cgi/trace. Run 2026-12-25.
- Says: `curl-h3` 8.24.0 (OpenSSL 3.5.10) → `http=http/3`, `kex=X25519MLKEM768`; the sandbox's Amazon Linux curl 8.21.0 (OpenSSL 3.5.8) → `http/2`, `kex=X25519`; `HttpClient` on Temurin 25.0.5.1+2 (JRE downloaded to scratch, SHA-256 matched), Corretto 25.0.5.1.2 and Temurin 27.0.1.1+4 → `kex=X25519MLKEM768`, with default named groups starting `[X25519MLKEM768, x25519, secp256r1, …]`.
- Changes: a runnable "which key exchange did I get?" step for lesson 2.4 on Java 25; the same OpenSSL major can negotiate classical or hybrid depending on the distribution's defaults.

**37. curl and libcurl4t64 in resolute**. Ubuntu Packages. https://packages.ubuntu.com/resolute/curl, https://packages.ubuntu.com/resolute-updates/libcurl4t64 and https://changelogs.ubuntu.com/changelogs/pool/main/c/curl/curl_8.18.0-1ubuntu2.8/changelog. Checked 2026-12-25.
- Says: Ubuntu 26.04 LTS ships curl 8.18.0-1ubuntu2.8; libcurl4t64 depends on libnghttp2 but on neither libnghttp3 nor libngtcp2. The changelog keeps the Ubuntu change "drop nghttp3 and ngtcp2 dependencies in universe" (8.18.0-1ubuntu1, 14 Jan 2026), because curl is in main and those libraries are in universe.
- Changes: the current Ubuntu LTS `curl` has **no `--http3`** (checked from package dependencies; the binary was not run here).

**38. Ubuntu releases and the WSL distribution list**. Canonical and Microsoft. https://changelogs.ubuntu.com/meta-release-lts and https://raw.githubusercontent.com/microsoft/WSL/master/distributions/DistributionInfo.json. Checked 2026-12-25.
- Says: current LTS is 26.04.1 LTS "Resolute Raccoon" (26.04 released 23 Apr 2026). WSL offers `Ubuntu-26.04` (26.04.1 image), and the plain `Ubuntu` entry now installs 26.04.1.
- Changes: A7 set-up says `wsl --install -d Ubuntu-26.04`.

**39. curl-container and curlimages/curl**. curl project (GitHub curl/curl-container) and Docker Hub. https://github.com/curl/curl-container/blob/main/Makefile. Image 8.24.0 pushed 2026-12-09. Checked 2026-12-25.
- Says: the image build uses `--with-openssl --with-libssh2 --with-nghttp2 --with-gssapi`; no ngtcp2, nghttp3 or OpenSSL QUIC.
- Changes: `curlimages/curl` cannot be the HTTP/3 image (as docs/ENV.md also found).

**40. curl and libcurl4t64 in trixie**. Debian (packages.debian.org, deb.debian.org, salsa.debian.org). https://packages.debian.org/trixie/libcurl4t64. Version 8.14.1-2+deb13u7. Checked 2026-12-25.
- Says: libcurl4t64 (OpenSSL flavour) depends on libnghttp3-9; `debian/rules` configures it with `--with-openssl-quic --with-nghttp3`; the changelog entry 8.12.1-1 reads "Build OpenSSL with HTTP3 support". The downloaded `libcurl.so.4.8.0` links `libnghttp3.so.9` and calls `OSSL_QUIC_client_method`. `debian:trixie-slim` exists on Docker Hub (updated 2026-12-20).
- Changes: **the course's HTTP/3 container: `debian:trixie-slim` with `apt-get install -y curl`** (curl 8.14.1, HTTP/3 through OpenSSL's QUIC stack). Not executed here (no Docker); marked "Illustrative (not run)" until a laptop run is recorded.

**41. HTTP3.md at curl 8.14.1, and curl releases**. curl project. https://github.com/curl/curl/blob/curl-8_14_1/docs/HTTP3.md and https://github.com/curl/curl/releases. Checked 2026-12-25.
- Says: curl 8.14.1 still calls HTTP/3 support experimental, including the OpenSSL QUIC back end. Latest curl is 8.24.0 (2026-12-09).
- Changes: the lab says Debian's build enables an experimental curl feature; `--http3-only` makes a failure visible instead of silently falling back.

**42. curl formula**. Homebrew. https://formulae.brew.sh/api/formula/curl.json. Checked 2026-12-25.
- Says: curl 8.24.0, keg-only, depends on libngtcp2, libnghttp3 and openssl@4.
- Changes: on macOS, Homebrew's curl (`$(brew --prefix curl)/bin/curl`) should do HTTP/3 without a container (dependency check only, not run); A7's "macOS: HTTP/3 needs the container image" can be relaxed.

## 4. PostgreSQL 19 (A12.6)

**43. Versioning Policy**. PostgreSQL Global Development Group. https://www.postgresql.org/support/versioning/. Checked 2026-12-25.
- Says: 19 current minor **19.0**, first release 19 Nov 2026, final release 19 Nov 2031; 18.7, 17.12, 16.16, 15.20 supported; 14 reached end of life on 12 Nov 2026.
- Changes: labs pin `postgres:19.0` (docs/ENV.md has the image tags).

**44. Release 19**. PostgreSQL documentation, Appendix E.1. https://www.postgresql.org/docs/19/release-19.html. Release date 2026-11-19. Checked 2026-12-25.
- Says: `REPACK` replaces VACUUM FULL and CLUSTER (both kept for compatibility); `REPACK (CONCURRENTLY)` rebuilds without an access-exclusive lock for most of the run (new setting `max_repack_replication_slots`); a `WAIT` command lets standbys wait until an LSN is written, flushed or replayed ("read-your-writes" on standbys); `INSERT … ON CONFLICT DO SELECT … RETURNING` returns conflicting rows, optionally locked; `EXPLAIN ANALYZE` gains an `IO` option; `log_lock_waits` is on by default; new view `pg_stat_progress_repack`.
- Changes: lessons 4.3 and 4.5 and the M8 lab can use these features as named.

**45. SQL commands: WAIT FOR, INSERT, REPACK, EXPLAIN**. PostgreSQL 19 documentation. https://www.postgresql.org/docs/19/sql-wait.html, https://www.postgresql.org/docs/19/sql-insert.html, https://www.postgresql.org/docs/19/sql-repack.html, https://www.postgresql.org/docs/19/sql-explain.html. Checked 2026-12-25 (all return HTTP 200).
- Says:
  - `WAIT FOR LSN 'lsn' [ WITH ( MODE '{ standby_replay | standby_write | standby_flush | primary_flush }', TIMEOUT 'timeout', NO_THROW ) ]`; returns a `status` column (`success`, `timeout`, `not in recovery`); default mode `standby_replay`; must run at top level without holding a snapshot.
  - `ON CONFLICT conflict_target DO SELECT [ FOR { UPDATE | NO KEY UPDATE | SHARE | KEY SHARE } ] [ WHERE condition ]`; a `RETURNING` clause and a conflict target are required; the docs call it an idempotent insert-or-get.
  - `REPACK [ ( option [, …] ) ] [ table_name [ ( column_name [, …] ) ] [ USING INDEX [ index_name ] ] ]` and `REPACK [ ( option [, …] ) ] USING INDEX`, where an option is `VERBOSE`, `ANALYZE` or `CONCURRENTLY`, each with an optional boolean. Without `CONCURRENTLY` it takes ACCESS EXCLUSIVE; with it, SHARE UPDATE EXCLUSIVE plus logical decoding, and ACCESS EXCLUSIVE only for the final swap; `CONCURRENTLY` needs a named table with a primary key or an index-based replica identity.
  - `EXPLAIN`: buffer usage is included by default whenever `ANALYZE` is used (unchanged since 18); new `IO` option, default off, `ANALYZE` only.
- Changes: copyable syntax for lessons; outputs in entry 46.

**46. Runs on PostgreSQL 19.0** (own; `tools/sandbox/with-services.sh postgres -- psql -f …`). Run 2026-12-25.
- On a primary, `WAIT FOR LSN '<current lsn>';` fails with `ERROR: recovery is not in progress` and the hint that standby_replay waits only work during recovery; `WITH (TIMEOUT '100ms', NO_THROW)` returns `status = not in recovery`; `WITH (MODE 'primary_flush', TIMEOUT '1s')` returns `success`.
- `INSERT … ON CONFLICT (seat) DO SELECT RETURNING *` returns the existing row (Kavya's hold) for Arjun's conflicting insert; the command tag says `INSERT 0 1` in both cases, because it counts returned rows. Without `RETURNING`: `ERROR: ON CONFLICT DO SELECT requires a RETURNING clause`; without a target: `… requires inference specification or constraint name`. `RETURNING (old.key IS NULL) AS inserted, new.payment_id` tells a fresh insert (`t`) from a replay (`f`); `xmax = 0` does not (it was true for the selected row).
- `REPACK t` shrank a half-deleted table from 752 kB to 376 kB; `REPACK (VERBOSE) t USING INDEX t_pkey`, `REPACK (CONCURRENTLY) t`, `VACUUM FULL t` and `CLUSTER t USING t_pkey` all ran; `REPACK (CONCURRENTLY)` on a table without a primary key failed with `Relation "nopk" has no identity index`.
- `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)` printed `Buffers: shared hit=47` lines without asking for `BUFFERS`; adding `IO` printed `Prefetch: avg=1.00 max=1 capacity=43`. Defaults from `pg_settings`: `jit` off, `log_lock_waits` on, `io_method` worker, `wal_level` replica (boot values).
- Reverted syntax fails: `GROUP BY ALL`, `ALTER TABLE … MERGE PARTITIONS`, `UPDATE … FOR PORTION OF`, `GRAPH_TABLE (…)` all give `syntax error`.
- Changes: the M8 idempotency lab can use `ON CONFLICT DO SELECT … RETURNING (old.key IS NULL) AS inserted`; the read-your-writes lesson must say that `WAIT FOR LSN` runs on the standby, and on a primary only with `MODE 'primary_flush'`.

**47. Reverts in REL_19_STABLE**. postgres/postgres on GitHub. https://github.com/postgres/postgres/commit/2b9e1aff4d. Checked 2026-12-25 (each commit is an ancestor of tag `REL_19_0`, per the compare API).
- Says: features announced or committed for 19 and reverted before release: logical-replication database-specific snapshots (24 May), fast defaults for domains with constraints (8 Jun), non-text `pg_dumpall` formats (18 Jun, 7ca548f23a), `GROUP BY ALL` (17 Jul, 372b8d1adb), `ALTER TABLE … MERGE/SPLIT PARTITION(S)` (27 Aug, 3e8bcc8644), SQL/PGQ property graph queries (7 Sep, 2b9e1aff4d), more object types in `CREATE SCHEMA` (11 Sep, 3c5d28ba64), `pg_get_role_ddl()`/`pg_get_tablespace_ddl()`/`pg_get_database_ddl()` (13 Sep, db169985c1), `UPDATE/DELETE … FOR PORTION OF` (15 Sep, a9d2f72824), online data-checksum changes (16 Sep, c05d5ce123), the libpq `servicefile` option (18 Oct, cbe71bac54). Tags: `REL_19_BETA1` 2026-06-01, `REL_19_RC1` 2026-10-12, `REL_19_0` 2026-11-16 (commit dates).
- Changes: no lesson may use these; the secondary source in the prompt's list (Computing for Geeks) named only SQL/PGQ and MERGE/SPLIT.

## 5. Valkey and Redis (A12.7)

**48. Valkey releases and licence**. valkey-io/valkey on GitHub. https://github.com/valkey-io/valkey/releases/tag/9.2.2. 9.2.2 published 2026-12-09. Checked 2026-12-25.
- Says: 9.2.2 is the latest (a security release, published the same day as 9.1.5, 9.0.9, 8.1.13, 8.0.14 and 7.2.17); 9.2.0 came out on 2026-11-19. Licence BSD-3-Clause (`COPYING`).
- Changes: labs pin `valkey/valkey:9.2.2`.

**49. Valkey 9.2.2 command and config sources**. valkey-io/valkey. https://github.com/valkey-io/valkey/blob/9.2.2/src/commands/set.json (and `delifeq.json`, `delex.json`, `src/config.c`). Checked 2026-12-25.
- Says: `SET key value [NX | XX | IFEQ comparison-value | IFNE comparison-value] [GET] [EX s | PX ms | EXAT | PXAT | KEEPTTL]`; IFEQ since 8.1.0, IFNE since 9.2.0; `DELIFEQ key value` since 9.0.0; `DELEX key IFEQ|IFNE value` since 9.2.0. Eviction policies: `volatile-lru`, `volatile-lfu`, `volatile-random`, `volatile-ttl`, `allkeys-lru`, `allkeys-lfu`, `allkeys-random`, `noeviction`.
- Changes: the seat-hold pattern uses `SET hold:seat-12 buyer-7 NX PX 5000`, renewal `SET … IFEQ buyer-7 PX …` and safe release `DELIFEQ hold:seat-12 buyer-7` with no Lua script.

**50. Valkey 9.2.2 runs** (own; `with-services.sh valkey`). Run 2026-12-25.
- `SET hold:seat-12 buyer-7 NX PX 5000` → `OK`; the same with buyer-9 → nil; `PTTL` → 4995. `SET … buyer-7 IFEQ buyer-7 PX 8000 GET` → `buyer-7` (renewed); `IFEQ buyer-x GET` → `buyer-7`, value unchanged; `IFNE buyer-7` → nil; `IFNE buyer-x GET` → `buyer-7` and the value became buyer-9. `DELIFEQ` with the wrong value → 0, the right one → 1. `DELEX lock:a IFNE owner-1` → 0, `IFEQ owner-1` → 1. `CONFIG SET maxmemory-policy` accepted the eight names above and rejected `allkeys-lrm` and `volatile-lrm`. `INFO` reports `valkey_version:9.2.2` and, for compatibility, `redis_version:7.2.4`.
- Changes: these outputs can be shown as real output in lesson 3.4 and the P2 hold design.

**51. Redis releases, licence and sources**. redis/redis on GitHub. https://github.com/redis/redis/releases/tag/8.12.2 and https://github.com/redis/redis/blob/8.12.2/LICENSE.txt. 8.12.2 published 2026-12-08. Checked 2026-12-25.
- Says: latest 8.12.2 (security release alongside 8.10.5, 8.8.6, 8.6.10, 8.4.10, 8.2.13); 8.12.0 on 2026-11-22. From Redis 8 the code is offered under RSALv2, SSPLv1 or AGPLv3, at the user's choice; 7.2 and earlier stay BSD-3-Clause. `SET` gained `IFEQ`, `IFNE`, `IFDEQ digest` and `IFDNE digest` in 8.4.0; `DELEX` exists since 8.4.0. `config.c` lists ten eviction policies: the eight above plus `volatile-lrm` and `allkeys-lrm`.
- Changes: the Redis tab names AGPLv3 as the open-source option and notes the extra policies and digest conditions.

**52. Key eviction**. Redis documentation. https://redis.io/docs/latest/develop/reference/eviction/. n.d. Checked 2026-12-25.
- Says: least-recently-modified (LRM) policies exist since Redis 8.6 and update the timestamp on writes only; since 8.12 `BLESS SET key NO-EVICT` protects single keys, and writes fail only past 1.25 × `maxmemory` when protected keys block eviction.
- Changes: one "Redis differs here" box in lesson 3.4; Valkey has neither.

## 6. HAProxy, k6, Toxiproxy (A12.8)

**53. HAProxy branches**. HAProxy project. https://www.haproxy.org/. Checked 2026-12-25.
- Says: **3.4 is the newest LTS** (released 2026-06-03, maintained until 2031-Q2), latest **3.4.11 (2026-12-23)**; 3.5.2 is the latest stable non-LTS; 3.2 LTS is at 3.2.31; 3.6 is in development.
- Changes: labs pin HAProxy 3.4. Docker Hub has `haproxy:3.4.10` (2026-12-19) as its newest 3.4 tag (entry 56).

**54. HAProxy 3.4 Configuration Manual and Management Guide**. HAProxy project. https://docs.haproxy.org/3.4/configuration.html and https://docs.haproxy.org/3.4/management.html. Checked 2026-12-25 (text copies saved on 2026-12-25).
- Says: `option httpchk`; `http-check send [meth <method>] [uri <uri>] [ver <version>] [hdr <name> <fmt>]*`; `http-check expect [min-recv <int>] [comment <msg>] … <match> <pattern>`; `default-server` with `inter`, `fall`, `rise`; `balance` algorithms `roundrobin`, `static-rr`, `leastconn`, `first`, `hash`, `source`, `uri`, `url_param`, `hdr(<name>)`, `random` and `random(<draws>)` (power of two choices with 2 draws), `rdp-cookie`, `log-hash`, `sticky`. Runtime API: `set server <backend>/<server> state [ ready | drain | maint ]` ("drain" removes the server from load balancing but keeps checks); `set server <backend>/<server> weight <weight>[%]` = `set weight`.
- Changes: the M3 lab's config and runtime commands as written in entry 55.

**55. HAProxy 3.4.11 run** (own: two Python back ends, `haproxy -dR`, admin socket). Run 2026-12-25.
- Config: `option httpchk` + `http-check send meth GET uri /health ver HTTP/1.1 hdr Host sangam.example` + `http-check expect status 200` + `default-server inter 1s fall 3 rise 2`, `balance roundrobin`.
- Results: 6 requests → 3 to each server. After `set server app/app1 state drain` all 6 went to app2 and `show servers state` showed app1 admin state 8 (drain). After `state ready` and `set weight app/app2 0` all 6 went to app1; `get weight app/app2` → `0 (initial 1)`. After app2's process was killed, `show servers state` 4.5 s later showed it down (op state 0; `fall 3` at `inter 1s` needs three failed checks), and every request still returned 200. HAProxy warned about running as root without `chroot`, suggesting `chroot auto`.
- Changes: the lab's "drain, deploy, ready" sequence and its expected output.

**56. haproxy image tags**. Docker Hub. https://hub.docker.com/_/haproxy. Checked 2026-12-25.
- Says: newest 3.4 tags `3.4.10`, `3.4.10-alpine` (2026-12-19/20); `3.4` and `3.4-alpine` point at 3.4.10.
- Changes: the Compose file uses `haproxy:3.4` or `haproxy:3.4.10` until 3.4.11 appears.

**57. k6 and Toxiproxy releases**. grafana/k6 and Shopify/toxiproxy on GitHub. https://github.com/grafana/k6/releases/tag/v2.4.0 and https://github.com/Shopify/toxiproxy/releases/tag/v2.13.0. Checked 2026-12-25.
- Says: k6 **v2.4.0** (2026-11-12) is the current major line, with v1.8.3 (2026-11-13) as a maintenance release; Toxiproxy **v2.13.0** (2026-10-14).
- Changes: labs pin `grafana/k6:2.4.0` and `ghcr.io/shopify/toxiproxy:2.13.0` (as docs/ENV.md).

## 7. h3-java (A12.9)

**58. com.uber:h3 and the H3 releases**. Maven Central and uber/h3-java, uber/h3 on GitHub. https://repo1.maven.org/maven2/com/uber/h3/4.6.0/ and https://github.com/uber/h3-java/releases/tag/v4.6.0. h3-java 4.6.0 published 2026-12-21; H3 core 4.6.0 on 2026-11-18. Checked 2026-12-25.
- Says: coordinates `com.uber:h3:4.6.0` (jar SHA-1 `ceb7c0f4…01e0`, matching Central's `.sha1`).
- Changes: M6 lab dependency.

**59. Tables of cell statistics across resolutions**. H3 documentation. https://h3geo.org/docs/core-library/restable/. n.d. Checked 2026-12-25.
- Says (average hexagon edge, average hexagon area): res 7 1.406 km, 5.161 km²; res 8 0.531 km, 0.737 km²; res 9 0.201 km, 0.105 km²; res 10 0.0759 km, 0.0150 km².
- Changes: the "stores near me" walkthrough picks resolution 9 (about 200 m edges) for nearby search.

**60. H3 4.6.0 run** (own; `javac`/`java` with the jar, JDK 25). Run 2026-12-25.
- Methods that compiled and ran on `H3Core`: `latLngToCell(lat, lng, res)`, `latLngToCellAddress`, `cellToLatLng`, `gridDisk(cell, k)`, `gridDistance(a, b)`, `getHexagonEdgeLengthAvg(res, LengthUnit.km)`, `getHexagonAreaAvg(res, AreaUnit.km2)`. Koramangala (12.9352, 77.6245) at res 9 → `89618925c4bffff`; `gridDisk(k=1)` → 7 cells; `gridDistance` to an MG Road cell → 15. The averages printed match entry 59 to six places.
- Changes: lesson 6.4 can show this as real output; Java 25 needs `--enable-native-access=ALL-UNNAMED` to avoid the native-access warning (as the pom template already sets).

## 8. Standards (A12.10)

**61. RFC metadata**. RFC Editor. https://www.rfc-editor.org/rfc/rfc9562.json (and 9000, 9114, 8446, 9846, 9110, 10024, 9954). Checked 2026-12-25.
- Says: RFC 9562 UUIDs, Proposed Standard, May 2024, obsoletes RFC 4122 (UUIDv7 defined here). RFC 9000 QUIC (May 2021) and RFC 9114 HTTP/3 (June 2022), both Proposed Standard, not obsoleted. **RFC 8446 is obsoleted by RFC 9846** (TLS 1.3, Proposed Standard, July 2026, from draft-ietf-tls-rfc8446bis-14; it also obsoletes RFC 5077, 5246, 6961, 7627 and 8422). RFC 9110 HTTP Semantics is an Internet Standard (June 2022). RFC 10024 (Aug 2026, Proposed Standard) defines the PQ/T hybrid groups X25519MLKEM768, SecP256r1MLKEM768 and SecP384r1MLKEM1024 for TLS 1.3; RFC 9954 (July 2026, Informational) describes hybrid key exchange in TLS 1.3.
- Changes: lesson 2.4 and the M2 references cite RFC 9846 for TLS 1.3 and RFC 10024 for the hybrid groups.

**62. RateLimit header fields for HTTP**. IETF HTTPAPI working group (Datatracker). https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/. Revision -12, 20 Nov 2026, expires 24 May 2027. Checked 2026-12-25.
- Says: still an Internet-Draft (state "WG Document", "I-D Exists"), intended Standards Track. Defines two response fields, `RateLimit-Policy` (parameters `q` quota, `qu` quota unit, `w` window in seconds, `pk` partition key; example `RateLimit-Policy: burst;q=100;w=60,"daily";q=1000;w=86400`) and `RateLimit` (parameters `a` available quota, `w` effective window, `pk`, `c` cost; example `RateLimit: default;a=50;w=30`), plus a "quota-exceeded" problem type. Earlier revisions: -10 (2025-09-27), -11 (2026-05-23).
- Changes: lesson 9.8 shows the -12 field syntax and calls it a draft; it does not use the old `X-RateLimit-*` names as a standard.

**63. The OAuth 2.1 Authorization Framework**. IETF OAuth working group (Datatracker). https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/. Revision -18, 11 Dec 2026, expires 14 Jun 2027. Checked 2026-12-25.
- Says: still a WG Internet-Draft, not an RFC.
- Changes: the security lesson calls OAuth 2.1 a draft; RFC 9700 (OAuth 2.0 Security BCP, January 2025) is the citable rule set.

## 9. Kafka image (A12.12)

**64. apache/kafka tags and image configuration**. Docker Hub (registry API). https://hub.docker.com/r/apache/kafka/tags. Checked 2026-12-25.
- Says: `4.4.0` and `latest` are the same image (digest `sha256:833b867a9585a…`); it was built on 2026-10-07 from the 4.4.0-rc4 artefacts on Alpine 3.24.2 with `JAVA_VERSION=jdk-25.0.4.1+1`, an **affected** JRE (fix is 25.0.5.1). `4.4.1-rc1` (2026-12-24) carries `jdk-25.0.5.1+2` but is a release candidate. The base image the Dockerfile names, `eclipse-temurin:25-jre-alpine`, already has 25.0.5.1+2 (entry 20), so a 4.4.1 image built from it would be fixed.
- Changes: the M5 lab keeps `apache/kafka:4.4.0` and sets `KAFKA_OPTS: "-XX:-UseBASE64Intrinsics"` in Compose until a fixed 4.4.x release image exists. The workaround matters only on x86-64 CPUs with AVX-512 VBMI; Apple silicon and other ARM64 hosts are unaffected.

**65. Kafka downloads and the image Dockerfile**. Apache Kafka. https://kafka.apache.org/community/downloads/ and https://github.com/apache/kafka/blob/4.4/docker/jvm/Dockerfile. Checked 2026-12-25.
- Says: 4.4.0 released 22 Oct 2026 (no 4.4.1 yet); the JVM image is `FROM eclipse-temurin:25-jre-alpine`.
- Changes: confirms the image tag in entry 64.

**66. ASF JIRA search, project KAFKA**. Apache Software Foundation. https://issues.apache.org/jira/projects/KAFKA. Checked 2026-12-25.
- Says: text searches for `UseBASE64Intrinsics`, `CVE-2026-114938`, `java4shell` and `Base64 intrinsic` return **0 issues**; no 4.4.1 fix-version issue mentions the JDK update.
- Changes: there is no Kafka issue or release note about the workaround; the course cites Adoptium's mitigation (entry 1) and the image's `JAVA_VERSION` instead.

**67. Kafka 4.4.0 with the workaround** (own; local Kafka 4.4.0 binary through `with-services.sh kafka` with `KAFKA_OPTS=-XX:-UseBASE64Intrinsics`). Run 2026-12-25.
- Says: the flag reached the broker JVM's command line (via `kafka-run-class.sh`, which the image's `/etc/kafka/docker/run` also uses); the broker started, `kafka-topics.sh --create --topic orders --partitions 3` and `--list` → `orders`. `java -XX:+PrintFlagsFinal` shows `UseBASE64Intrinsics` as a product flag, default true, on 25.0.5.1 and 27.0.1.1.
- Changes: the M5 lab's Compose setting is known to work with the Kafka start scripts (not run in Docker here).

## 10. Versions named in walkthroughs and the toolchain (A12.13)

**68. Yjs**. npm registry and yjs/yjs on GitHub. https://www.npmjs.com/package/yjs. Checked 2026-12-25.
- Says: npm `latest` 13.6.33 (2026-09-23); v14 is in release candidates (Git tag v14.0.0-rc.31; npm `next` 14.0.0-8).
- Changes: the collaboration walkthrough (M7, SangamDocs) names Yjs 13.6.

**69. Automerge**. automerge/automerge on GitHub and npm. https://github.com/automerge/automerge/releases/tag/js/automerge-3.6.0. 2026-12-18. Checked 2026-12-25.
- Says: `@automerge/automerge` 3.6.0.
- Changes: the same walkthrough names Automerge 3.6 as the alternative.

**70. pgvector**. pgvector/pgvector on GitHub. https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md. 1.0.0 on 2026-12-08. Checked 2026-12-25.
- Says: 1.0.0 turns on iterative index scans for HNSW by default, sets IVFFlat's default probes to `sqrt(lists)` and adds asynchronous I/O for indexes; 1.0.1 is unreleased.
- Changes: the LLM-assistant walkthrough names pgvector 1.0 and mentions the changed defaults.

**71. OpenSearch and Elasticsearch**. opensearch-project/OpenSearch and elastic/elasticsearch on GitHub. https://github.com/opensearch-project/OpenSearch/releases and https://github.com/elastic/elasticsearch/releases. Checked 2026-12-25.
- Says: OpenSearch 3.10.1 (2026-11-24; 2.19.9 maintenance on 2026-12-16); Elasticsearch 9.6.0 (2026-12-07; 9.5.9 and 8.19.27 patches on 2026-12-22).
- Changes: the search walkthrough names OpenSearch 3.10 and Elasticsearch 9.6.

**72. Java libraries on Maven Central**. Maven Central (`maven-metadata.xml`) and project releases. https://repo1.maven.org/maven2/. Checked 2026-12-25.
- Says: Maven 3.9.16 is the newest 3.9.x (3.10.3 on 2026-12-10 and 4.0.0-rc-7 also exist); JUnit 6.1.3 newest stable (2026-08-07; 6.2.0-M1 is a milestone; 5.14.5 on 2026-11-27 for JUnit 5); AssertJ 3.27.7 (2026-01-24; 4.0.0-M1 milestone); JMH 1.37 (2023); PostgreSQL JDBC 42.7.15 (2026-11-23); Jedis 8.1.0 (2026-11-25); `io.valkey:valkey-glide` 2.7.0 (2.7.1-rc1 on 2026-12-23); `io.valkey:valkey-java` 5.5.0 (2025-10-10, nothing since); `kafka-clients` 4.4.0.
- Changes: matches `tools/sandbox/versions.properties`; nothing to change.

**73. Docker Desktop release notes**. Docker. https://docs.docker.com/desktop/release-notes/. 4.103.0 dated 2026-12-15. Checked 2026-12-25.
- Says: Docker Desktop 4.103.0 with Docker Engine 29.10.2; 4.101.0 (2026-11-30) updated Compose to v5.8.1.
- Changes: A7 names Docker Desktop 4.103 and Compose v5.

**74. Docker Compose releases**. docker/compose on GitHub. https://github.com/docker/compose/releases/tag/v5.0.0 and https://github.com/docker/compose/releases/tag/v5.8.1. v5.0.0 on 2025-12-02; v5.8.1 on 2026-11-27. Checked 2026-12-25.
- Says: the release after Compose v2 was numbered v5, skipping 3 and 4 to avoid confusion with the old compose-file versions; the command is still `docker compose`.
- Changes: "Compose v2" in A7 becomes "Compose v5 (`docker compose`)".

## 11. Rough cloud prices for the estimator

**75. EC2 on-demand prices, Asia Pacific (Mumbai), Linux**. AWS (pricing data behind the EC2 pricing page). https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/ec2-ondemand-without-sec-sel/Asia%20Pacific%20(Mumbai)/Linux/index.json. Published 2026-12-24T17:23Z. Checked 2026-12-25.
- Says (USD per hour, 2 vCPU, 8 GiB): m8i.large 0.11135, m7i.large 0.10605, m7i-flex.large 0.10075, m8a.large 0.12806, m8g.large (Graviton4) 0.06416, m7g.large 0.0583.
- Changes: `price-server-month` uses the current-generation Intel m8i.large: 0.11135 × 730 h = USD 81.29 ≈ ₹7,546. m7i.large would be USD 77.42 ≈ ₹7,187; m8g.large USD 46.84 ≈ ₹4,348 (fact `price-server-month-arm`).

**76. Amazon S3 price list, ap-south-1**. AWS Price List Bulk API. https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ap-south-1/index.json. Publication 2026-12-14T23:07Z. Checked 2026-12-25.
- Says: S3 Standard USD 0.025 per GB-month for the first 50 TB (0.024 next 450 TB, 0.023 above 500 TB).
- Changes: `price-storage-gb-month` ≈ ₹2.32.

**77. AWS Data Transfer price list, ap-south-1**. AWS Price List Bulk API. https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSDataTransfer/current/ap-south-1/index.json. Publication 2026-12-16T20:12Z. Checked 2026-12-25.
- Says: data transfer out from Mumbai to the internet USD 0.1093 per GB for the first 10 TB a month beyond the global free tier; 0.085, 0.082 and 0.080 in the higher tiers.
- Changes: `price-egress-gb` ≈ ₹10.15.

**78. Amazon ElastiCache price list, ap-south-1**. AWS Price List Bulk API. https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonElastiCache/current/ap-south-1/index.json. Publication 2026-12-24T22:12Z. Checked 2026-12-25.
- Says (Valkey, on-demand node-hour): cache.r8g.large 14.18 GiB USD 0.1523; cache.r7g.large 13.07 GiB 0.1792; cache.m8g.large 6.79 GiB 0.1115; cache.t4g.medium 3.09 GiB 0.0648. Redis OSS nodes cost about 25% more (r7g.large 0.224). ElastiCache Serverless for Valkey: USD 0.054 per GB-hour of data plus ECPUs.
- Changes: `price-cache-gb-month` uses cache.r8g.large: 0.1523 × 730 ÷ 14.18 = USD 7.84 per GiB-month ≈ ₹728. With r7g.large it would be ₹929.

**79. Reference rate on the RBI home page**. Reserve Bank of India, rate computed by Financial Benchmarks India (FBIL). https://www.rbi.org.in/. As at 1.00 pm, 24 Dec 2026 (the latest rate shown on 25 Dec). Checked 2026-12-25.
- Says: INR per USD 92.8311 (GBP 118.5506, EUR 99.2074).
- Changes: fact `fx-usd-inr`; every rupee price above uses it. Prices exclude taxes.

---

## Measurements in the build sandbox

Environment: AWS EC2 virtual machine, Intel Xeon Platinum 8488C (Sapphire Rapids), 4 cores and 8 threads visible, L1d 48 KiB and L2 2 MiB per core, L3 105 MiB shared with other tenants; Linux, GCC 11.5, `-O2`; pinned to one CPU; best of three runs; 25 Dec 2026. Core clock estimated at 3.40 GHz from a chain of dependent `add` instructions (0.294 ns each). These are single-machine numbers for the latency table, not benchmarks of the CPU model.

```c
// pointer chase: n cache lines linked in one random cycle; ns per dependent load
for (size_t i = 0; i < n; i++) *(void **)(buf + perm[i] * 64) = buf + perm[(i + 1) % n] * 64;
for (long i = 0; i < iters; i++) p = *(void **)p;
// branch: the same loop over 1 MiB of random bytes, unsorted (50% mispredicted) and sorted
if (a[i] >= 128) s += a[i]; else s -= 1;
// mutex: pthread_mutex_lock(&m); sink++; pthread_mutex_unlock(&m);  (one thread)
// compress: compress2(out, &ol, in, 1024, level) and LZ4_compress_default(in, out, 1024, cap)
```

Output (`lat` with 4 KiB pages, `lat2` adding `madvise(MADV_HUGEPAGE)`):

```text
chase       16 KiB: 1.35 ns/load
chase      256 KiB: 4.30 ns/load
chase     1024 KiB: 5.49 ns/load        (THP 5.77)
chase     8192 KiB: 41.58 ns/load       (THP 35.05)
chase    32768 KiB: 136.67 ns/load      (THP 127.83)
chase  1048576 KiB: 185.03 ns/load      (second run 178.05; THP 129.29)
chase  2097152 KiB: 219.80 ns/load      (THP 131.76)
branch: random 3.709 ns/iter, sorted 0.376 ns/iter, penalty per mispredict ~ 6.66 ns (50% mispredicted)
mutex lock+unlock (uncontended): 6.55 ns
zlib level 1 compress 1 KiB: 5659 ns -> 186 bytes
zlib level 6 compress 1 KiB: 7607 ns -> 176 bytes
lz4 compress 1 KiB: 357 ns -> 219 bytes
dependent add: 0.294 ns/add => ~3.40 GHz
```

The 1 KiB input is a repeated JSON payment record (`SGM-PAY-2027-000042`, Kavya, Pune) with a digit changed every 97 bytes, so it compresses about 5:1; real payloads compress less.

Computed rows (no measurement): sending 1 KiB (8,192 bits) takes 819 ns of serialisation at 10 Gbit/s and 82 ns at 100 Gbit/s, before any propagation delay; reading 1 MB at the Micron 7600's 12 GB/s takes 83 µs of transfer time.

`pg_test_fsync -s 3` (entry 26) on the EBS-backed scratch disk: `open_datasync` 1,298 µs/op, `fdatasync` 1,399 µs/op, `fsync` 1,573 µs/op, `open_sync` 1,563 µs/op for one 8 kB write; 16 × 1 kB `open_sync` writes 25,488 µs; an unsynchronised write 1 µs.

---

## Suggested changes in files this task does not own

- `src/content/presets.yaml` (`prices-2026-12`) and `src/shared/estimator.js` (`BUILTIN_PRICES`): the provisional rupee figures are close to the verified ones. Rounded verified values: server ₹7,500 a month (m8i.large; ₹7,200 with m7i.large), storage ₹2.3 per GB-month, egress ₹10 per GB, cache ₹730 per GB-month (r8g.large Valkey; ₹930 with r7g.large). The current cache figure of ₹1,000 is about 37% above r8g.large.
- `docs/MODELS.md` latency table (provisional): same-zone round trip 0.5 → 0.3 ms (AWS's p50); Mumbai ↔ Hyderabad 20 → 13.5 ms (AWS inter-region p50); Mumbai ↔ Frankfurt 120 → 128 ms (AWS inter-region p50). The metro round trip (2 ms), DNS, load balancer and server times were not part of this task.
- `docs/ENV.md` says the default `JAVA_HOME` is Temurin 25 under `/projects/sandbox/.work/opt/jdk-25`, but that folder and `opt/jdk-27` were missing when this research ran, so `env.sh` falls back to Corretto 25.0.5.1.2 (also patched). Running `tools/sandbox/setup.sh jdk25 jdk27` should restore them now that the Adoptium API answers again.
- Lab Compose file for M5 (whoever owns the lab): add `KAFKA_OPTS: "-XX:-UseBASE64Intrinsics"` to the `kafka` service while it uses `apache/kafka:4.4.0`.

---

## Corrections to the brief

Places where a statement in `docs/BRIEF.md` (or its source list) is wrong or has changed since 23 December 2026:

1. **Source 42 and A12.10 (RFC 8446 for TLS 1.3)**: RFC 8446 was obsoleted in July 2026 by **RFC 9846** (still TLS 1.3). The hybrid post-quantum groups are standardised in RFC 10024 (August 2026). Lessons and module references should cite RFC 9846 (entry 61).
2. **A7 "Compose v2"**: the current Docker Compose is **v5** (v5.8.1, 27 November 2026, bundled with Docker Desktop 4.101 and later); v5 followed v2 in December 2025 and skipped 3 and 4. The command is still `docker compose` (entries 73–74).
3. **A7 macOS set-up ("HTTP/3 needs the container image")**: Homebrew's curl 8.24.0 is built with ngtcp2, nghttp3 and OpenSSL 4, so macOS learners can most likely use `brew install curl` without a container. Checked from the formula's dependencies only, not run (entry 42).
4. **Source 33 and the A12.5 item "hybrid post-quantum key exchange in JDK 27"**: the feature is not limited to JDK 27. JEP 527 was backported to OpenJDK 25u and ships in 25.0.5 (October 2026) and 25.0.5.1; Temurin 25.0.5.1+2 negotiated X25519MLKEM768 with Cloudflare by default here. The TLS demo can run on the course's Java 25 (entries 13, 36).
5. **Source 36 (features reverted from PostgreSQL 19)**: it listed SQL/PGQ and partition MERGE/SPLIT; the full list also has `UPDATE/DELETE … FOR PORTION OF`, `GROUP BY ALL`, online data-checksum changes, `pg_get_role_ddl()` and its siblings, more object types in `CREATE SCHEMA`, non-text `pg_dumpall` formats, the libpq `servicefile` option, fast defaults for constrained domains and database-specific logical-replication snapshots (entry 47).

Confirmed as stated in the brief: CVE-2026-114938 "Java4Shell" exists and Temurin 25.0.5.1+2 fixes it; JDK 27 reached GA on 15 Sep 2026 and Structured Concurrency is still a preview there; PostgreSQL 19 has `WAIT FOR LSN`, `INSERT … ON CONFLICT DO SELECT` and `REPACK (CONCURRENTLY)`; Valkey 9.x is BSD-3-Clause and Redis 8 is tri-licensed (RSALv2, SSPLv1, AGPLv3); Kafka 4.4.0 (22 Oct 2026) is the current 4.4.x; h3-java uses the v4 names `latLngToCell` and `gridDisk`; RFC 9562 defines UUIDv7; bots sent about three in five HTML requests in 2026 (source 29).

## Answers to A12 that change course text or labs

These are not errors in the brief, but each one changes what a lesson or lab must say:

1. **A12.12 (Kafka image)**: `apache/kafka:4.4.0` (also `latest`) bundles Temurin JRE **25.0.4.1+1**, which is affected, so the workaround is still needed on x86-64 hosts with AVX-512 VBMI: `KAFKA_OPTS: "-XX:-UseBASE64Intrinsics"`. No Kafka JIRA issue or release note covers it; the only image with a fixed JRE is `4.4.1-rc1`, a release candidate (entries 64–67).
2. **A12.4 (curl with HTTP/3)**: the current Ubuntu LTS is **26.04 LTS**, whose `curl` 8.18.0 has no HTTP/3; `curlimages/curl` 8.24.0 has none either. Name **`debian:trixie-slim` plus `apt-get install -y curl`** (8.14.1 with HTTP/3 through OpenSSL QUIC) (entries 37–41).
3. **A12.4 (Radar)**: worldwide, 28 days to 25 Dec 2026: human traffic HTTP/2 58.6%, HTTP/3 33.3%, HTTP/1.x 8.1%; all traffic 51.7%, 21.4%, 26.9%; post-quantum key agreement on 73.2% of human HTTPS requests (66.7% of all) (entries 32–33).
4. **A12.6 (PostgreSQL 19 behaviour)**: `WAIT FOR LSN` in its default mode only works on a standby and errors on a primary unless `MODE 'primary_flush'` is given; `ON CONFLICT DO SELECT` needs `RETURNING` and a conflict target, reports `INSERT 0 1` for a replay, and `RETURNING (old.key IS NULL)` tells an insert from a replay; `REPACK (CONCURRENTLY)` needs a primary key or replica identity (entry 46).
5. **A12.7 (Valkey and Redis)**: Redis 8.6+ adds the eviction policies `allkeys-lrm` and `volatile-lrm`, and Redis 8.12 adds `BLESS`; Valkey 9.2 has the classic eight only. Hold options: Valkey `IFEQ` (8.1+), `IFNE` (9.2+), `DELIFEQ` (9.0+), `DELEX` (9.2+); Redis `IFEQ`, `IFNE`, `IFDEQ`, `IFDNE` and `DELEX` (8.4+) (entries 49–52).
6. **A12.8 (HAProxy)**: current LTS **3.4.11** (23 Dec 2026); Docker Hub's newest pinned tag is `3.4.10` (entries 53, 56).
7. **A12.10 (RateLimit draft)**: revision **-12** (20 Nov 2026), still a working-group draft; fields `RateLimit-Policy` (`q`, `qu`, `w`, `pk`) and `RateLimit` (`a`, `w`, `pk`, `c`) (entry 62).
8. **A12.3 (latency table)**: on a 2026 cloud VM a DRAM reference measured 129 ns with huge pages (178 ns with 4 KiB pages) and an uncontended mutex 6.6 ns, both far from the 2012 table's 100 ns and 25 ns; current HDD data sheets no longer publish a seek time (entries 21, 23).
9. **A7 (JDK sources)**: Oracle's jdk.java.net no longer publishes Java 25 updates; the patched fallbacks to Temurin are Amazon Corretto 25.0.5.1.2 and Microsoft Build of OpenJDK 25.0.5.1 (entries 17–18). The Adoptium API was offline for part of 25 Dec 2026 during a security investigation (entries 4–7).
10. **A3 and A7 (WSL)**: `wsl --install -d Ubuntu-26.04` (entry 38); JDK via `sdk install java 25.0.5.1+2-tem` (entry 19).

## Could not verify

- **Adoptium's own account of the incident**: no statement, status-page incident or news post existed at 08:20 UTC on 25 Dec 2026, and the private advisory GHSA-wwxf-734h-8m89 is not public. What is known comes from the public issue and pull requests (entries 4–7). Whether any release artefact was touched cannot be ruled out from public data; the evidence against it is the unchanged upload date, matching checksums and the signature check in docs/ENV.md.
- **A primary, current figure for same-zone and cross-zone round trips**: no cloud provider publishes measured intra-region numbers outside consoles (AWS Network Manager Infrastructure Performance, Google's Performance Dashboard need an account). The facts use AWS's blog measurement (0.3 ms), AWS's worked-example value (1.5 ms) and Azure's design target (under about 2 ms).
- **Mumbai ↔ Amsterdam on a cloud backbone**: AWS has no Netherlands region and Azure's table has no Mumbai region; the fact uses Azure's Pune → Netherlands P50 (139 ms, 30 days to 30 July 2026). The public-internet measurement (130 ms, 14-day median) differs by about 10 ms (entry 31).
- **Primary `fsync` latency for current NVMe drives with and without power-loss protection**: vendors do not publish it; the order-of-magnitude facts rest on Percona's 2018 measurements (secondary) plus this sandbox's EBS measurement.
- **HDD seek time from a manufacturer**: current Western Digital data sheets list only rotational latency; the 7.7 ms seek figure comes from a reseller's copy of the HC530 specification (secondary).
- **The exact OpenJDK 25.0.6 release date**: the OpenJDK wiki returned HTTP 403; the date is inferred from Oracle's next CPU (19 Jan 2027).
- **HTTP/3 in Debian's and Homebrew's curl**: confirmed from package metadata, build rules and library symbols, but neither binary was executed (no Docker or macOS here).
- **Ubuntu 26.04's curl binary**: the archive returned 404 for the `.deb`, so the "no HTTP/3" finding rests on the package's dependency list and changelog.
