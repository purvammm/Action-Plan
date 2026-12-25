<!-- Generated from src/content/m01/lab.yaml by tools/gen-lab-docs.mjs; edit the YAML -->

# Lab: estimation sprint

Module 1, *Estimation basics* · 60 minutes · Memory: About 200 MB

## Goal

Estimate three SangamOne prompts in the calculator and compare them with lesson 1.1, *Requests per second from daily users*.

## Set-up

Open the course page and the estimator. No containers are needed.

## Steps

### 1. Read the prompts

Open `starter/estimates.csv` and read the three prompts.

### 2. Estimate and check

Fill in each estimate, then run the check:

```bash
./verify.sh
```

## Expected output

The check prints three rows and a final `PASS` line.

The full expected output is in [`expected-output.txt`](expected-output.txt).

## Verify

Run `./verify.sh` (or `./verify.ps1` in PowerShell). PASS means every estimate is within a factor of two.

## Done when

Done when all three estimates fall within a factor of two of the model values.

## If something goes wrong

### `./verify.sh: Permission denied`

**Cause:** The script lost its executable bit

**Fix:** Run `chmod +x verify.sh`.

### FAIL: row 2 is empty

**Cause:** An estimate is missing

**Fix:** Fill in every row of `starter/estimates.csv`.

### FAIL: row 1 is off by more than two times

**Cause:** The peak factor was left out

**Fix:** Multiply the average by 3 before you write the value.

## Clean-up

Nothing to stop: the lab runs no services.

## Reflection

Which input moved your estimates the most?
