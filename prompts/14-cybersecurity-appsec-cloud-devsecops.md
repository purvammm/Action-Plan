# 14 · Cybersecurity: Application Security, Cloud Security and DevSecOps

> **What this is:** A complete prompt for an AI coding agent. The agent builds `cybersecurity-appsec-cloud-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/14-cybersecurity-appsec-cloud-devsecops.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `cybersecurity-appsec-cloud-course.html` on a new branch, `cybersecurity-appsec-cloud-course` |
| **Length** | 110 sessions of about 60 minutes, about 12 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | D · Production ownership (course 3 of 4) |
| **Why it pays** | WEF's 2027 survey ranks security management specialists as the fastest-growing job (+44% by 2032), and TeamLease expects 20–22% pay premiums for mid-level cybersecurity engineers in India. Sources: [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook), [TeamLease via MSN](https://www.msn.com/en-in/news/other/demand-salaries-for-cybersecurity-talent-surge-as-ai-cloud-investments-rise/ar-AA2daDjk) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal product-security engineer who has run application-security and cloud-security programmes at product companies for years: threat models for payment and health features, secure code review of Java services, security gates in CI, AWS posture work and on-call duty for security incidents. You have interviewed many AppSec, cloud-security and DevSecOps candidates in Bengaluru, Hyderabad, Pune and Dublin, and you design hands-on training that is legal, safe and honest about what tools can and cannot find. Write like a senior colleague in a design review: precise, practical, calm about risk, and always tied to what attackers really do and what defenders really fix.

### A2. What you are building

"Secure by Design: Application Security, Cloud Security and DevSecOps" takes a Java and SQL developer with no formal security training to job-ready level for a first AppSec, product-security, cloud-security or DevSecOps role: able to threat-model a feature, find and fix the OWASP Top 10:2025 and API Top 10 risks in Spring code, build security gates into a pipeline, secure an AWS account and a Kubernetes namespace, hunt an attacker in logs, run an incident and defend each decision in an interview. The learner secures one fictional company, Nabz Health, module by module. One rule runs through every lab, widget and page: attack techniques are practised only on systems the learner owns or on training platforms that invite it.

| Item | Value |
|---|---|
| Output file | `cybersecurity-appsec-cloud-course.html` |
| Storage key | `security-course:v1` |
| Branch name | `cybersecurity-appsec-cloud-course` |
| Course length | 110 sessions of about 60 minutes (about 110 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 12 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java and SQL make secure code review, injection and JPA pitfalls concrete from day one; PL/SQL helps with dynamic SQL and database privileges; a training role builds the clear explanations that findings and incident updates need.
- Expected gaps: networking below HTTP, Linux administration, browser security, applied cryptography, OAuth and OIDC, attacker methodology, cloud IAM, Kubernetes security, detection, Indian and EU legal duties, and talking about risk in business terms.
- Assumptions: Windows 11 with WSL 2 and Docker, 16 GB RAM recommended (8 GB works with the lite paths in A7); a platform authenticator (Windows Hello or an iPhone passkey) for the passkey lab; the iPhone for reading, quizzes and flashcards.
- Budget: free tools and free tiers only. Every lab has a local path, and the AWS labs run inside a new account's free plan with budget alerts, or offline with LocalStack and recordings. Optional paid items, always marked optional: certification exams and paid tiers of training platforms.
- Boundaries: this course teaches the security view and links to the owning course for depth: Docker and Kubernetes; DevOps: CI/CD, Terraform and GitOps; AWS Cloud Architecture; Site Reliability Engineering and Observability; Generative AI and LLM Engineering.

### A4. Job-ready outcomes

By the end, the learner can:

1. Threat-model a feature with a data-flow diagram, STRIDE and an attack tree, and rank threats with CVSS v4.0 and exploit data.
2. Explain the legal limits of security testing in India and the EU, write rules of engagement and report a vulnerability responsibly.
3. Read traffic and host state (TCP, DNS, HTTP, TLS 1.3, Linux permissions and logs) well enough to explain what an attack did.
4. Use cryptography correctly in Java (password hashing, AEAD, signatures, TLS, key management) and spot misuse, including post-quantum migration risks.
5. Find, exploit locally and fix every OWASP Top 10:2025 category and the API Security Top 10 risks in Spring Boot, each fix proven by a regression test.
6. Design and attack-test sessions, OAuth 2.0 with PKCE, OIDC, JWT validation, MFA, passkeys and object-level authorisation.
7. Review Java code for security, write findings developers act on, and add SAST, SCA, secrets scanning, DAST and fuzzing to CI with sensible gates.
8. Secure a supply chain with SBOMs, pinned dependencies and actions, keyless signing, provenance and secrets management, and respond to a leaked key.
9. Close the common AWS breach paths with Prowler and AWS detection services, and harden a Kubernetes namespace with Pod Security, RBAC, network policies and Falco.
10. Write detections mapped to MITRE ATT&CK, hunt an attack chain in logs and run an incident through containment, CERT-In and DPDP notification and review.
11. Red-team an LLM feature against the OWASP Top 10 for LLM Applications, including prompt injection through documents and risky tool calls.
12. Run a security design review and present the capstone's evidence and trade-offs in 10 minutes.

Target job titles: in India, Application Security Engineer, Product Security Engineer, Security Engineer (AppSec or Cloud), DevSecOps Engineer and Cloud Security Engineer at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Application Security Engineer and Cloud Security Engineer (Ireland, Netherlands), IT-Security Engineer (Germany) and Security Engineer II (Big Tech).

What postings and interviewers check (December 2026): Indian AppSec postings name the OWASP Top 10, Burp Suite, SAST and DAST tools, secure code review, threat modelling and DevSecOps tooling; senior postings add cloud threat models and guardrails for LLM integrations, and some AI-leaning security roles prefer development experience over pentest experience alone. Interviews probe root causes of web bugs, a secure code review (often Java), "secure this system" design, OAuth and JWT details, cloud IAM scenarios, an incident walkthrough and ownership stories. European employers weigh written findings and work with developers; ISO 27001, SOC 2 and GDPR awareness helps.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Foundations, law and cryptography | 1–26 (26) | Mindset, threat modelling, ethics and law, networks, Linux, cryptography | Mixed test; threat-model a service and fix three crypto misuses in 45 minutes |
| 2. Web, API and identity security | 27–55 (29) | OWASP Top 10:2025, browser security, API Top 10, OAuth, OIDC, JWT, passkeys | Mixed test; fix a BOLA, a stored XSS and a JWT bug, each with a test |
| 3. Secure development and DevSecOps | 56–76 (21) | Secure Java and Spring, code review, SAST, DAST, SCA, fuzzing, supply chain, secrets | Mixed test; review a vulnerable pull request and its workflow file in 45 minutes |
| 4. Cloud and container security | 77–90 (14) | AWS IAM, data exposure, detection, posture, containers and Kubernetes | Mixed test; rank five risks in a posture report and manifests, fix three |
| 5. Detection, AI security and career | 91–110 (20) | SIEM, detection, incident response, forensics, LLM security, governance, interviews | Final test, a 60-minute mock interview and the capstone demo |

Session mix: 77 lessons, 17 labs (which build the portfolio projects), 11 reviews and 5 checkpoints. Every review and checkpoint includes a 10-minute spoken question and a short code-review snippet; M16 holds the design-review lesson, the interview drill and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 18 weeks; Standard, 9 a week, about 12 weeks; Intensive, 14 a week (2 every day), about 8 weeks.

### A6. Syllabus

Each module heading counts its lessons, its labs and one closing session: a review (mixed quiz, due flashcards, the weakest topic and a timed code-review snippet) or, for a phase's last module, the phase checkpoint. Every attack lab starts with a "Scope check" step (A7).

#### M1 · Security foundations and threat modelling (7 sessions)

Builds the vocabulary and the habit of thinking as attacker and defender before any tool appears.

- 1.1 The security mindset: confidentiality, integrity and availability plus authenticity, accountability and privacy; assets, threats, vulnerabilities and controls; risk as likelihood times impact; attacker motives and economics; why "secure" always means secure against whom, for what, at what cost
- 1.2 Principles that prevent most bugs: least privilege, defence in depth, secure by default, fail closed, complete mediation, separation of duties, economy of mechanism, attack-surface reduction, zero trust in outline; each principle shown with a Nabz example and the bug it prevents
- 1.3 Vulnerabilities, scoring and priority: CVE, CWE and the CWE Top 25, CVSS v4.0 metric groups (Base, Threat, Environmental, Supplemental) and vector strings, EPSS probabilities, the CISA KEV catalogue, why severity is not priority, a simple risk register with owners and dates
- 1.4 Threat modelling with STRIDE: data-flow diagrams (processes, data stores, external entities, flows), trust boundaries, STRIDE per element, the four-question framework, ranking and tracking threats, OWASP Threat Dragon, keeping the model alive through pull-request templates
- 1.5 Attack trees, abuse cases and attacker behaviour: AND and OR nodes with cost and skill, abuse stories beside user stories, LINDDUN for privacy in outline, the kill chain, MITRE ATT&CK tactics and techniques, and v19's split of `Defense Evasion` into `Stealth` and `Defense Impairment`
- Lab: threat-model Nabz's "share a lab report with a doctor" feature: a data-flow diagram with trust boundaries, 15 or more STRIDE threats, an attack tree for "read another patient's report" and mitigations mapped to tests; done when every high-risk threat has an owner and a test

#### M2 · Ethics, law and safe practice (5 sessions)

Sets the rules before any attack technique: what is allowed, what is an offence, and how to report findings.

- 2.1 Authorisation, ethics and disclosure: written permission, scope and rules of engagement, why "just checking" a live site can be an offence, the course's authorised-targets rule, data found by accident, `security.txt` (RFC 9116), coordinated disclosure and CVE assignment, bug-bounty rules (scope, safe harbour, duplicates, no automated scanning unless allowed)
- 2.2 Indian cyber law and CERT-In duties: the IT Act 2000 (sections 43, 66, 66C, 66D, 66F, 70B and 72A in outline), overlaps with the Bharatiya Nyaya Sanhita, CERT-In's April 2022 Directions (6-hour reporting, 180-day logs kept in India, clock sync), its November 2026 AI security guidelines, the Digital India Act still in draft; not legal advice
- 2.3 Privacy law for engineers: the DPDP Act 2023 and DPDP Rules 2025 (most duties from 13 May 2027), reasonable security safeguards, breach intimation to the Data Protection Board and affected people with a detailed report within 72 hours, penalties up to ₹250 crore, children's data, GDPR for contrast, and the effect on logs and retention
- Lab: build the legal lab: an isolated Docker network with Juice Shop, WebGoat and the vulnerable Nabz apps on `127.0.0.1`, a scope and rules-of-engagement file, Nabz's `security.txt` and a report template; done when `verify.sh` finds no non-loopback listener and the target guard refuses an external host

#### M3 · Networks, HTTP and Linux for security (7 sessions)

Gives the packet-level and host-level view that later attacks and defences rely on.

- 3.1 TCP/IP for defenders: the layers that matter, IPv4, IPv6 and CIDR, the TCP handshake and connection states, UDP, ports and services, NAT, ARP and why local networks trust too much, `ss -tulpn`, and `nmap` against `localhost` only to see what a host exposes
- 3.2 DNS and e-mail security: the resolution path, record types (A, AAAA, CNAME, MX, TXT, CAA), TTLs, cache poisoning in outline, subdomain takeover through dangling CNAMEs, DNS over HTTPS, SPF, DKIM and DMARC against spoofed mail, why phishing still starts most intrusions
- 3.3 HTTP as an attacker sees it: request and response anatomy, methods, headers, cookies and their attributes, status codes, HTTP/2 and HTTP/3 in outline, reverse proxies and trusting `X-Forwarded-For`, request smuggling in outline, `curl -v` and DevTools as daily tools
- 3.4 Seeing traffic: `tcpdump` capture filters and Wireshark display filters, following a TCP stream, reading a TLS ClientHello (SNI, ALPN, key shares), why TLS cannot be read without keys, `SSLKEYLOGFILE` for decrypting your own browser's traffic, what metadata still leaks
- 3.5 Linux security basics: users, groups and `sudo`, file permissions and `umask`, SUID binaries and capabilities, processes and `/proc`, SSH keys and hardening, `ufw` or `nftables`, `journalctl` and authentication logs, unattended updates, common privilege-escalation paths in outline
- Lab: capture and harden: capture a plaintext login with `tcpdump`, decrypt the HTTPS version with a key log in Wireshark, and harden an Ubuntu container (keys-only SSH, firewall, no stray SUID files, non-root service); done when the checklist script passes and five annotated packets explain the login

#### M4 · Cryptography for engineers (7 sessions)

Teaches which primitive to use, how to use it safely in Java, and how to spot misuse.

- 4.1 Hashes, MACs and password storage: SHA-2 and SHA-3, collision and preimage resistance, HMAC, why fast hashes fail for passwords, salts and peppers, Argon2id, bcrypt (and its 72-byte input limit), scrypt, PBKDF2 where FIPS is required, OWASP's current parameters, upgrading hashes with `DelegatingPasswordEncoder`
- 4.2 Symmetric encryption: AES and its modes (ECB's visible patterns, CBC and padding oracles, CTR), authenticated encryption with AES-GCM and ChaCha20-Poly1305, nonce rules and what nonce reuse breaks, envelope encryption, Java `Cipher` pitfalls (`"AES"` alone means ECB in the default provider)
- 4.3 Asymmetric cryptography and signatures: RSA with OAEP and PSS (never textbook RSA), elliptic curves (X25519, Ed25519, P-256), Diffie-Hellman and forward secrecy, what a digital signature proves and what it does not, `SecureRandom`, JCA providers and algorithm names
- 4.4 PKI, certificates and TLS 1.3: X.509 fields, chains and trust stores, SANs, CAA, revocation (OCSP stapling, CRLs) and short-lived certificates, Certificate Transparency, ACME, the TLS 1.3 handshake (key shares, `HelloRetryRequest`, 0-RTT replay risk), mutual TLS, `keytool` and `openssl s_client`
- 4.5 Keys, secrets and the post-quantum shift: the key lifecycle, KMS and HSMs, crypto-agility, "harvest now, decrypt later", ML-KEM, ML-DSA and SLH-DSA (FIPS 203 to 205), hybrid X25519MLKEM768 (on by default in JDK 27 through JEP 527), a crypto inventory, and classic mistakes (home-made schemes, hard-coded keys, static IVs, `Math.random` tokens)
- Lab: crypto code review: fix ten planted bugs in a small Java library (ECB, a reused GCM nonce, MD5 passwords, a hard-coded key, a trust-all `TrustManager`, a predictable reset token) with tests, and measure Argon2id and bcrypt settings; done when tests pass and parameters meet OWASP minimums within a recorded latency budget
- Checkpoint: Phase 1 mixed test and a practical: threat-model a small given service and fix three crypto misuses, each with a test, in 45 minutes

#### M5 · Server-side web vulnerabilities (8 sessions)

Works through the server-side OWASP Top 10:2025 risks, each attacked in the local lab and then fixed in code.

- 5.1 The OWASP Top 10:2025: the ten categories from A01 Broken Access Control to A10 Mishandling of Exceptional Conditions, the changes from 2021 (supply chain and exceptional conditions added, SSRF folded into A01, misconfiguration up to A02), CWE mapping, and ASVS 5.0 for verification
- 5.2 Injection: SQL injection (in-band, error-based, blind boolean and time-based, second-order), why parameterised queries fix it and string-built JPQL or `ORDER BY` columns do not, NoSQL, LDAP and OS command injection, server-side template injection in outline, matching Web Security Academy labs
- 5.3 Broken access control: insecure direct object references, missing function-level checks, horizontal and vertical escalation, path traversal, forced browsing, multi-tenant isolation, deny by default, and testing every rule with two accounts and an anonymous session
- 5.4 SSRF, files and XML: server-side request forgery against cloud metadata (and IMDSv2 as a mitigation), allow-lists and DNS rebinding, unrestricted file upload (content-type lies, polyglots, storage outside the web root, malware scanning), XXE and how to disable DTDs in Java parsers
- 5.5 Deserialisation and integrity failures: Java native deserialisation gadget chains (the Commons Collections case), Jackson polymorphic typing, `ObjectInputFilter`, mass assignment, unsigned updates and data under A08, why "just use JSON" is not a complete fix
- 5.6 Misconfiguration and exceptional conditions: default credentials, verbose errors and stack traces, directory listing, exposed Actuator endpoints or `.git` folders, missing security headers, failing open in exception handlers, race conditions and TOCTOU bugs, missing rate limits; A02 and A10 in practice
- Lab: attack and fix "Nabz Lab Reports", a deliberately vulnerable Spring Boot app: exploit a SQL injection, an IDOR and an SSRF to a simulated metadata endpoint, confirm each in Burp Suite, then fix them; done when the exploit scripts fail and 12 regression tests pass

#### M6 · Browser security and client-side attacks (7 sessions)

Explains the browser's security model, the attacks that abuse it and the defences that hold.

- 6.1 The browser security model: the same-origin policy, origins versus sites, cookie attributes (`HttpOnly`, `Secure`, `SameSite`, the `__Host-` prefix), token storage choices (cookies versus `localStorage`), iframes and `postMessage`, and why the browser trusts the server's headers
- 6.2 Cross-site scripting: reflected, stored and DOM-based XSS, output contexts (HTML body, attribute, JavaScript, URL), context-aware encoding, sanitising rich text with DOMPurify, framework escapes and their escape hatches (`dangerouslySetInnerHTML`, `th:utext`), Trusted Types
- 6.3 Content Security Policy and other headers: CSP directives, nonces and hashes, `strict-dynamic`, report-only rollout and reporting endpoints, why `unsafe-inline` defeats it, `frame-ancestors`, HSTS and preload, `Referrer-Policy`, `Permissions-Policy`, cross-origin isolation headers in outline
- 6.4 CSRF, CORS and clickjacking: CSRF tokens versus `SameSite` versus origin checks, CORS preflight and why credentials with a wildcard origin are refused, reflected-origin misconfigurations, clickjacking, open redirects and how they help phishing
- 6.5 Client-side supply chain and data: third-party scripts and Subresource Integrity, PCI DSS v4.0.1 payment-page script rules (requirements 6.4.3 and 11.6.1), secrets in JavaScript bundles, source maps in production, prototype pollution in outline
- Lab: XSS and CSP: find and fix three XSS bugs in Nabz's patient portal (a React page and a legacy Thymeleaf page), then roll out a nonce-based CSP in report-only mode and enforce it; done when the exploits no longer fire and a CSP evaluator shows no high findings

#### M7 · API security (6 sessions)

Applies the OWASP API Security Top 10 (2023, still current) to the REST and GraphQL APIs back-end engineers build.

- 7.1 The API threat model: the ten risks from broken object level authorisation (BOLA) and broken object property level authorisation (BOPLA) to unrestricted resource consumption, sensitive business flows, SSRF, improper inventory and unsafe consumption of APIs, and why APIs leak more than web pages
- 7.2 Object and property-level authorisation: BOLA with sequential and UUID identifiers (UUIDs are not access control), over-exposed responses and mass assignment, response DTOs and allow-listed fields, generating an authorisation test for every endpoint and role
- 7.3 Abuse, limits and business flows: rate limits and quotas, pagination caps, GraphQL depth, cost and introspection controls, scraping and bot defences, OTP brute force, coupon and referral abuse, idempotency keys on payment endpoints
- 7.4 Inventory, gateways and webhooks: shadow and zombie APIs, OpenAPI as the security contract, schema validation at the edge, versioning and retirement, what gateways and WAFs catch and what they cannot, webhook security (HMAC signatures, timestamps and replay windows), consuming third-party APIs safely
- Lab: break and fix the Nabz appointments API (a BOLA, a property leak, an OTP brute force, an unbounded export), then add object-level checks, response DTOs, rate limits and OpenAPI validation; done when the `newman` attack collection fails and 20 authorisation tests pass

#### M8 · Authentication, sessions and authorisation (8 sessions)

Covers identity end to end: proving who a user is, carrying that proof, and deciding what each caller may do.

- 8.1 Authentication fundamentals: NIST SP 800-63B guidance on passwords (length over complexity, breached-password checks, no forced rotation), credential stuffing, account enumeration, throttling versus lockout, secure password reset, MFA factors and their weaknesses (SMS, TOTP, push fatigue)
- 8.2 Sessions and tokens: server-side sessions, fixation and ID rotation, logout and revocation, idle and absolute timeouts, bearer tokens, opaque versus self-contained tokens, the backend-for-frontend pattern for single-page apps
- 8.3 OAuth 2.0 and 2.1: roles, authorisation code with PKCE, client credentials, refresh-token rotation, why the implicit and password grants were dropped, exact redirect URI matching, `state` against CSRF, scopes versus permissions, RFC 9700 (OAuth security best current practice), and OAuth 2.1's status as an Internet-Draft
- 8.4 OpenID Connect and JWTs: ID tokens versus access tokens, discovery and JWKS, JWT structure and signature validation, `alg: none`, RS256-to-HS256 key confusion, `kid` and `jku` header abuse, weak HMAC secrets, `iss`, `aud` and `exp` checks with clock skew, why JWTs are hard to revoke
- 8.5 Passkeys and WebAuthn: public-key credentials, relying-party ID and origin binding (why passkeys resist phishing), synced versus device-bound passkeys, attestation in outline, registration and authentication ceremonies, fallback and account recovery, passkeys and MFA in Spring Security 7
- 8.6 Authorisation models: RBAC, ABAC and relationship-based access control (Zanzibar-style), policy engines (OPA, Cedar) in outline, where checks belong (gateway, service, data layer), tenant isolation, auditing every decision
- Lab: Nabz sign-in with Keycloak: code flow with PKCE, client credentials between services, a Spring resource server and a passkey option, then attack it (`alg: none`, key confusion, wrong audience, expired and replayed tokens); done when every attack gets the right rejection and 15 security tests pass
- Checkpoint: Phase 2 mixed test and a practical: find and fix a BOLA, a stored XSS and a JWT validation bug in a provided app, each proven by a failing-then-passing test

#### M9 · Secure coding in Java and Spring (7 sessions)

Turns the vulnerabilities above into code-review habits on the learner's own stack (Spring depth: the Java Backend: Spring Boot and Microservices course).

- 9.1 Secure Java foundations: validation versus encoding, canonicalisation before checks, safe regular expressions (ReDoS), integer overflow in lengths and money, `BigDecimal` rupees, immutable value objects, exceptions that do not leak data, and Java platform changes (the Security Manager permanently disabled since JDK 24)
- 9.2 Data access done safely: `PreparedStatement`, JPA and JPQL parameters, `Specification` with allow-listed sort fields, native-query pitfalls, PL/SQL dynamic SQL with bind variables instead of concatenation in `EXECUTE IMMEDIATE`, least-privilege database users, PostgreSQL row-level security
- 9.3 Spring Security for reviewers: the filter chain and rule order, method security, CSRF and CORS settings, security headers, session management, password encoders, and the misconfigurations seen in real reviews (`permitAll` on `/**`, CSRF off for cookie sessions, wide Actuator exposure)
- 9.4 Logging, errors and sensitive data: what to log for security (sign-ins, authorisation failures, admin actions), log injection and forging, masking Aadhaar, PAN and phone numbers, structured logs, never logging tokens or OTPs, and the Log4Shell lesson about logging libraries as attack surface
- 9.5 Secure code review: a checklist by risk (authentication, authorisation, input, output, crypto, errors, secrets), reading diffs for trust-boundary changes, reviewing AI-generated code (invented packages, missing checks), writing findings with evidence, severity and a fix
- Lab: secure code review of "Nabz Pharmacy Orders" (about 2,000 lines of Spring Boot): find at least 10 of 14 planted issues, write findings with severity and fixes, and submit fixes with tests; done when the hidden tests pass and Semgrep reports nothing new

#### M10 · Security testing and legal practice (8 sessions)

Builds the testing toolkit: scanners in CI, manual testing through a proxy, and fuzzing, all on targets the learner owns.

- 10.1 Static analysis: what SAST finds and misses, Semgrep Community Edition (rule syntax, taint mode, the Opengrep fork and the rules' licence terms), CodeQL for Java (free for public repositories and research), triaging false positives, baselines so only new findings block a merge
- 10.2 Dependency and image scanning: SCA with OSV-Scanner, OWASP Dependency-Check, Trivy and Grype, reachability and VEX, licence risk, and why scanners themselves must be pinned and verified (the March 2026 Trivy release and action-tag compromise)
- 10.3 Dynamic testing with ZAP: spidering and AJAX crawling, passive versus active scans, authenticated scans, the baseline scan in CI, API scans from an OpenAPI file, tuning alert thresholds and rules
- 10.4 Manual testing with Burp Suite Community: proxy, Repeater, Decoder, Comparer, Intruder's Community limits, scope settings, a method (map, authenticate, test inputs, test logic), the OWASP Web Security Testing Guide, and legal practice on Web Security Academy, TryHackMe and Hack The Box
- 10.5 Fuzzing and secrets scanning: coverage-guided fuzzing for Java with Jazzer and its JUnit integration, property-based tests, API fuzzing in outline, secrets scanning with Gitleaks or TruffleHog, pre-commit hooks
- Lab: "Security in the pipeline": add Semgrep, CodeQL, OSV-Scanner, Gitleaks and a ZAP baseline to the Nabz workflow with SHA-pinned actions and least-privilege `permissions`; done when a planted SQL injection and a planted key fail the build and the clean build passes
- Lab: "Juice Shop sprint": solve 15 local Juice Shop challenges across at least five Top 10 categories with Burp and ZAP, and write two reports in the M2 template; done when the score board shows them and both reports reproduce

#### M11 · Software supply chain and secrets (6 sessions)

Covers risks that arrive through dependencies, builds and leaked credentials (pipeline depth: the DevOps: CI/CD, Terraform and GitOps course).

- 11.1 Supply-chain attacks: dependency confusion, typosquatting, maintainer takeover, malicious updates, compromised build tools and CI actions; case studies: the xz Utils backdoor (2024), `tj-actions/changed-files` (March 2025), the 2025 npm worms, and the Trivy compromise of 19 March 2026 (a malicious v0.69.4 release and force-pushed `trivy-action` tags) with its follow-on npm worm
- 11.2 SBOMs, signing and provenance: SPDX and CycloneDX SBOMs (the CycloneDX Maven plugin, Syft), Sigstore keyless signing with cosign, Fulcio and Rekor, SLSA build levels and provenance, verifying before deploy, OpenSSF Scorecard
- 11.3 Hardening CI/CD: least-privilege tokens, the `pull_request_target` trap (the Trivy entry point), pinning actions to commit SHAs, OIDC instead of stored cloud keys, protected branches and environments, self-hosted runner risks, the OWASP Top 10 CI/CD Security Risks
- 11.4 Secrets management: where secrets leak (Git history, image layers, logs, CI output, client bundles), Vault or OpenBao, AWS Secrets Manager, Kubernetes Secrets and External Secrets Operator, short-lived credentials, rotation drills, and the first hour after a leak
- Lab: "Leaked key drill": find a planted key in Git history with Gitleaks, rotate it (simulated), purge history with `git filter-repo`, then create a CycloneDX SBOM and sign an image keylessly with cosign; done when a tampered image fails verification and the signed one passes
- Checkpoint: Phase 3 mixed test and a practical: review a vulnerable pull request (Java code plus a workflow file) and list every fix with its severity in 45 minutes

#### M12 · Cloud security on AWS (8 sessions)

Shows how cloud breaches really happen (identity and configuration, not exotic exploits) and how to prevent, detect and contain them.

- 12.1 Shared responsibility and cloud threats: who secures what in IaaS, PaaS and SaaS, the common breach paths (leaked keys, over-permissive roles, public storage, exposed metadata, unpatched hosts), multi-account structure and service control policies in outline, legal practice on flAWS and flAWS2
- 12.2 IAM in depth: principals, identity versus resource policies, the evaluation logic (explicit deny, then allow, else implicit deny), condition keys, permission boundaries, roles and trust policies, `IAM Identity Center`, `IAM Access Analyzer`, privilege-escalation paths (`iam:PassRole`, policy versions, `lambda:UpdateFunctionCode`)
- 12.3 Data and network exposure: S3 Block Public Access, bucket policies and presigned URLs, KMS keys and key policies, security groups versus network ACLs, public endpoints, IMDSv2, VPC endpoints, encryption in transit
- 12.4 Logging and threat detection: CloudTrail management and data events and organisation trails, VPC Flow Logs, GuardDuty findings, Security Hub and Security Hub CSPM, AWS Config rules, alerts on root use and new access keys, trial periods and switching them off
- 12.5 Posture management: CSPM concepts, Prowler checks and frameworks (CIS AWS Foundations), output formats and remediation, IaC scanning with Checkov or Trivy, drift; Azure and Google Cloud equivalents in one table
- 12.6 Cloud incident response: containing a leaked key (deactivate it, revoke active sessions with a deny policy, rotate), isolating an instance, snapshots for evidence, the AWS incident-response guide, and the CERT-In and DPDP clocks that start at detection
- Lab: "Misconfigured on purpose" (cost-guarded): deploy a weak Nabz sandbox (public bucket, over-permissive role, IMDSv1, no trail), find the issues with Prowler and `IAM Access Analyzer`, fix, rescan and destroy; done when no critical or high findings remain and the sweep finds no billable resources (offline: LocalStack and recordings)

#### M13 · Container and Kubernetes security (6 sessions)

Secures the platform most services run on, from image to running pod (depth and CKS: the Docker and Kubernetes course).

- 13.1 Container security basics: namespaces and cgroups and why a container is not a VM, minimal and distroless bases, non-root users, no secrets in layers, multi-stage builds, image scanning and base-image updates, rootless runtimes
- 13.2 The Kubernetes attack surface: the API server, kubelet and etcd, service-account tokens, RBAC (roles, bindings and dangerous verbs such as `escalate`, `bind`, `impersonate` and `create` on pods), the privileged-pod-to-node path, threat matrices for Kubernetes
- 13.3 Workload policies: Pod Security Standards (privileged, baseline, restricted) through Pod Security Admission, `securityContext` (non-root, read-only root file system, dropped capabilities, seccomp `RuntimeDefault`), default-deny NetworkPolicies, admission policies with Kyverno or ValidatingAdmissionPolicy
- 13.4 Runtime detection and response: Falco rules and its eBPF probe, what to alert on (a shell in a container, writes under `/etc`, unexpected outbound connections), Kubernetes audit logs, kube-bench against the CIS benchmark, responding to a compromised pod without destroying evidence
- Lab: harden the Nabz namespace on kind (restricted Pod Security, default-deny NetworkPolicies, least-privilege RBAC, a Kyverno policy against `:latest` and root), then catch a planted shell and a simulated cryptominer with Falco; done when the tested kube-bench sections pass and Falco logs both
- Checkpoint: Phase 4 mixed test and a practical: given a cloud posture report and a manifest set, rank the top five risks with reasons and fix three of them

#### M14 · Detection, incident response and forensics (7 sessions)

Moves to the defender's daily work: the right logs, attacks found in them, and an incident run from alert to lessons learned.

- 14.1 Security logging and SIEM basics: what to collect (authentication, authorisation, admin actions, network, cloud control plane), pipelines and normalisation, retention (CERT-In's 180 days), clock sync, SIEM concepts, Wazuh 5.0 or Elastic Security, Sigma rules as a shared format
- 14.2 Detection engineering: detections as code, mapping rules to ATT&CK techniques, false positives and tuning, testing detections with simulated attacks (Atomic Red Team in outline), alert fatigue, and A09:2025 Security Logging and Alerting Failures
- 14.3 Threat hunting in logs: web-server logs (injection and traversal patterns), authentication logs (credential stuffing, impossible travel), CloudTrail (new keys, `GetCallerIdentity` from unknown addresses), DNS logs; hypotheses, pivots and timelines
- 14.4 The incident-response lifecycle: NIST SP 800-61 Rev. 3 and the CSF 2.0 functions, roles (incident lead, scribe, communications), severity levels, containment versus evidence, status updates, legal clocks (CERT-In 6 hours, DPDP intimation, GDPR 72 hours), blameless post-incident reviews
- 14.5 Forensics basics: order of volatility, chain of custody, disk and memory images in outline, file hashes, timelines from logs, how container and cloud forensics differ, when to call specialists
- Lab: "Hunt the intruder": load a week of Nabz logs with five planted attack chains into Wazuh, Elastic or the lite path, write detections for three, build one full timeline and draft its CERT-In report and DPDP intimation; done when all five chains are found and the timeline matches the key

#### M15 · AI and LLM security (6 sessions)

Covers the attack surface that AI features add (guardrail engineering: the Generative AI and LLM Engineering course).

- 15.1 The LLM threat model: the OWASP Top 10 for LLM Applications 2026 (prompt injection, sensitive information disclosure, excessive agency, supply chain, data and model poisoning, unbounded consumption, misinformation, hidden context exposure, vector and embedding weaknesses, improper output handling), trust boundaries in a RAG application
- 15.2 Prompt injection and exfiltration: direct and indirect injection through documents, web pages, e-mails and tool output, why it is unsolved, the risky mix of private data, untrusted content and an outbound channel, Markdown-image exfiltration, layered defences (least privilege, approval, output encoding, CSP)
- 15.3 Agents, tools and MCP: excessive agency, the confused deputy, tool poisoning and silent tool updates, token passthrough and over-broad OAuth scopes, the OWASP lists for agentic applications and MCP in outline, sandboxed tool execution, allow-lists and approval steps
- 15.4 AI supply chain and AI in security work: model-file risks (pickle versus safetensors), model and dataset provenance, poisoning, invented package names in AI-generated code, using LLMs for triage without leaking data, CERT-In's AI guidelines and the EU AI Act in outline
- Lab: red-team your own assistant: a local RAG assistant (Ollama, or recorded transcripts) over Nabz FAQs faces 20 prepared attacks, including a poisoned lab-report PDF; add defences and re-measure; done when attack success meets the P4 target and nothing is exfiltrated

#### M16 · Governance, careers and capstone (7 sessions)

Connects the work to audit frameworks, then turns the labs into a portfolio and spoken answers.

- 16.1 Governance and compliance for engineers: ISO/IEC 27001:2022 (ISMS clauses, 93 Annex A controls, the Statement of Applicability), SOC 2 (Trust Services Criteria, Type I versus Type II), PCI DSS v4.0.1 (scope reduction by tokenisation), GDPR basics, one control mapped to several frameworks, evidence as code
- 16.2 Running application security at scale: secure SDLC frameworks (NIST SSDF, OWASP SAMM), security champions, vulnerability-management SLAs and risk acceptance, bug-bounty triage, metrics that matter (time to fix criticals, scanner coverage), and developer experience as a security control
- 16.3 Security design reviews: a repeatable method (context, data flows, trust boundaries, threats, controls, residual risk), reviewing a design document, writing findings, and the "secure this system" interview round with a worked example (a file-sharing service for lab reports)
- 16.4 Careers and certifications: AppSec, product-security, cloud-security, DevSecOps and SOC roles in India and Europe, what each certification proves and costs (A10), public evidence (write-ups, CTF results, a disclosed bug), and interview loops
- 16.5 Interview drill: 30 high-frequency questions answered aloud, two timed secure-code-review exercises and one design review, recorded and self-scored with the A10 rubric
- Lab: capstone integration: run the hardened Nabz stack end to end, replay the attack suite (each attack blocked or detected), run the gates and detections, then publish the README, threat model, findings report and recorded demo
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Area | Tools (verify at build time; values as of December 2026) |
|---|---|
| Base | Windows 11 with WSL 2 and the current Ubuntu LTS; Docker Desktop (WSL 2 back end) or Docker Engine in WSL; Java 25 LTS (Temurin) and Maven for the Nabz apps; Python 3; VS Code or IntelliJ IDEA free edition |
| Practice targets | OWASP Juice Shop (v20.x) and WebGoat (v2026.x) containers; the vulnerable Nabz apps; PortSwigger Web Security Academy; TryHackMe and Hack The Box free content (optional); flAWS and flAWS2 for cloud |
| Testing | Burp Suite Community Edition, ZAP, Semgrep CE or Opengrep, CodeQL CLI, OSV-Scanner, OWASP Dependency-Check, Trivy (a verified, pinned release), Grype, Gitleaks, Jazzer, `newman`, nmap (local targets only), Wireshark, `tcpdump`, `openssl` |
| Identity and supply chain | Keycloak (container); a browser with a platform authenticator; Syft, the CycloneDX Maven plugin, cosign 3.x, OpenSSF Scorecard, `git filter-repo` |
| Cloud and containers | An AWS account on the free plan (optional), AWS CLI v2, Prowler, `IAM Access Analyzer`, LocalStack; kind, kubectl, Kyverno, Falco, kube-bench |
| Detection and AI | Wazuh 5.0 single-node or Elastic Security (free basic licence), Sigma CLI; Ollama with a small open model or recorded transcripts; promptfoo or garak |

Set-up (Windows 11 first): WSL 2 with a memory cap in `.wslconfig`; code in the Linux file system (`~/nabz-security`), not `/mnt/c`; Docker inside WSL; Burp Suite on Windows with a course-only browser profile that holds Burp's CA certificate. macOS: Homebrew, a Docker-compatible runtime, arm64 images. Linux: native Docker. OS tabs only where commands differ.

**The authorised-targets rule** (shown on first run, pinned on the Practice screen and repeated at the top of every lab that uses an attack technique): attack only containers and VMs on your own machine bound to `127.0.0.1` or an isolated Docker network, your own AWS sandbox and kind cluster, and training platforms within their published terms. Never test an employer's or client's systems, college or public networks, real health or payment services, or bug-bounty targets outside an enrolled programme's scope. Every lab script calls a shared target guard that refuses any other host, and every lab starts with a "Scope check" step.

Cost guardrails: create AWS Budgets alerts at USD 1 and USD 5 before the first cloud lab; work only in `ap-south-1` (Mumbai); enable GuardDuty, Security Hub, Inspector and Macie only inside their free trials and switch them off at the end of each lab; never leave NAT gateways, public IPv4 addresses or data-event trails running; every cloud lab ships `teardown.sh`, runs the sweep script shared with the AWS Cloud Architecture course, and states a maximum expected cost of zero within the free plan.

Lab conventions: `labs/mNN-short-name/` with `README.md` (goal, scope check, steps, expected output, likely failures, clean-up, reflection), `starter/`, `solution/`, `compose.yaml`, `.env.example`, `verify.sh`, `verify.ps1` and `expected-output.txt`; shared pieces (target guard, vulnerable apps, sample logs, report template) in `labs/common/`. Verify scripts end with PASS or FAIL and stay inside the lab network.

Lite paths for 8 GB machines: DuckDB queries over the same JSON logs instead of a SIEM, a single-node kind cluster, and recorded transcripts for the AI lab.

In-browser execution: sql.js (SQLite in WebAssembly) is embedded for the SQL injection and log-hunting widgets, with its share of the file size reported. Web Crypto runs the real hashing, HMAC, signature and PKCE steps; a small Argon2 WebAssembly build and a JavaScript bcrypt give real timings. No widget sends traffic to a real host.

### A8. Interactive widgets for this course

1. STRIDE threat-model builder: a data-flow canvas (processes, stores, external entities, flows, trust boundaries). The tool proposes STRIDE categories per element type; the learner writes threats, ratings and mitigations. Feedback: coverage warnings (an element with no threats, a boundary-crossing flow with no spoofing, tampering or disclosure threat) and a model-answer comparison. Real rule-based analysis; exports JSON and Markdown.
2. JWT decoder and attack playground: decodes a sample token locally; the learner tries `alg: none`, RS256-to-HS256 key confusion, a forged `kid`, an expired token and a weak secret against a simulated vulnerable verifier, then a correct one, and sees why each attack fails. Real Web Crypto verification and a real crack of the weak secret from a 1,000-word list. A banner forbids pasting real tokens.
3. SQL injection simulator: a search form over a real SQLite database in the page (sql.js) with Nabz sample data. The learner sends payloads to a string-built query and a parameterised one and sees the exact SQL, the rows returned and why, across in-band, boolean-blind and second-order challenges. Real execution; only the "server" is a model.
4. XSS sandbox with CSP toggles: a vulnerable comment page in a sandboxed iframe (scripts allowed, same-origin not). The learner tries payloads in HTML, attribute, URL and script contexts, then toggles encoding, DOMPurify and CSP variants (none, `unsafe-inline`, nonce-based, `strict-dynamic`) to see which still fire. Real browser behaviour.
5. Password-hashing cost calculator: the learner sets Argon2id, bcrypt or PBKDF2 parameters, measures a real hash on the device, and sees the estimated time and cost to crack a leaked table of 10 lakh hashes under different password policies. Attacker speeds are labelled estimates from published GPU benchmarks, with source and date.
6. TLS 1.3 handshake step-through: each message from ClientHello to Finished with a simple key schedule; variants for `HelloRetryRequest`, resumption with 0-RTT and its replay risk, and the larger hybrid X25519MLKEM768 key share. Real field values recorded at build time; the animation is a model.
7. IAM policy evaluator: the learner edits identity and resource policies, a permission boundary and a service control policy, then asks whether a principal may act on a resource. Feedback: allow or deny, the deciding statement and each step. Simulated subset of AWS logic, checked against 40 or more recorded IAM Policy Simulator decisions.
8. Log-hunting exercises: a week of synthetic Nabz web, authentication, CloudTrail and Kubernetes audit logs with planted attack chains, queried with SQL (sql.js) or filters. The learner submits the attacker address, time window, ATT&CK technique and affected records; each answer is checked, then the chain replays step by step. Real queries over documented sample data.
9. CVSS v4.0 calculator: metric pickers for all four groups, the vector string, the score and a plain-English note per choice, plus "rate this finding" exercises from the labs. Real computation per the FIRST specification, validated against FIRST's examples.
10. OAuth flow visualiser: sequence diagrams for authorisation code with PKCE, client credentials and refresh-token rotation, with attack toggles (missing `state`, a loose redirect URI, a stolen code without PKCE, the implicit flow's token in the URL, a replayed refresh token) showing where each succeeds or is stopped. Real PKCE values; simulated servers.

### A9. Portfolio projects

All four secure parts of Nabz Health, so together they read as one security programme. Public repositories hold only the learner's code, lab targets and synthetic data, never exploit code aimed at real systems.

#### P1 · Break and fix: Nabz Lab Reports (M5, M6, M7, M8)

- Problem and features: a lab-report service with planted SQL injection, IDOR and BOLA, SSRF, stored XSS, CSRF, a JWT flaw, mass assignment and an OTP brute force; each is exploited locally, fixed in Java and kept fixed by tests. Stack: Java 25, Spring Boot, PostgreSQL, Keycloak, Burp Suite Community, ZAP, JUnit. Milestones: M5 server-side, M6 XSS and CSP, M7 API, M8 identity.
- Acceptance: each exploit script succeeds against the vulnerable tag and fails against the fixed tag; 40 or more security regression tests; an enforcing CSP with no high findings; CVSS v4.0 ratings for all findings. Stretch: a Semgrep rule per bug class.
- Publish: README (scope statement, set-up, findings table, before and after), the findings report, a short video of two exploits failing after the fix.
- Resume bullets: "Found and fixed [N] OWASP Top 10:2025 vulnerabilities in a Spring Boot service, each proven by an automated regression test." "Rolled out a nonce-based Content Security Policy that blocked [N] of [N] tested XSS payloads with no functional regressions."

#### P2 · Secure delivery pipeline (M9, M10, M11)

- Problem and features: gates that catch problems early without blocking developers: Semgrep and CodeQL, OSV-Scanner, Gitleaks, a ZAP baseline, a CycloneDX SBOM, keyless signing and verification, SHA-pinned actions, OIDC instead of stored keys, and expiring exceptions. Stack: GitHub Actions and those tools. Milestones: M9 review checklist and rules, M10 scanners and gates, M11 SBOM, signing and secrets.
- Acceptance: a planted SQL injection, secret and vulnerable dependency each fail the pipeline while the clean build passes; median run under 10 minutes over 10 runs; no long-lived cloud secrets; a tampered image fails verification. Stretch: SLSA provenance verified at deploy.
- Publish: README with the gate policy, a pipeline diagram, timings and a triage guide.
- Resume bullets: "Built a GitHub Actions security pipeline (SAST, SCA, secrets, DAST, SBOM, signing) that blocked [N] planted issues at a median build time of [X] minutes." "Replaced stored cloud keys with OIDC and signed every image keylessly, verified before deploy."

#### P3 · Cloud and cluster security baseline (M12, M13)

- Problem and features: guardrails for Nabz's sandbox account and cluster: least-privilege IAM, no public storage, IMDSv2, CloudTrail and GuardDuty alerts, Prowler before and after, and a kind namespace with restricted Pod Security, default-deny network policies, Kyverno and Falco. Stack: AWS free plan or LocalStack, Prowler, `IAM Access Analyzer`, kind, Kyverno, Falco, kube-bench.
- Acceptance: Prowler critical and high findings fall from the recorded baseline to zero; teardown leaves nothing billable; tested kube-bench sections pass; Falco flags both planted events within 60 seconds. Stretch: automatic disabling of a leaked sandbox key.
- Publish: README with a posture table, an architecture diagram, IAM rationale, Falco rules and a cost statement.
- Resume bullets: "Reduced critical and high cloud-posture findings from [N] to 0 in an AWS sandbox with Prowler and least-privilege IAM, at zero spend." "Hardened a Kubernetes namespace to the restricted Pod Security level and added Falco detections that flagged [N] simulated attacks within [X] seconds."

#### P4 · Capstone: Nabz Health, secure by design and watched (M14, M15, M16)

- Problem and features: Nabz as a security programme a hiring manager can inspect: threat model, fixed services, pipeline, cloud and cluster baseline, five ATT&CK-mapped detections, an incident runbook with a tabletop and draft notifications, and a red-team report on the AI assistant.
- Acceptance: one end-to-end run blocks or detects the whole attack suite; five detections fire on their simulations, with false-positive tests; assistant attack success falls from the recorded baseline to under 10% on the 20-case suite with zero exfiltration; a design review document; a 10-minute talk. Stretch: an ISO 27001 Annex A mapping of the evidence.
- Publish: README (overview, scope, threat model, architecture, findings, pipeline, detections, tabletop, AI results, limitations), a 3-minute demo script and slides.
- Resume bullets: "Secured a [N]-service health platform end to end: threat model, [N] fixed vulnerabilities, CI security gates and [N] ATT&CK-mapped detections." "Cut prompt-injection success on an LLM assistant from [A]% to [B]% across [N] test cases with layered defences and human approval for actions."

### A10. Interview preparation

Question bank: at least 190 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Foundations, threat modelling and risk | 16 |
| Networking, Linux and TLS | 14 |
| Cryptography | 14 |
| Web vulnerabilities (OWASP Top 10:2025) | 26 |
| API security | 12 |
| Authentication, OAuth, OIDC, JWT and passkeys | 18 |
| Secure Java and Spring, code review | 14 |
| Security testing tools and DevSecOps | 12 |
| Supply chain and secrets | 10 |
| Cloud security (AWS) | 14 |
| Containers and Kubernetes | 8 |
| Detection, incident response and forensics | 12 |
| AI and LLM security | 8 |
| Law, privacy and compliance | 6 |
| Behavioural and project stories | 8 |

#### Must-include questions

1. Threat, vulnerability and risk: what is the difference? Give a Nabz example.
2. Walk me through threat-modelling a new feature with STRIDE.
3. A scanner reports CVSS 9.8 in a library you never call. How do you prioritise it?
4. Walk through a TLS 1.3 handshake. What does forward secrecy give you?
5. How should passwords be stored in 2026, and why not salted SHA-256?
6. AES-GCM or AES-CBC? What breaks if a GCM nonce repeats?
7. Explain SQL injection and why parameterised queries fix it. When do they not help?
8. Explain stored, reflected and DOM-based XSS and the right defence for each context.
9. How does a Content Security Policy stop XSS, and how do you roll one out safely?
10. What is CSRF, and why does `SameSite` not fully replace CSRF tokens?
11. Why does a request work in curl but fail CORS in the browser? Is CORS a security control?
12. What is SSRF, and how do you keep it away from cloud metadata?
13. What is BOLA, and how do you test every endpoint for it?
14. Why is deserialising untrusted data in Java dangerous, and how do you mitigate it?
15. What changed in the OWASP Top 10:2025 compared with 2021, and why?
16. Sessions or JWTs: which for a web app, and which between services?
17. Walk through the authorisation code flow with PKCE. What does PKCE prevent?
18. Name four ways JWT validation goes wrong and how to prevent each.
19. Why are passkeys phishing-resistant, and what is hard about recovery?
20. How do you design authorisation for a multi-tenant SaaS?
21. How do you review a pull request for security in 20 minutes?
22. SAST, DAST, SCA and fuzzing: what does each find and miss?
23. How do you add security scanning to CI without drowning developers in false positives?
24. What did the 2025 and 2026 supply-chain incidents, such as the Trivy compromise, teach about CI?
25. A developer pushed an AWS key to a public repository. What do you do in the first hour?
26. Explain AWS IAM policy evaluation, including explicit deny and permission boundaries.
27. How do S3 data leaks usually happen, and which controls prevent them?
28. How do you harden a Kubernetes pod and namespace?
29. What should a web application log for security, and what must it never log?
30. Walk through an incident from first alert to review, including CERT-In and DPDP duties.
31. What is indirect prompt injection, and how do you limit an agent that can send e-mails?
32. ISO 27001 or SOC 2: how do they differ, and what does an engineer contribute to an audit?
33. Tell me about a vulnerability you found or fixed, how you proved the fix and how you explained it.

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): patients downloading each other's reports; a spike of failed sign-ins from many addresses; a new access key created at 03:00 IST; a CSP rollout that breaks payments; a disputed scanner finding; a pod talking to a mining pool; a poisoned dependency in last week's build; an assistant linking to unknown domains.

Design and code-review exercises: secure sharing of lab reports; secrets for 30 microservices; a PaySetu webhook receiver (signatures, replay windows, idempotency); passkey sign-in with recovery; CERT-In-compliant logging without health data; plus ten timed Java snippets (15 minutes each) with model findings.

| Mock format | Length | Structure |
|---|---|---|
| AppSec technical screen | 45 min | Web and API vulnerabilities, one auth flow, one scenario |
| Secure code review | 45 min | 300 lines of Java and Spring; findings written and explained |
| Security design review | 60 min | "Secure this system": threats, controls, trade-offs |
| Cloud security deep dive | 45 min | IAM, data exposure, detection, a leaked-key incident |
| Behavioural | 30 min | Four STAR stories: a finding, a disagreement with developers, a mistake, learning |

Rubric, 1 to 4 on each: correctness, depth (root causes), attacker thinking, practical fixes and trade-offs, and communication (clear findings, calm risk language), with examples of a 2 and a 4. A mean of 3 or more in the code-review and design-review mocks suggests readiness for a first AppSec or cloud-security role.

Certifications (all optional; employers weigh practical evidence more):

| Certification | Status at the time of writing | Advice |
|---|---|---|
| ISC2 Certified in Cybersecurity (CC) | Free programme closed to new enrolments on 20 May 2026; new outline from 1 September 2026 | Cheap first credential; low signal for AppSec |
| CompTIA Security+ SY0-801 | Launched 17 November 2026: General Security Concepts 16%, Threats, Vulnerabilities and Attacks 24%, Security Architecture 19%, Security Operations 27%, Program Management and Oversight 14%; SY0-701 (English) retires 11 June 2027 | Useful where HR filters name it |
| AWS Certified Security – Specialty SCS-C03 | Replaced SCS-C02 in December 2025: Detection 16%, Incident Response 14%, Infrastructure Security 18%, IAM 20%, Data Protection 18%, Foundations and Governance 14% | Strong for cloud-security roles |
| CKS | Requires an active CKA | Platform-security roles; see the Docker and Kubernetes course |
| OSCP+ (PEN-200) | 24-hour practical exam and report; scaled scoring from 1 December 2026 | Expensive; only after 6 to 12 months of legal practice |

Practice: 60 original SY0-801-style and 40 original SCS-C03-style questions, spread by domain weight and labelled "Practice, not official". Book only after two timed practice scores of 80% or more, and check the price in rupees and the retake policy first.

### A11. Running scenario, look and extras

Scenario: Nabz Health, a fictional digital-health company from Hyderabad (Madhapur) with partner clinics in Baner (Pune), Koramangala (Bengaluru) and Utrecht, which brings GDPR into the story. Patients book video consultations, order medicines and download lab reports. Services: `patient-portal` (React), `consult-api`, `records-service` and `lab-reports` (Spring Boot 4, Java 25, PostgreSQL), `pharmacy-orders`, `payments` (calling "PaySetu", a fictional UPI sandbox with signed webhooks) and `nabz-assist`, an LLM triage assistant, on AWS `ap-south-1` and a local kind cluster. Consistent data: patient IDs like `NBZ-PT-004512`, lab reports like `NBZ-LR-2027-000318`, Dr Kavya Rao (Kondapur), patients Ananya (Pune, 411045), Rohan (Bengaluru, 560034) and Lena (Utrecht), and a team of Sana (AppSec lead), Vikram (Java developer), Neha (cloud engineer) and Joseph (data protection officer). All data is synthetic; every domain is `nabz.example`. The story escalates: a threat model (M1), a researcher's BOLA report (M5, M7), a JWT flaw (M8), an SSRF found by DAST (M10), a poisoned CI dependency (M11), a leaked key and open bucket (M12), a cryptominer (M13), an intrusion in the logs (M14), injection through an uploaded PDF (M15) and an audit questionnaire (M16). Never describe a real company's internal systems.

Look: accent `#be123c` (rose) with a soft tint such as `#fff1f2`, and lighter tuned roses for the dark theme so text and buttons pass contrast checks. Because rose suggests danger, the accent never carries meaning alone: severities use labelled badges with shapes (circle low, triangle medium, diamond high, octagon critical) and a separate documented palette. Motif: concentric rings, like a walled city seen from above, for icons, headers and the progress ring. Diagrams use rounded boxes for services, cylinders for stores, dashed trust boundaries with a lock where authentication is enforced, hatched arrows for attacker-controlled input, shields for controls and an eye for detection points. No OWASP, AWS, MITRE or vendor logos.

Cheat sheets: OWASP Top 10:2025 with the 2021 mapping; API Top 10; STRIDE per element; CVSS v4.0; security headers and CSP; cookies; OAuth flows; JWT validation; "use this, not that" cryptography in Java; password hashing; Spring Security; Semgrep; Burp and ZAP; network and Linux commands; IAM evaluation; S3 exposure; Kubernetes hardening; Falco; ATT&CK v19 tactics; the LLM Top 10; an incident checklist with legal clocks. Glossary: at least 150 terms, each with its module, with US spellings (`authorization`, `defense`) as search aliases.

Extra pages: "Rules of engagement" (the authorised-targets rule, scope templates, what to do after an accidental finding), linked from every lab; "Legal clocks" (CERT-In, DPDP, GDPR and PCI DSS duties in one table with primary sources, check dates and a "not legal advice" notice); "Practice platforms"; notification templates for CERT-In, the Data Protection Board and patients; a standards and versions matrix with check dates.

### A12. Verify at build time

1. OWASP Top 10:2025 names and order, the 2021 mapping, and the current ASVS release (5.0.x).
2. OWASP Top 10 for LLM Applications 2026: official IDs and order (secondary sources place Excessive Agency at LLM03 and Hidden Context Exposure at LLM08), the agentic and MCP lists, and that the API Security Top 10 is still the 2023 edition.
3. DPDP Rules 2025: commencement dates (13 November 2025, 13 November 2026, 13 May 2027), Rule 7's breach wording, the safeguards and log-retention rule, penalties, and any amendments or FAQs.
4. CERT-In: the April 2022 Directions, the November 2026 AI security guidelines, reporting channels, and any movement on the Digital India Act or IT Act amendments.
5. Security+ SY0-801 domains and weights from CompTIA's official objectives (the table uses secondary summaries), the price in India and the SY0-701 retirement date.
6. ISC2 CC: the fee after the free programme closed and the domain weights of the 1 September 2026 outline.
7. AWS: SCS-C03 domains and price; free-plan and credit rules; GuardDuty, Security Hub, Inspector and Macie trial lengths and names (Security Hub versus Security Hub CSPM); IMDSv2 defaults.
8. CKS prerequisites and Kubernetes version; OSCP+ format, scaled scoring and price.
9. MITRE ATT&CK version (v19.x; `Defense Evasion` split into `Stealth`, TA0005, and `Defense Impairment`, TA0112) and cadence; NIST SP 800-61 Rev. 3, CSF 2.0 and SP 800-63B Revision 4.
10. CVSS v4.0 behaviour against FIRST's examples (version 1.8, July 2026) and the current EPSS model (v5 reported from June 2026).
11. Tool versions and licences: Semgrep CE and its rules versus Opengrep, CodeQL terms, ZAP, Burp Suite Community features, Jazzer's open-source status (declared discontinued in 2024, with releases again in 2026), Wazuh 5.0 (December 2026, new architecture) and its memory needs, Falco, Prowler, Juice Shop v20.x and WebGoat v2026.x.
12. Supply chain: advisory GHSA-69fq-xp46-6x23 (Trivy, 19 March 2026) and the safe versions and SHAs to pin; npm token and trusted-publishing changes after the 2025 worms; cosign and SLSA versions.
13. Java cryptography: JEP 527 in JDK 27 and any backport to JDK 25 updates; the ML-KEM and ML-DSA APIs; OWASP password-storage parameters.
14. OAuth 2.1 status (an Internet-Draft, revision 18 in December 2026), RFC 9700, WebAuthn Level 3, Spring Security 7 passkey and MFA APIs, Keycloak version.
15. PCI DSS v4.0.1 as current (the RFC on its successor closed on 20 July 2026) and ISO/IEC 27001:2022 with Amendment 1:2024.

### A13. Course-specific acceptance checks

- [ ] The authorised-targets rule appears on first run, on the Practice screen and at the top of every attack lab, and a test proves every lab script refuses hosts other than `localhost`, `127.0.0.1` and the lab's Docker network.
- [ ] The SQL injection simulator runs real queries on sql.js, and tests prove the vulnerable and parameterised versions differ for every listed payload.
- [ ] The CVSS v4.0 calculator matches every vector in FIRST's examples, and the IAM evaluator matches 40 or more recorded Policy Simulator decisions under `research/recordings/`.
- [ ] A browser test proves an XSS sandbox payload cannot read the app's `localStorage` or cookies.
- [ ] Every cloud lab has a tested teardown script, a stated maximum cost of zero within the free plan, and an offline path that passes its verify script.
- [ ] Every page naming an OWASP list, exam code, ATT&CK version or legal duty shows its edition and check date; legal pages say "not legal advice" and link to primary sources (Gazette, MeitY, CERT-In, EUR-Lex).
- [ ] The interview bank meets the A10 counts and includes all 33 must-include questions, each with a model answer and two follow-ups, plus ten timed code-review snippets.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `cybersecurity-appsec-cloud-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `security-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `cybersecurity-appsec-cloud-course` with no shared history (`git switch --orphan cybersecurity-appsec-cloud-course`), as the other guides in that repository do. Put `cybersecurity-appsec-cloud-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.
