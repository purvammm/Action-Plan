# Diagrams: spec language and renderer

Every diagram in the course is a small YAML spec rendered to inline SVG by `src/shared/diagram.js` (global `SDDiagram`). The same code runs in Node (the validator renders every spec and fails on errors) and in the page (diagrams render at runtime and follow the theme through CSS variables). The design canvas uses the same shapes, so learner drawings look like lesson diagrams.

Put specs under `diagrams:` in the page's YAML file (a list) and embed them with `{{diagram:<id>}}`. Walkthroughs reference their high-level design from `design.diagram`; machine-coding pages from `how.diagrams`.

## 1. Common fields

| Field | Required | Notes |
|---|---|---|
| `id` | yes | unique across the course, prefixed with the page id (`m03-l4-aside`) |
| `kind` | yes | `arch`, `seq`, `state`, `class`, `bars`, `timeline`, `grid`, `ring`, `stack`, `tree`, `raw` |
| `title` | yes | short; shown above the diagram and used as the SVG `<title>` |
| `alt` | yes | the text description for screen readers (`<desc>`): describe what the diagram shows and the point it makes, in 1–4 sentences |
| `caption` | no | inline Markdown shown under the diagram |
| `narrow` | no | `transpose` (default for `arch` and `state`: swap columns and rows below 560 px), `scroll` (keep the layout; the container scrolls horizontally) |

Visual language (BRIEF A11): rounded rectangles for services, cylinders for stores, a funnel for load balancers, a cloud for CDNs, stacked bars for queues and logs, solid arrows for calls, dashed arrows for events, and numeric labels (QPS, sizes, latencies) on edges. Colours come only from theme variables:

| Variable | Use |
|---|---|
| `--d-ink` | text |
| `--d-line` | strokes and arrows |
| `--d-fill` / `--d-fill-2` | node fill / secondary fill |
| `--d-accent` | blueprint blue: highlighted path, step badges |
| `--d-muted` | sub-labels, grid, de-emphasised items |
| `--d-hot` | failures, hot spots, the bottleneck |
| `--d-ok` | healthy, success |
| `--d-warn` | warnings, degraded |
| `--d-region` | group (region, zone) background tint |

Tones on nodes, edges, cells and bars: `default`, `accent`, `muted`, `hot`, `ok`, `warn`. Never rely on colour alone: hot items also get a dashed outline or an icon, and the label says what is special.

## 2. `arch`: architecture and flow

```yaml
- id: m01-l7-hld
  kind: arch
  title: SangamLink high-level design
  alt: >-
    A phone resolves sgm.sangam.example through DNS and sends the redirect request to a CDN edge, then a load
    balancer, then the stateless redirect service, which reads Valkey first and PostgreSQL on a miss and
    publishes click events to a log for analytics.
  nodes:
    - { id: user,  type: client,  label: "Phone / browser", at: [0, 1] }
    - { id: dns,   type: dns,     label: "DNS",             at: [0, 0] }
    - { id: cdn,   type: cdn,     label: "CDN edge",        at: [1, 1] }
    - { id: lb,    type: lb,      label: "L7 load balancer", at: [2, 1] }
    - { id: api,   type: service, label: "Redirect service", sub: "12 pods, stateless", at: [3, 1] }
    - { id: cache, type: cache,   label: "Valkey",           sub: "hot links, 20 GB", at: [4, 0] }
    - { id: db,    type: db,      label: "PostgreSQL",       sub: "links table",  at: [4, 2] }
    - { id: log,   type: queue,   label: "Click log",        at: [5, 1] }
  edges:
    - { from: user, to: dns, label: "resolve", step: 1 }
    - { from: user, to: cdn, label: "GET /aZ3k9", step: 2 }
    - { from: cdn,  to: lb,  label: "miss" }
    - { from: lb,   to: api }
    - { from: api,  to: cache, label: "≈ 40K QPS", tone: accent }
    - { from: api,  to: db,    label: "miss ≈ 4K QPS" }
    - { from: api,  to: log,   kind: event, label: "click event" }
  groups:
    - { label: "ap-south-1 (Mumbai)", nodes: [lb, api, cache, db, log] }
  notes:
    - { at: [5, 2], text: "Analytics reads the log asynchronously" }
```

