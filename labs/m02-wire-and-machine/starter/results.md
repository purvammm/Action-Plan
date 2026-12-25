# Results: the wire and the machine

<!--
Fill in the Number column with your own measurement and the last column with ONE sentence that explains it: what
the number measures and why it has that size (a round trip, a cache, a key share, a pool limit, the disk).
Rows 1 to 16 come from `bash starter/wire.sh` (lab steps 2 and 3), rows 17 to 21 from the Java benchmarks (step 6).

- Write plain numbers, such as 12.5, 1,565 or 0; the Unit column already has the unit.
- Keep every row and the five columns, and do not use the | character inside a cell.
- verify.sh checks that every row has a number and an explanation of at least six words in one sentence.
-->

| # | Measurement | Number | Unit | One-sentence explanation |
|---|---|---|---|---|
| 1 | DNS: first lookup through your resolver |  | ms |  |
| 2 | DNS: the same lookup again a moment later |  | ms |  |
| 3 | DNS: the answer straight from an authoritative server |  | ms |  |
| 4 | HTTP/1.1: TCP handshake |  | ms |  |
| 5 | HTTP/1.1: TLS 1.3 handshake |  | ms |  |
| 6 | HTTP/1.1: request to first byte, after the handshakes |  | ms |  |
| 7 | HTTP/1.1: time to first byte from the start |  | ms |  |
| 8 | HTTP/2: time to first byte from the start |  | ms |  |
| 9 | HTTP/3: QUIC and TLS handshake together |  | ms |  |
| 10 | HTTP/3: time to first byte from the start |  | ms |  |
| 11 | A second request on the same HTTP/2 connection: time to first byte |  | ms |  |
| 12 | Four parallel requests over HTTP/1.1: connections opened |  | connections |  |
| 13 | Four parallel requests over HTTP/2: connections opened |  | connections |  |
| 14 | TLS 1.3: ClientHello with the default key share (X25519MLKEM768) |  | bytes |  |
| 15 | TLS 1.3: ClientHello with classical X25519 only |  | bytes |  |
| 16 | TLS 1.3: Certificate message (the chain the server sent) |  | bytes |  |
| 17 | 10,000 tasks blocking 100 ms on a pool of 200 platform threads |  | s |  |
| 18 | The same 10,000 tasks on one virtual thread each |  | s |  |
| 19 | Peak OS threads during the virtual-thread run |  | threads |  |
| 20 | 100-byte writes without force |  | µs per write |  |
| 21 | 100-byte writes with a force after each (median) |  | ms per write |  |

## Where I measured

<!-- One or two lines, not checked: the machine, Windows 11 with WSL 2 or another system, Wi-Fi or a cable, the
city, and the Cloudflare data centre that answered (wire.sh prints it). -->
