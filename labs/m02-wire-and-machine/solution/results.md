# Results: the wire and the machine

<!--
The model answer: numbers from one run on the course's build machine on 25 December 2026, with the raw output in
solution/raw-output.txt. Your numbers will differ; the explanations show the kind of sentence each row needs.
-->

| # | Measurement | Number | Unit | One-sentence explanation |
|---|---|---|---|---|
| 1 | DNS: first lookup through your resolver | 9 | ms | The local resolver at 127.0.0.11 had no copy yet, so the 9 ms is its trip to the upstream resolver and possibly on to Cloudflare's name servers. |
| 2 | DNS: the same lookup again a moment later | 0 | ms | The second query was answered from the resolver's cache, which dig reports as 0 ms because it rounds to whole milliseconds. |
| 3 | DNS: the answer straight from an authoritative server | 9 | ms | Asking Cloudflare's anycast name server directly skips every cache, so this is one network round trip, which varied from under 1 ms to 9 ms between runs here. |
| 4 | HTTP/1.1: TCP handshake | 1.3 | ms | The TCP handshake costs one round trip, and Cloudflare's IAD data centre is only about a millisecond from this machine in Northern Virginia. |
| 5 | HTTP/1.1: TLS 1.3 handshake | 7.9 | ms | TLS 1.3 adds just one round trip, so most of the 7.9 ms is work on the two machines: loading the CA bundle, the key exchange and checking the certificate chain. |
| 6 | HTTP/1.1: request to first byte, after the handshakes | 11.4 | ms | With the connection ready, the request costs one round trip plus the edge's time to build the response, and that server time dominates at this distance. |
| 7 | HTTP/1.1: time to first byte from the start | 25.4 | ms | The total is the sum of the steps before it: 4.8 ms of name lookup inside curl, 1.3 ms of TCP, 7.9 ms of TLS and 11.4 ms for the request. |
| 8 | HTTP/2: time to first byte from the start | 26.4 | ms | HTTP/2 pays the same TCP and TLS round trips as HTTP/1.1 on a new connection, so its first byte arrives at about the same time. |
| 9 | HTTP/3: QUIC and TLS handshake together | 9.3 | ms | QUIC finishes transport and TLS in one combined round trip, but with a 1 ms round trip the saving is invisible and the 9.3 ms is mostly cryptography and QUIC's own CPU work. |
| 10 | HTTP/3: time to first byte from the start | 23.9 | ms | HTTP/3 beat HTTP/1.1 and HTTP/2 by only 1.5 to 2.5 ms because the round trip that QUIC saves is about a millisecond from this machine. |
| 11 | A second request on the same HTTP/2 connection: time to first byte | 4.6 | ms | On the reused connection there is no DNS, TCP or TLS left to do, so the first byte costs one round trip plus the server's time. |
| 12 | Four parallel requests over HTTP/1.1: connections opened | 4 | connections | HTTP/1.1 carries one request at a time on a connection, so curl opened four connections, with four handshakes, to run four requests in parallel. |
| 13 | Four parallel requests over HTTP/2: connections opened | 1 | connections | HTTP/2 multiplexes the four requests as streams on one connection, so only one TCP and one TLS handshake were paid. |
| 14 | TLS 1.3: ClientHello with the default key share (X25519MLKEM768) | 1,565 | bytes | The hybrid X25519MLKEM768 share carries a 1,184-byte ML-KEM key next to the 32-byte X25519 one, which makes the ClientHello larger than one 1,460-byte TCP segment. |
| 15 | TLS 1.3: ClientHello with classical X25519 only | 313 | bytes | With only the 32-byte X25519 share the ClientHello shrinks by 1,252 bytes, which is what the post-quantum protection costs the client on the wire. |
| 16 | TLS 1.3: Certificate message (the chain the server sent) | 2,519 | bytes | The server sent three certificates (cloudflare-quic.com, the WE1 intermediate and GTS Root R4 cross-signed by GlobalSign), most of the 3,913 bytes it sent during the handshake. |
| 17 | 10,000 tasks blocking 100 ms on a pool of 200 platform threads | 5.04 | s | Little's law caps a pool of 200 threads at 200 ÷ 0.1 s = 2,000 tasks a second, so 10,000 tasks need at least 5 s, and the pool took 5.04 s. |
| 18 | The same 10,000 tasks on one virtual thread each | 0.16 | s | Each blocked virtual thread unmounts from its carrier while it sleeps, so all 10,000 waited at the same time and the run took little more than one 100 ms wait. |
| 19 | Peak OS threads during the virtual-thread run | 16 | threads | Virtual threads run on one carrier thread per core, eight here, plus the JVM's own threads, so 10,000 waiting tasks needed only 16 OS threads. |
| 20 | 100-byte writes without force | 1.98 | µs per write | A write without force only copies 100 bytes into the kernel's page cache, a system call of about 2 µs whose record would not survive a power cut. |
| 21 | 100-byte writes with a force after each (median) | 2.11 | ms per write | A force waits until the storage device confirms the record and the file's new size, so each commit took about 2 ms, about 1,000 times a buffered write. |

## Where I measured

The course's build machine: a Linux virtual machine in AWS us-east-1 (Northern Virginia) with 8 cores, about a millisecond from Cloudflare's IAD data centre, on 25 December 2026; the write benchmark ran on XFS over an NVMe-attached volume. From WSL 2 on a home connection in Pune, round trips to the nearest Cloudflare data centre are typically 10 to 40 ms, so rows 3 to 11 grow and the round trip that HTTP/3 saves becomes visible.
