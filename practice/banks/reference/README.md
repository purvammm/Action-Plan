# Reference and method: proofs and sources

This folder backs two content files:

- `src/content/reference.js`: the seven cheat sheets of brief A11 (`#/reference/<id>`), the Java
  toolbox (`#/toolbox`) and the command quick reference.
- `src/content/method.js`: the "When stuck" page (`#/stuck`) and the research behind its rules.

Every statement about Java behaviour, JDK internals or the course's harnesses on those pages was
checked with JDK 21.0.13 (Amazon Corretto) on 24 December 2026, by the programs below. Rerun them all
from the repository root (about a minute; `--no-timing` skips the timing experiment, `--record`
rewrites the expected outputs):

```bash
node tools/build.mjs --dev                      # the harness checks use the files the build writes to labs/
node practice/banks/reference/verify.mjs
```

It writes `verify-report.md` with every command and its full output.

## What each file proves

| File | What it shows |
|---|---|
| `JdkFacts.java` | 41 statements about JDK internals (`HashMap` buckets, load factor and tree bins; `ArrayList`, `ArrayDeque` and `PriorityQueue` growth; heapify; red-black trees; the sorts; `substring`; the `Integer` cache; `Scanner`; `PrintWriter`; `Thread` stack sizes), each found as quoted text in the running JDK's `lib/src.zip`. |
| `Pitfalls.java` | The 23 toolbox pitfalls. `java --source 21 Pitfalls.java [n]` prints each demonstration; `expected/Pitfalls.txt` is the recorded output (lines marked `[varies]` are left out of the comparison). |
| `CollectionTimings.java` | Four doubling experiments (`list.remove(0)`, `list.contains`, `linkedList.get(i)`, `s += c` against their fixes). The `[timing]` lines vary; the toolbox quotes four runs on an Intel Xeon Platinum 8488C, 8 cores, Linux. |
| `io/tokenizer/Main.java`, `io/bytes/Main.java` | The two fast-I/O templates. Both compile with `javac --release 21 -Xlint:all` without warnings, pass `io/tests/*.in` (the sample, numbers split across lines, sums past `int`, Windows line endings without a final newline), and print identical answers for a generated input of 10⁶ counts and 2·10⁵ queries. |
| `compile-errors/SortIntDescending.java` | Must not compile: `Arrays.sort(int[], Collections.reverseOrder())` gives "no suitable method found for sort(int[],Comparator<Object>)". |
| `verify.mjs` | Runs the above, then the harness instructions of the toolbox on the real downloads of LeetCode 1 (`labs/m01/P0001`) and CSES 1068 (`labs/m02/CSES1068`); checks `-Xss512m`, that boxing compiles to `Integer.valueOf` (`javap`), and that the retry table on `#/stuck` equals `RULES` in `src/app/plan/retries.js`; and finally checks that every code and output block on the toolbox and the cheat sheets appears in these programs and their real runs. |

## The harness instructions, as checked

All on Linux with bash (the same bash as WSL 2), on 24 December 2026:

- `java --source 21 P0001.java`: the downloaded stub fails all 11 tests (`RESULT P0001 s0t7c44j 0/11 00000000000 1q87qkz`); with the reference class pasted in (without its `import` line) all pass (`RESULT P0001 s0t7c44j 11/11 11111111111 1f3gwd2`). The same line with `-DlimitFactor=2`, with JDK 25.0.5, and from a copy named `P0001 (1).java`.
- JDK 17.0.2 refuses `--source 21` ("error: invalid value for --source option: 21"); `java P0001` gives "Could not find or load main class P0001"; a class pasted with its `import` line gives "class, interface, enum, or record expected".
- `java --source 21 StressP0001.java 7 400`: passes with a correct class; with a planted bug (insert before query) it fails on trial 13 and its "Reproduce it with" command (`… 7 13`) fails on the same trial.
- `bash run-tests.sh`: 0/9 with the stub, 9/9 with the reference `Main.java`, the same with `LIMIT=5`, and `TLE` for an endless loop with `LIMIT=1`; also 9/9 with a `PATH` that has `gtimeout` but no `timeout` and a BSD-style `date` (a Mac with Homebrew coreutils).
- `run-tests.ps1` under PowerShell 7.7.1 for Linux (`-ExecutionPolicy Bypass -File`): 9/9, and `TLE` with `-Limit 1`.
- Not run: anything on Windows itself (so not Windows PowerShell 5.1) or on a Mac.