- **Grid placement:** `at: [col, row]`, zero-based. Optional `span: [cols, rows]` (default `[1, 1]`). The renderer sizes cells to fit labels (2 lines of label plus a sub-label line) and keeps gutters for edge labels.
- **Node types** (also the canvas palette): `client` (device), `user` (person), `dns`, `cdn` (cloud), `lb` (funnel), `gateway`, `service` (rounded rectangle), `worker`, `scheduler`, `cache` (cylinder, tinted, with a bolt), `db` (cylinder), `queue` (stacked bars), `log` (stacked bars with offsets), `objstore` (bucket), `search`, `external` (dashed rectangle: third parties such as a bank, APNs, an SMS provider), `box` (generic), `note` (sticky note). Each node: `id`, `type`, `label` (≤ 2 short lines; `\n` forces a break), optional `sub` (one muted line: sizes, counts), `tone`, `badge` (a short tag in the corner, e.g. "×3", "SPOF").
- **Edges:** `from`, `to`, `kind` (`call` solid arrow (default), `event` dashed arrow, `data` solid line without arrow, `return` dashed thin arrow), `label` (numeric labels welcome), `step` (number badge for a request trace), `dir` (`forward` (default), `both`, `none`), `tone`, `via: [[col, row], …]` (waypoints at cell centres), `curve: 0.0–1.0`, `labelAt: 0.0–1.0` (default 0.5), `port: [fromSide, toSide]` with sides `n|e|s|w` when automatic sides are wrong.
- **Groups:** `{ label, nodes: [ids], tone }`: a labelled rounded rectangle behind the nodes (regions, availability zones, a Kubernetes cluster, a trust boundary with `tone: warn`).
- **Notes:** `{ at: [col, row], text, tone }`: small free text in an otherwise empty cell.

## 3. `seq`: sequence diagrams

```yaml
- id: m05-l4-outbox
  kind: seq
  title: Transactional outbox
  alt: >-
    The payment service writes the payment row and an outbox row in one transaction; a relay later reads
    the outbox and publishes to Kafka; a crash between commit and publish only delays the event.
  actors:
    - { id: api, label: "Payment service", type: service }
    - { id: db,  label: "PostgreSQL", type: db }
    - { id: rel, label: "Outbox relay", type: worker }
    - { id: k,   label: "Kafka", type: queue }
  steps:
    - { from: api, to: db, label: "BEGIN; INSERT payment; INSERT outbox; COMMIT" }
    - { from: db, to: api, kind: return, label: "ok" }
    - { note: "Crash here: the event is still in the outbox", over: [rel, k], tone: warn }
    - frame: loop
      label: "every 200 ms"
      steps:
        - { from: rel, to: db, label: "SELECT … FOR UPDATE SKIP LOCKED" }
        - { from: rel, to: k, kind: event, label: "publish (idempotent producer)" }
        - { from: rel, to: db, label: "mark sent" }
```

- `actors`: `{ id, label, type }` (types as in `arch`, drawn small at the top of each lifeline).
- `steps` (top to bottom): a message `{ from, to, label, kind: call|return|event|lost, tone, time: "+40 ms" (shown at the left), delay: true (slanted arrow for network time), num: true (auto-number) }`, a self-message (`from` = `to`), a note `{ note, over: [actorIds], tone }`, a divider `{ divider: "label" }`, or a frame `{ frame: loop|alt|opt|par|critical, label, steps, else?: { label, steps } }` (frames nest).
- Optional `numbered: true` numbers all messages.

## 4. `state`: state machines

```yaml
- id: m08-l3-payment-states
  kind: state
  title: Payment state machine
  alt: >-
    A payment moves from CREATED to PENDING when the debit request is sent; PENDING ends in SUCCESS,
    FAILED or, after a time-out, DEEMED; status checks resolve DEEMED to SUCCESS or FAILED.
  states:
    - { id: created, label: "CREATED", at: [0, 1], initial: true }
    - { id: pending, label: "PENDING", at: [1, 1] }
    - { id: success, label: "SUCCESS", at: [2, 0], final: true, tone: ok }
    - { id: failed,  label: "FAILED",  at: [2, 2], final: true, tone: hot }
  transitions:
    - { from: created, to: pending, label: "debit sent" }
    - { from: pending, to: success, label: "bank: success" }
    - { from: pending, to: failed,  label: "bank: declined" }
    - { from: pending, to: pending, label: "status check (every 30 s)" }
```

States: `id`, `label`, `at`, `initial`, `final`, `tone`, `sub`. Transitions: `from`, `to` (self-loops allowed), `label`, `tone`, `via`, `curve`.

## 5. `class`: UML class diagrams

```yaml
- id: m09-l7-class
  kind: class
  title: LRU cache classes
  alt: >-
    LruCache implements Cache and owns a HashMap from keys to Node objects and a doubly linked list of
    nodes ordered from most to least recently used.
  classes:
    - id: cache
      name: "Cache<K, V>"
      stereotype: interface
      methods: ["+ get(K key): Optional<V>", "+ put(K key, V value): void"]
      at: [0, 0]
    - id: lru
      name: "LruCache<K, V>"
      fields: ["- capacity: int", "- map: Map<K, Node<K, V>>", "- head, tail: Node<K, V>"]
      methods: ["+ get(K key): Optional<V>", "+ put(K key, V value): void", "- moveToFront(Node<K, V> n): void"]
      at: [0, 1]
    - { id: node, name: "Node<K, V>", stereotype: class, fields: ["key: K", "value: V", "prev, next: Node<K, V>"], at: [1, 1] }
  relations:
    - { from: lru, to: cache, kind: implementation }
    - { from: lru, to: node, kind: composition, fromMult: "1", toMult: "0..capacity", label: "owns" }
```

