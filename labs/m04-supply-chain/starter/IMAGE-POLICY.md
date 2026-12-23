# SeatSaathi container image policy

Owner: platform team (Priya). Applies to every image deployed to `seatsaathi-dev` and `seatsaathi-prod`.

Answer each prompt in a few bullet points, then delete the prompt. Keep the whole
policy to one page (250 to 800 words); `verify.sh` checks both.

## Base images

> Write: which base images are allowed and why, who may add a new one, and how often images are rebuilt.

## Pinning

> Write: how base images, CI actions and CI tools are pinned, and how the pins are kept up to date.

## Scanning and the gate

> Write: which scanners run, on what (tag or digest), when, and exactly which findings block a release.

## VEX and exceptions

> Write: when a VEX statement is acceptable, who approves it, where it is stored, and when exceptions expire.

## Signing and verification

> Write: how images are signed in CI and on laptops, which identity or key clusters trust, and where verification happens.

## CI pipeline

> Write: the rules every workflow follows: triggers, token permissions, secrets and how tools are installed.

## Secrets and incidents

> Write: how secrets reach builds, and what happens, in what order, when one may have been exposed.

## Ownership and review

> Write: who owns each image, the time limits for fixing findings, and when this policy is reviewed.