**Known issue, reported to the lead (not in this bank's files).** When neither `timeout` nor
`gtimeout` exists (a Mac without coreutils), `run_limited` in `practice/harness/run-tests.sh.tpl`
starts `java` as a background job, and a non-interactive bash gives a background job an empty
standard input, so every test reads `null` and fails. Changing `"$@" & local pid=$!` to
`"$@" <&0 & local pid=$!` fixes it: with that change the same run gave 9/9 and still stopped an
endless loop after 1 s. `verify.mjs` reports this check as "KNOWN ISSUE" until the template is fixed;
the toolbox tells Mac users to install coreutils, which avoids the fallback.

## The research on the "When stuck" page

Each paper was opened on 24 December 2026. The DOI was confirmed with the Crossref API
(`https://api.crossref.org/works/<doi>`: title, authors, venue, volume and pages all match). Numbers
are quoted only where they were read in the paper's full text or in its official abstract; where only
the abstract could be opened, the finding on the page quotes what the abstract says and nothing more.

| Paper | DOI | Opened | Checked there |
|---|---|---|---|
| Roediger & Karpicke 2006 | [10.1111/j.1467-9280.2006.01693.x](https://doi.org/10.1111/j.1467-9280.2006.01693.x) | Abstract: Crossref and Europe PMC (PMID 16507066). Full text: a copy of the published article (gwern.net) | 81% vs 75% at 5 min; 56% vs 42% after a week; 61% (STTT), 56% (SSST), 40% (SSSS) after a week; passages read 14.2 vs 3.4 times (Table 1); restudying raised confidence |
| Dunlosky et al. 2013 | [10.1177/1529100612453266](https://doi.org/10.1177/1529100612453266) | Abstract: Crossref. Full text: a copy of the published monograph | ten techniques; high: practice testing, distributed practice; moderate: elaborative interrogation, self-explanation, interleaved practice; low: summarisation, highlighting, keyword mnemonic, imagery for text, rereading |
| Cepeda et al. 2008 | [10.1111/j.1467-9280.2008.02209.x](https://doi.org/10.1111/j.1467-9280.2008.02209.x) | Abstract: Crossref and Europe PMC (PMID 19076480). Full text: co-author E. Vul's lab copy | 1,354 subjects; gaps up to 3.5 months; tests up to a year; optimal gap 20–40% of a 1-week delay, 5–10% of a 1-year delay; 64% more recall than a zero gap |
| Rohrer, Dedrick & Burgess 2014 | [10.3758/s13423-014-0588-3](https://doi.org/10.3758/s13423-014-0588-3) | Abstract: Europe PMC (PMID 24578089). Full text: a copy of the published article | n = 140 grade 7; nine weeks; unannounced test two weeks later; 72% vs 38%, d = 1.05; counterbalanced crossover design |
| Rohrer, Dedrick, Hartwig & Cheung 2020 | [10.1037/edu0000367](https://doi.org/10.1037/edu0000367) | Abstract: the APA abstract via OpenAlex. Full text: the accepted manuscript on ERIC (ED595322) | 54 classes; 15 teachers; 787 students; four months; test a month later; 61% vs 38%, d = 0.83, 95% CI [0.68, 0.97]; a positive effect for each of the 15 teachers |
| Lopez et al. 2008 | [10.1145/1404520.1404531](https://doi.org/10.1145/1404520.1404531) | Abstract: OpenAlex. Full text: the UTS repository copy | 38 students; tracing loops and explaining together 46% of the variance in writing; tracing loops alone 39%; the hierarchy |
| Loksa et al. 2016 | [10.1145/2858036.2858252](https://doi.org/10.1145/2858036.2858252) | Abstract: OpenAlex. Full text: the author's PDF (faculty.washington.edu/ajko) | two 2-week camps, 48 high-school students, a control group; the six stages; the five outcomes |
| Ericson, Margulieux & Rick 2017 | [10.1145/3141880.3141895](https://doi.org/10.1145/3141880.3141895) | Abstract only (OpenAlex; the ACM Digital Library refused automated access) | less time than fixing or writing; no significant difference in learning or one-week retention. No numbers quoted |
| Bertsch et al. 2007 | [10.3758/BF03193441](https://doi.org/10.3758/BF03193441) | Abstract: Europe PMC (MEDLINE, PMID 17645161) | 445 effect sizes; 86 studies; 11 moderators; effect .40, "almost half a standard deviation" |
| Behroozi et al. 2020 | [10.1145/3368089.3409712](https://doi.org/10.1145/3368089.3409712) | Abstract: OpenAlex. Full text: the NSF public-access manuscript (par.nsf.gov) | 48 students; a longest-substring task, 30 minutes; 61.5% vs 36.3% failed; median 1 vs 3 test cases passed; stress and cognitive load higher when watched |
| Prather et al. 2019 | [10.1145/3287324.3287374](https://doi.org/10.1145/3287324.3287374) | Abstract only (Semantic Scholar API; the ACM Digital Library and the UCD repository refused automated access) | better understanding of the prompt and more task completions with the scaffolding. No numbers quoted |
| Prather et al. 2024 | [10.1145/3632620.3671116](https://doi.org/10.1145/3632620.3671116) | Abstract: arXiv 2405.17739 (accepted to ICER 2024). Full text: the arXiv PDF | 21 sessions; 20 of 21 completed the task; accelerating and struggling students; illusion of competence |
| Hundhausen, Douglas & Stasko 2002 | [10.1006/jvlc.2002.0237](https://doi.org/10.1006/jvlc.2002.0237) | Full text: J. Stasko's copy of the published article | 24 experiments; 11 significant; 14 studies of active engagement, 10 (71%) significant; "how students use AV technology" matters more than what it shows |
| Naps et al. 2002 | [10.1145/960568.782998](https://doi.org/10.1145/960568.782998) | Abstract only (OpenAlex; the ACM Digital Library refused automated access, and the authors' copies at Duke and TU Darmstadt timed out) | little educational value without active engagement; a taxonomy of engagement and a framework. No numbers or level names quoted |

## Other sources on the toolbox page, checked on 24 December 2026

- SDKMAN! installation and usage: <https://sdkman.io/install/>, <https://sdkman.io/usage/> (install command, the zip/unzip/curl requirement, `sdk install java` installs the latest stable version).
- Microsoft, Install WSL: <https://learn.microsoft.com/en-us/windows/wsl/install> (`wsl --install` in an administrator PowerShell, then restart).
- winget manifests for Eclipse Temurin: `EclipseAdoptium.Temurin.25.JDK` (25.0.5.8) and `EclipseAdoptium.Temurin.21.JDK`, in <https://github.com/microsoft/winget-pkgs>.
- Amazon Corretto 25 downloads (Windows .msi, macOS .pkg): <https://docs.aws.amazon.com/corretto/latest/corretto-25-ug/downloads-list.html>.
- Homebrew coreutils provides `gtimeout`: <https://formulae.brew.sh/formula/coreutils>.
- Microsoft, about Execution Policies, Windows PowerShell 5.1 and PowerShell 7.6 versions (Restricted is Windows PowerShell's default on Windows clients; RemoteSigned refuses unsigned downloaded scripts; Bypass blocks nothing): <https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies?view=powershell-5.1>; and about_PowerShell_exe (the `-ExecutionPolicy` parameter sets the policy for the session only).
- JEP 330, Launch Single-File Source-Code Programs: <https://openjdk.org/jeps/330> (the first top-level class runs; `--source` implies `--release`; the file name need not match the class).

The commands that need Windows or macOS were not run here; the page says so where it gives them.