Stereotypes: `class` (default), `interface`, `abstract`, `enum` (list constants in `fields`), `record`, `sealed`. Relation kinds: `inheritance` (hollow triangle), `implementation` (dashed + hollow triangle), `association` (line, optional arrow with `navigable: true`), `aggregation` (hollow diamond at `from`), `composition` (filled diamond at `from`), `dependency` (dashed open arrow). Multiplicities `fromMult`, `toMult`; `label`.

## 6. `bars`: comparisons

```yaml
- id: m01-l3-latency
  kind: bars
  title: Latency numbers (2026 hardware, order of magnitude)
  alt: …
  scale: log            # log | linear
  unit: ns
  bars:
    - { label: "L1 cache reference", value: 1 }
    - { label: "Main memory reference", value: 100 }
    - { label: "NVMe random read (4 KB)", value: 20000, display: "20 µs" }
    - { label: "Mumbai → Frankfurt round trip", value: 120000000, display: "≈ 120 ms", tone: hot }
```

Horizontal bars with the value (`display` overrides the printed value). Optional `series` for grouped bars: `series: [nameA, nameB]` with `values: [a, b]` per bar.

## 7. `timeline`: waterfalls and schedules

```yaml
- id: m02-l3-waterfall
  kind: timeline
  title: First request over HTTP/2 vs HTTP/3
  alt: …
  unit: ms
  rows:
    - { label: "DNS",          start: 0,  end: 20,  tone: muted }
    - { label: "TCP handshake", start: 20, end: 60 }
    - { label: "TLS 1.3",       start: 60, end: 100 }
    - { label: "Request → first byte", start: 100, end: 150, tone: accent }
  marks:
    - { at: 150, label: "TTFB 150 ms" }
```

Rows may have several segments: `segments: [{ start, end, label, tone }]` instead of `start`/`end`. Also used for the 45-minute interview plan (unit `min`).

## 8. `grid`: cells, shards and hexagons

```yaml
- id: m06-l4-geohash-neighbours
  kind: grid
  title: A geohash cell and its eight neighbours
  alt: …
  cols: 3
  rows: 3
  cells:
    - { at: [0, 0], label: "tek5t" }
    - { at: [1, 1], label: "tek5v", sub: "rider here", tone: accent }
  hex: false            # true lays cells out as pointy-top hexagons in offset rows (for H3 k-rings)
  legend:
    - { tone: accent, label: "query cell" }
```

## 9. `ring`: consistent hashing

```yaml
- id: m04-l7-ring
  kind: ring
  title: A hash ring with three nodes and two virtual nodes each
  alt: …
  nodes:
    - { id: a1, label: "A", at: 20, group: A }      # position in degrees (0–360, clockwise from the top)
    - { id: b1, label: "B", at: 110, group: B }
  keys:
    - { label: "user:42", at: 75 }
  arcs: true            # shade each node's ownership arc by group
```

## 10. `stack`: layers

```yaml
- id: m02-l9-write-path
  kind: stack
  title: Where a write goes before it is durable
  alt: …
  layers:
    - { label: "JVM heap: byte[] buffer", sub: "lost on crash" }
    - { label: "Kernel page cache", sub: "lost on power loss" }
    - { label: "Device write cache", sub: "safe only with power-loss protection" }
    - { label: "NAND flash", tone: ok }
  side:
    - { from: 0, to: 1, label: "write()" }
    - { from: 1, to: 3, label: "fsync()", tone: accent }
```

## 11. `tree`: hierarchies

```yaml
- id: m03-l7-trie
  kind: tree
  title: Prefix trie with top-3 suggestions per node
  alt: …
  root:
    label: "(root)"
    children:
      - label: "b"
        sub: "biryani, burger, butter naan"
        children:
          - { label: "bi", sub: "biryani, bisi bele bath" }
```

## 12. `raw`

`svg: |` with a complete `<svg viewBox="…">` element. Only for drawings the kinds above cannot express. Use only `var(--d-…)` colours and the classes `.d-text`, `.d-muted`, `.d-line`; no scripts, no `style` URLs, no external references (the validator rejects them).

## 13. Renderer API (`src/shared/diagram.js`)

```js
SDDiagram.render(spec, { width })   // → SVG markup string; width = available CSS px (for `narrow`)
SDDiagram.validate(spec)            // → [] or ["m01-l7-hld: edge 3 points to missing node 'x'", …]
SDDiagram.kinds                     // the supported kinds
SDDiagram.nodeTypes                 // the arch node types (canvas palette)
SDDiagram.shape(type, x, y, w, h, { label, sub, tone })   // SVG for one node (used by the canvas)
SDDiagram.arrow(x1, y1, x2, y2, { kind, label, tone })    // SVG for one edge (used by the canvas)
SDDiagram.measure(text, fontSizePx, weight)               // text width estimate, deterministic (no DOM)
```

The SVG has `role="img"`, `<title>` and `<desc>`, a `viewBox`, `width="100%"` and a `max-width` of its natural size. Minimum effective text size is 11 CSS px: when a diagram would shrink below it, `narrow` applies (transpose or horizontal scroll inside the diagram container, never page-level scrolling). The validator checks: required fields, known kinds and types, references, overlapping nodes, labels that do not fit, edges whose labels collide with nodes, and that `raw` SVG is clean.
