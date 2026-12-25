<!-- Generated from src/content/m01/lab.yaml by tools/gen-lab-docs.mjs; edit the YAML -->

# Lab: estimation sprint and a first timed round

Module 1, *The design-round method and estimation* · 60 minutes · Memory: About 500 MB

## Goal

Two drills that every later design depends on. First, an **estimation sprint**: ten Indian-scale prompts, from SangamLink's launch to SangamPay at a tenth of UPI's volume, each answered in about two minutes and committed before you check it against the course's estimation calculator. Second, your **first timed round**: design SangamPaste, a paste service, on the design canvas in 35 minutes, running the phases of lesson 1.1, *How design rounds run and are scored in 2026* in one sitting.

Both live in files on your machine, so a script can check them: `starter/estimates.csv` has one row per number you estimate (28 numbers across the ten prompts), and `starter/sangampaste-design.md` has one heading per checklist item of the design task.

## Set-up

You need:

- the course open in a browser on a laptop (the canvas needs a wide screen); the ten prompts are under **Practice → [Estimation sprints](#/practice/sprints)**;
- a terminal with `sh` and `awk`: Ubuntu in WSL 2 on Windows 11 has both, as do Terminal on macOS and any Linux shell (PowerShell 7 works too, with `verify.ps1`);
- a text editor for a CSV and a Markdown file, such as VS Code with its WSL extension, or `nano`;
- paper or a scratch file for the arithmetic.

Nothing else. The lab starts no containers or services, needs no JDK and makes no network calls; the 500 MB is the browser tab with the canvas.

## Steps

### 1. Unpack the worksheet and run the check once

Download the lab files with **Download lab files** at the top of the lab page in the course (`m01-estimation-sprint.zip`), or take the folder `labs/m01-estimation-sprint` from the course repository, and unpack it in your Linux home folder, not under `/mnt/c`, where file access from WSL is slow:

```bash
mkdir -p ~/sangam/labs && cd ~/sangam/labs
explorer.exe .     # opens this folder in Windows: drag the downloaded zip into it
unzip -o m01-estimation-sprint.zip && cd m01-estimation-sprint
sh verify.sh | tail -1
```

The check fails, as it should on an empty worksheet:

```text
FAIL: no estimates yet (0 of 28 numbers filled in starter/estimates.csv); no design answers yet (0 of 10 headings answered in starter/sangampaste-design.md)
```

| Path | What it holds |
|---|---|
| `starter/estimates.csv` | your worksheet: one row per number, with the estimate at the end of the line |
| `starter/prompts.md` | the ten prompts, for reading away from the course |
| `starter/sangampaste-design.md` | your design answers, one heading per checklist item |
| `check/` | what the scripts compare against; `check/model-ranges.csv` holds the model values, so open it only after you have committed every estimate |
| `verify.sh`, `verify.ps1` | the same checks in `sh` with `awk` and in PowerShell 7 |

On macOS or Linux, unpack the zip wherever you keep code; the commands are the same. In PowerShell the check is `pwsh ./verify.ps1`. Use `sh verify.sh` rather than `./verify.sh`: a zip made in the browser does not keep the executable bit.

### 2. Set up the method before the clock starts

Spend two minutes on the chain from lesson 1.3, *Estimation I: latency numbers and traffic* and lesson 1.4, *Estimation II: storage, bandwidth, memory, servers and cost*. Every prompt uses some of it:

```text
a month ÷ 30 = a day        a day ÷ 86,400 (about 10^5) = a second        average × peak factor = peak
count × bytes = raw bytes   raw bytes × (1 + index overhead) × copies × 365 × years = stored bytes
egress = reads a second × bytes per read      a month of egress = egress × 86,400 × 30
servers = peak QPS ÷ (QPS per server × utilisation), rounded up, never fewer than 2
cost a month = servers × ₹7,500 + first-year storage GB × ₹2.30 + egress GB × ₹10 + cache GB × ₹730
```

The prices are the calculator's rough December 2026 prices (preset `prices-2026-12`). Units are decimal: 1 KB is 1,000 bytes, 1 TB is 10^12 bytes, a byte is 8 bits, 1 lakh is 10^5 and 1 crore is 10^7.

Write each estimate after the last comma of its row, in the unit the `unit` column names:

```text
sprint-01,peakReadQps,Peak read QPS,requests a second,12k
sprint-01,storageTotal,Storage after 5 years,bytes,12 TB
```

The check reads `12k`, `11,600`, `1.2e4`, `12 TB`, `2.5 PB`, `1.5 GB/s`, `12 Gbit/s`, `3,000`, `3.7 lakh` and `1.7 crore`. It does not read words ("about twelve") or ranges ("10 to 12 TB"): write the one number you would commit to.

### 3. Run the ten prompts: commit in the file first

Open **Practice → [Estimation sprints](#/practice/sprints)** and work through Sprint 1 to Sprint 10 in order. Budget **20 minutes in all**: two minutes a prompt, not the five that the sprint page's timer allows. For each prompt:

1. Read the prompt and say the chain out loud: per day, per second, the peak, then bytes.
2. Write every number for that prompt in `starter/estimates.csv` and save the file. That is your commitment.
3. Type the same numbers into the sprint page and check them. The page shows the calculator's model value and the band from half to twice it.
4. Leave the CSV as it is after you have seen the model. A miss you keep shows you which step to practise; a corrected number shows nothing.

Working offline, read the prompts in `starter/prompts.md` and check them on the sprint pages later.

### 4. Check the estimates and study every miss

Run the check and read the estimates part of the report:

```bash
sh verify.sh | less
```

```text
Sprint 4: SangamSnap photo uploads
  ok   /1.20   storageYear1    yours 60 PB          model 71.9 PB
  high x8.02   ingressBps      yours 11.6 GB/s      model 1.45 GB/s (11.6 Gbit/s)
  ok   x1.15   peakEgressBps   yours 12 GB/s        model 10.4 GB/s (83.3 Gbit/s)
  does not count yet: 2 of 3 within a factor of two, 1 outside
```

The factor after `x` (too high) or `/` (too low) names the slip. About 8 is bits against bytes (the middle line took gigabits for gigabytes), 86,400 is a day against a second, 3 or 4 is a peak factor left out, 1,000 is a unit prefix (GB for TB), 3.9 is the copies and index overhead. A prompt **counts** when every number for it is within a factor of two; you need 8 of the 10, with every row filled. The check shows a model value only for rows you have filled, so running it early spoils nothing.

For each miss, find the step in the calculator. Pick the sprint in its preset list (group "M1 lab estimation sprint"), change the input you got wrong and watch which outputs move; `solution/worked-answers.md` in the model solution spells out the same arithmetic.

> The course app has an interactive estimation calculator for this step.

### 5. Design SangamPaste in 35 minutes

Go to **Check yourself** at the end of the lab page in the course and start the design task: the canvas opens with a 35-minute timer. (Away from the course, the prompt is at the top of `starter/sangampaste-design.md`: set a 35-minute timer and draw on paper.) Run the round at speed:

| Minutes | Phase | Headings in `sangampaste-design.md` |
|---|---|---|
| 0 to 4 | requirements and targets | 1 |
| 4 to 8 | estimates (Sprint 2 was this system, so reuse your numbers) | 2 |
| 8 to 15 | API and data model | 3 and 4 |
| 15 to 21 | high-level design and one traced read | 5 |
| 21 to 29 | two deep dives | 6 and 7 |
| 29 to 33 | failures, security and abuse | 8 and 9 |
| 33 to 35 | wrap-up | 10 |

Draw the boxes and arrows on the canvas, and write your answers under the headings of `starter/sangampaste-design.md` as you go: the check reads the file, not the canvas. When the timer ends, press **Commit** on the canvas. The model answer opens and the checklist lists the same ten items; tick the ones you covered, add what you missed on lines that start with "Missed:", and rate the attempt honestly.

### 6. Verify the whole lab

```bash
sh verify.sh | tail -4
```

In PowerShell 7:

```powershell
pwsh ./verify.ps1 | Select-Object -Last 4
```

The last line must be `PASS`. Paste it into the box under **Verify** on the lab page, where the course records it as self-checked.

## Expected output

A passing run lists every number with its factor, says which prompts count, lists the ten design headings with their word counts and ends with `PASS`. Your numbers and counts differ from the model solution's:

```text
Prompts that count: 9 of 10 (8 needed)

Design round: starter/sangampaste-design.md
  ok        1. Requirements and targets (88 words)
  ...
  ok        10. Wrap-up (61 words)
Headings with an answer of 8 words or more: 10 of 10

PASS
```

The full expected output is in [`expected-output.txt`](expected-output.txt).

## Verify

Run `sh verify.sh` (or `pwsh ./verify.ps1`) in the lab folder; it needs only `sh` and `awk`, or PowerShell 7, and makes no network calls. **PASS** means that every one of the 28 rows holds a number the check can read, that at least 8 of the 10 prompts have every number within a factor of two of the estimation calculator's value (the model range runs from half to twice that value), and that all ten headings of `starter/sangampaste-design.md` are present with at least 8 words of answer each (text inside `<!-- -->` comments does not count). `sh verify.sh --solution` checks the model solution in `solution/` by the same rules.

## Done when

Done when 8 of the 10 estimates fall within a factor of two of the model ranges and every checklist item has an answer: at least 8 prompts have every number inside the range from half to twice the calculator's value, all ten checklist headings of `sangampaste-design.md` have an answer, and `verify.sh` prints `PASS`.

## If something goes wrong

### `FAIL: 7 of 10 prompts count, 8 needed`

**Cause:** One slip repeated across prompts: bits for bytes, a day for a second, a peak factor left out or a wrong unit prefix

**Fix:** Read the factor on each line marked `high` or `low`: 8 is bits against bytes, 86,400 a day against a second, 3 or 4 a missing peak factor, 1,000 a prefix such as GB for TB, 3.9 the copies and index overhead. Find the step in the calculator, then redo only the prompts you missed the next day, on a blank row and before you look at the model again. Correcting the CSV straight after seeing the model passes the check and teaches nothing.

### `?? … cannot read this: write a size, such as 12 TB`

**Cause:** The cell holds words, a range or a unit the check does not know, such as "about 12", "10-12 TB" or "12T"

**Fix:** Write one number and a unit from the list in step 2: `12 TB`, `1.5 GB/s`, `12 Gbit/s`, `3.7 lakh`. Giving a range is a good habit in an interview, but the worksheet records the single number you would commit to.

### `FAIL: heading "8. Failures" is missing` or `no answer` next to a heading

**Cause:** A heading was renamed or deleted, or the answer is still inside a `<!-- -->` comment or only on the canvas

**Fix:** Copy the heading back exactly from `check/design-headings.txt` (for example `## 8. Failures`) and write the answer under it, outside the comment markers. The canvas keeps your drawing in the browser; the check reads only the Markdown file.

## Clean-up

Nothing to stop: the lab starts no containers or services. Your canvas drawing stays in this browser under the course's storage key; export it as PNG or SVG from the canvas if you want a copy next to `sangampaste-design.md`. Keep the lab folder: the module review's mini-round and the phase checkpoint use the same habits.

## Reflection

Which single number decided where SangamPaste keeps the paste text, and how would your design change if pastes averaged 1 MB instead of 10 KB?
