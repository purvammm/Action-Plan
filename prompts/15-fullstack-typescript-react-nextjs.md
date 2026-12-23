# 15 · Full-Stack TypeScript: React, Next.js and Node.js

> **What this is:** A complete prompt for an AI coding agent. The agent builds `fullstack-typescript-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/15-fullstack-typescript-react-nextjs.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `fullstack-typescript-course.html` on a new branch, `fullstack-typescript-course` |
| **Length** | 110 sessions of about 60 minutes, about 12 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | D · Production ownership (course 4 of 4) |
| **Why it pays** | WEF's 2027 employer survey expects full-stack engineer jobs to grow 32% while web-developer jobs shrink 22%, so the course is framed as end-to-end product engineering; AmbitionBox shows full-stack developers at ₹9.1–10.1 LPA (0–7 years, self-reported). Sources: [WEF Future of Jobs 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027/2-jobs-outlook), [Masai on AmbitionBox full-stack pay](https://www.masaischool.com/resources/full-stack-developer-salary-in-india) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff product engineer who has shipped and run TypeScript products end to end for years: React and Next.js front ends, Node.js services, PostgreSQL schemas, payments, real-time features and, lately, LLM features, with on-call duty for all of them. You have interviewed many front-end and full-stack candidates for product companies in Bengaluru, Hyderabad, Pune and Amsterdam, and you design hands-on training that produces engineers who own a feature from the database to the pixel. Write like a senior colleague in a code review: precise, practical, honest about trade-offs, and focused on what users and production actually experience.

### A2. What you are building

"Full-Stack TypeScript: Product Engineering with React, Next.js and Node.js" takes a Java and SQL developer with little modern web experience to job-ready full-stack level: able to own a feature from schema to UI and ship it fast, accessible, secure, tested, observable and deployed, with AI features where they help. Generic page-building is the part of web work most exposed to AI automation, so the course trains what is not: end-to-end ownership, sound data and state design, measured performance, accessibility, security, and the judgement to review and test AI-generated code. The learner builds one fictional product, the DeskDost booking marketplace, from a static landing page to a deployed platform with an AI assistant, and learns the internals that interviewers probe: the event loop, rendering, React's render model, caching and the type system.

| Item | Value |
|---|---|
| Output file | `fullstack-typescript-course.html` |
| Storage key | `fullstack-course:v1` |
| Branch name | `fullstack-typescript-course` |
| Course length | 110 sessions of about 60 minutes (about 110 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 12 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java gives him static types, classes, generics and interfaces, so TypeScript's syntax comes quickly; SQL and PL/SQL give a head start on schemas, transactions and query plans; Spring experience maps onto NestJS and onto API design; a training role builds the habit of explaining clearly.
- Expected gaps: JavaScript's runtime model (coercion, closures, `this`, the event loop), structural typing, CSS layout, accessibility, React's render model and effects, server and client state, Next.js caching, browser security, Core Web Vitals, testing front ends, and the speed of the JavaScript ecosystem.
- Assumptions: a Windows 11 laptop with WSL 2, Node.js LTS and Docker, 8 GB RAM minimum and 16 GB recommended; VS Code; a phone for real-device performance and screen-reader checks (VoiceOver on iPhone).
- Budget: free tools and free tiers only (Vercel Hobby for non-commercial projects, Netlify, Cloudflare, Neon or Supabase, GitHub Actions). LLM labs use a local model through Ollama or a free API tier, with recorded responses for offline runs. Optional paid items, always marked optional: a custom domain and any paid API credits.
- Boundaries: back-end architecture in Java belongs to Java Backend: Spring Boot and Microservices; LLM internals, RAG and evaluation to Generative AI and LLM Engineering; containers in depth to Docker and Kubernetes; pipelines to DevOps: CI/CD, Terraform and GitOps; large-scale design to System Design (HLD and LLD); application security in depth to Cybersecurity: AppSec, Cloud Security and DevSecOps. This course covers what a full-stack engineer needs from each and links to the owning course.

### A4. Job-ready outcomes

By the end, the learner can:

1. Explain what happens from a URL to pixels (HTTP, parsing, the critical rendering path, the event loop) and use DevTools to find why a page is slow.
2. Build semantic, accessible, responsive interfaces with modern CSS and Tailwind CSS that meet WCAG 2.2 AA, checked with axe, the keyboard and a screen reader.
3. Write idiomatic modern JavaScript and explain closures, `this`, prototypes, promises and module loading at interview depth, and implement common utilities from scratch.
4. Model a domain in strict TypeScript (discriminated unions, generics, mapped and conditional types, branded IDs) and validate every trust boundary at runtime with Zod.
5. Build React components with correct state, effects and memoisation, explain why a component re-renders, and use Suspense and transitions to keep the UI responsive.
6. Build a Next.js App Router application with Server Components, Server Functions, Cache Components, streaming, metadata and image optimisation, and explain the caching model.
7. Build Node.js APIs with Fastify (REST, GraphQL basics, real time with SSE or WebSockets, uploads, background jobs) and consume a Spring Boot API through a generated client.
8. Design PostgreSQL schemas, use Prisma or Drizzle with safe migrations and transactions, and prove that concurrent bookings never double-book.
9. Add sign-in with sessions, OAuth and passkeys through a maintained library, and enforce authorisation in every Server Function and API route.
10. Test at every level (Vitest, Testing Library, MSW, Playwright) and keep a suite fast and reliable in CI.
11. Measure and improve LCP, INP and CLS, set HTTP caching correctly, secure the app against XSS, CSRF and supply-chain risks, and deploy it with Docker, CI and monitoring on free tiers.
12. Ship a streaming LLM feature with tool calls and human confirmation, and present a frontend system design and the capstone in an interview.

Target job titles: in India, Full Stack Engineer, Software Engineer (Frontend or Full Stack), SDE-1/SDE-2, Frontend Engineer and Product Engineer at product companies, start-ups and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Full Stack Developer (TypeScript), Medior Frontend or Full Stack Developer (Netherlands), Full-Stack-Entwickler (Germany) and Software Engineer II (Ireland, Big Tech).

What postings and interviewers check (December 2026): Indian postings commonly ask for TypeScript, React, Next.js and Node.js (often NestJS), PostgreSQL or MongoDB, REST or GraphQL, testing, cloud deployment and CI/CD, with growing mentions of AI features. Interview loops usually have four parts: JavaScript fundamentals (closures, the event loop, promises, implementing `debounce` or `Promise.all`), a 60 to 90 minute machine-coding round building a UI component, a frontend system design round (an autocomplete, a feed, a chat), and React or Next.js depth plus project stories. European employers often add a take-home task and weigh tests, accessibility (the European Accessibility Act has been enforced since 28 June 2025) and readable code.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. The web platform | 1–18 (18) | HTTP, rendering, the event loop, semantic HTML, accessibility, modern CSS, Tailwind | Mixed test; rebuild a broken, inaccessible card layout so it passes axe at five widths in 45 minutes |
| 2. JavaScript and TypeScript | 19–33 (15) | Language depth, async code, modules, the type system, generics, Zod, TypeScript 7 | Mixed test; type and fix a buggy async utility module until `tsc` and 20 tests pass |
| 3. React and Next.js | 34–55 (22) | Components, hooks, effects, server state, forms, the App Router, Server Components, caching | Mixed test; build a cached, validated Next.js page with a Server Function in 60 minutes |
| 4. Back end, data and auth | 56–76 (21) | Node.js, Fastify, APIs, real time, uploads, PostgreSQL, Prisma, Drizzle, Better Auth | Mixed test; add an authenticated feature end to end (migration, API, UI, tests) in 60 minutes |
| 5. Quality and production | 77–99 (23) | Testing, Core Web Vitals, HTTP caching, web security, Docker, CI/CD, observability | Mixed test; diagnose a slow, insecure page and ship the fix through CI |
| 6. AI features, system design and capstone | 100–110 (11) | Streaming LLM UI, tool calls, frontend system design, machine coding, capstone | Final test, a 60-minute mock interview and the capstone demo |

Session mix: 76 lessons, 17 labs (which build the portfolio projects), 11 reviews and 6 checkpoints. Every review and checkpoint includes a 10-minute spoken question and a 15-minute machine-coding warm-up; M17 holds the system design lessons, the interview drill and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 18 weeks; Standard, 9 a week, about 12 weeks; Intensive, 14 a week (2 every day), about 8 weeks.

### A6. Syllabus

Each module heading counts its lessons, its labs and one closing session: a review (mixed quiz, due flashcards, the weakest topic and a machine-coding warm-up) or, for a phase's last module, the phase checkpoint. Labs build DeskDost in one repository, tagged per module so a skipped lab never blocks the next one.

#### M1 · How the web works (6 sessions)

Builds the mental model of the platform that every later performance, security and debugging decision depends on.

- 1.1 HTTP and URLs for product engineers: URL anatomy and encoding, methods and status codes, headers, cookies, redirects, HTTP/2 multiplexing and HTTP/3 over QUIC, TLS in one paragraph, `curl -v` and the DevTools Network panel, reading a waterfall
- 1.2 From bytes to pixels: navigation, HTML parsing and the preload scanner, render-blocking CSS, parser-blocking scripts versus `defer`, `async` and module scripts, the DOM and CSSOM, style, layout, paint and composite, what forces a reflow
- 1.3 The event loop: the call stack, tasks, microtasks (promises, `queueMicrotask`), the rendering steps and `requestAnimationFrame`, long tasks and why they hurt responsiveness, yielding with `scheduler.yield()`, and how Node's event-loop phases differ
- 1.4 Web APIs, storage and DevTools: DOM APIs, event capturing, bubbling and delegation, `fetch` with `AbortController`, cookies versus `localStorage` versus IndexedDB, resource hints (`preload`, `preconnect`, `fetchpriority`), the Performance panel, Lighthouse versus field data
- Lab: dissect DeskDost's slow landing page: record a trace on a throttled mobile profile, find the render-blocking CSS, an oversized hero image and a long task, and fix them in plain HTML and JavaScript; done when lab LCP falls below 2.5 s on the throttled profile and no task after load exceeds 50 ms

#### M2 · Semantic HTML and accessibility (6 sessions)

Makes accessibility a design input, not an audit at the end, starting with the HTML that assistive technology reads.

- 2.1 Semantic HTML: document structure, landmarks, headings, lists, data tables with headers, forms with labels and fieldsets, buttons versus links, the `dialog` and `details` elements, image `alt` text, the `lang` attribute, and why a pile of `div` elements breaks assistive technology
- 2.2 Accessibility foundations: WCAG 2.2 principles and the AA criteria that matter most (contrast, keyboard access, visible and unobscured focus, target size, labels, error identification, reflow at 320 px), the accessibility tree, and how screen readers navigate (NVDA on Windows, VoiceOver on iPhone)
- 2.3 ARIA and interactive patterns: the first rule of ARIA, roles, states and properties, accessible names, live regions, the ARIA Authoring Practices patterns (menu button, combobox, tabs, modal dialog), focus management, roving `tabindex` and the `inert` attribute
- 2.4 Testing accessibility and the law: what axe and Lighthouse catch and what they miss, manual keyboard and screen-reader passes, the European Accessibility Act (enforced since 28 June 2025) and EN 301 549, India's Rights of Persons with Disabilities Act and GIGW in outline, accessibility statements
- Lab: make DeskDost's booking form accessible: labels, error messages, focus order and a custom date picker, tested with axe, the keyboard alone and NVDA or VoiceOver; done when axe reports no violations, a scripted keyboard-only booking completes, and a 2-minute screen-reader walkthrough is recorded

#### M3 · Modern CSS and Tailwind CSS (6 sessions)

Teaches layout and styling that hold up from a 320 px phone to a 1920 px monitor, by hand first and then with Tailwind.

- 3.1 The cascade and the box model: specificity, inheritance, cascade layers (`@layer`), `:where()` and `:is()`, the box model and `box-sizing`, logical properties, units (`rem`, `ch`, dynamic viewport units), custom properties as design tokens
- 3.2 Layout with flexbox and grid: flex axes, grow, shrink and basis, wrapping and `gap`; grid tracks, `fr`, `minmax()`, `auto-fit` versus `auto-fill`, named areas, subgrid; choosing between them for cards, forms and page shells
- 3.3 Responsive and modern CSS: mobile first, media queries versus container queries, fluid type with `clamp()`, `:has()`, native nesting, `@starting-style`, view transitions, `prefers-reduced-motion` and `prefers-color-scheme`, dark themes built from tokens
- 3.4 Tailwind CSS v4: utility-first trade-offs, CSS-first configuration (`@import "tailwindcss"`, `@theme`), tokens, variants and custom variants, container-query utilities, extracting components to avoid class soup, and when plain CSS or CSS Modules fits better
- Lab: build DeskDost's listing page and space card twice, once in plain CSS (grid, container queries, layers) and once in Tailwind v4, both with a dark theme; done when Playwright screenshots at five widths show no horizontal scroll and both versions pass contrast checks
- Checkpoint: Phase 1 mixed test and a practical: rebuild a broken, inaccessible card layout so that it passes axe and works at five widths, in 45 minutes

#### M4 · JavaScript in depth (7 sessions)

Covers the runtime behaviour that Java habits get wrong and that every JavaScript interview tests.

- 4.1 Values, types and coercion: primitives versus objects, `typeof` quirks, `==` versus `===` and `Object.is`, truthiness, floating-point money (store paise as integers, `BigInt`, `Intl.NumberFormat` for rupees), strings and Unicode, copying with `structuredClone`
- 4.2 Scope, closures and `this`: `let`, `const` and the temporal dead zone, lexical scope, closures (and the stale-closure bugs they cause in React), the four `this` binding rules, arrow functions, `call`, `apply` and `bind`
- 4.3 Objects, prototypes and classes: the prototype chain, `class` as syntax over prototypes, private `#` fields, getters and setters, composition over inheritance, immutability with `Object.freeze` and spread copies, iterators and generators
- 4.4 Asynchronous JavaScript: from callbacks to promises and `async`/`await`, error propagation, `Promise.all`, `allSettled`, `race` and `any`, cancellation with `AbortController`, async iteration, and the classic bugs (a forgotten `await`, sequential awaits in a loop, unhandled rejections)
- 4.5 Modules, errors and modern built-ins: ES modules versus CommonJS, dynamic `import()`, top-level `await`, `Error` subclasses and `cause`, `finally`, recent built-ins (`toSorted`, `Object.groupBy`, iterator helpers, `Set` methods), and the `Temporal` date API's status
- Lab: "DeskDost utils": implement and test `debounce`, `throttle`, retry with back-off and abort, a typed event emitter, a rupee formatter and a concurrency-limited `mapAsync`, with Vitest; done when 40 tests pass and the learner scores 9 of 10 on predicting event-loop output order

#### M5 · TypeScript in depth (8 sessions)

Teaches the type system as a design tool, then guards the places where types vanish at runtime.

- 5.1 The type system's model: structural typing, inference, `any` versus `unknown` versus `never`, literal types and `as const`, type assertions and why to avoid them, `satisfies`, excess property checks, type-only imports
- 5.2 Narrowing and unions: control-flow analysis, `typeof`, `instanceof`, `in` and equality narrowing, discriminated unions for UI and booking states, exhaustiveness checks with `never`, user-defined type guards and assertion functions
- 5.3 Generics: generic functions and constraints with `extends`, default type parameters, inference from arguments, `keyof` and indexed access types, generic React components, and how to avoid generics nobody can read
- 5.4 Type-level tools: utility types (`Partial`, `Required`, `Pick`, `Omit`, `Record`, `ReturnType`, `Awaited`), mapped types with key remapping, conditional types with `infer`, template literal types, branded types for IDs and money
- 5.5 Configuring and running TypeScript: `tsconfig.json` (`strict`, `noUncheckedIndexedAccess`, `moduleResolution: "bundler"`, `verbatimModuleSyntax`), project references, TypeScript 7's native compiler (written in Go, about ten times faster) and the tools that still need TypeScript 6's JavaScript API, running `.ts` files in Node through type stripping, declaration files
- 5.6 Runtime validation with Zod: why types vanish at runtime, schemas as the single source of truth (`z.infer`), parsing at every trust boundary (forms, request bodies, environment variables, third-party APIs, LLM output), Zod 4 features, readable errors, the Standard Schema interface and alternatives (Valibot, ArkType)
- Lab: type the DeskDost domain: branded IDs, a discriminated-union booking state machine, a typed API client, and Zod schemas shared by client and server, under `strict` with 12 type tests (`expectTypeOf`); done when `tsc --noEmit` is clean, the type tests pass and a deliberately wrong call fails to compile
- Checkpoint: Phase 2 mixed test and a practical: type and fix a buggy asynchronous utility module until `tsc` is clean and 20 tests pass

#### M6 · React fundamentals (8 sessions)

Builds an accurate model of how React renders, so that state, effects and performance stop being trial and error.

- 6.1 Thinking in React: components, JSX, props, composition and `children`, lists and keys (and why index keys lose state), conditional rendering, one-way data flow, turning a design into a component tree, React 19 basics with Vite
- 6.2 State and events: `useState`, batching, state as a snapshot, updater functions, immutable updates to objects and arrays, lifting state up, controlled versus uncontrolled inputs, deriving values instead of duplicating state
- 6.3 Effects and their pitfalls: effects as synchronisation with outside systems, dependency arrays, cleanup, Strict Mode's double run in development, race conditions in fetching, "you might not need an effect", and `useEffectEvent` for reading the latest values without re-running
- 6.4 Refs, context, reducers and custom hooks: `useRef` for DOM nodes and mutable values, `ref` as a plain prop in React 19, `useReducer` for complex transitions, context for dependency injection and themes, avoiding context re-render storms, writing custom hooks
- 6.5 Rendering behaviour and performance: what triggers a render, reconciliation and keys, `memo`, `useMemo` and `useCallback`, the React Compiler (1.0, automatic memoisation) and when manual memoisation still matters, the React Profiler, list virtualisation
- 6.6 Concurrent React: `Suspense` boundaries, `useTransition` and `startTransition`, `useDeferredValue`, error boundaries, the `Activity` component for hidden UI, the `ViewTransition` component (stable in React 19.3), and `use` for promises and context
- Lab: DeskDost search in React with Vite: filters, a keyboard-navigable results list, URL-synced state, a debounced search with cancellation and an accessible modal; done when 25 Testing Library tests pass and the Profiler shows a filter change re-renders only the results list

#### M7 · Data, forms and component architecture (6 sessions)

Separates server state from client state and gives forms and components a structure that survives a growing team.

- 7.1 Server state with TanStack Query: query keys, caching and `staleTime`, background refetching, mutations, optimistic updates with rollback, pagination and infinite queries, prefetching, devtools, and why server state is not client state
- 7.2 Client state: when `useState` and context are enough, Zustand stores and selectors, the URL as state (search params), persisted state, avoiding global-state sprawl; Redux Toolkit awareness for existing codebases
- 7.3 Forms: React Hook Form with Zod resolvers, field arrays, async validation, accessible error messages, React 19 Actions (`useActionState`, `useFormStatus`, `useOptimistic`), file inputs, progressive enhancement
- 7.4 Component architecture: container and presentational roles, compound components, headless libraries (Radix, React Aria) and copy-in component kits, a token-based design system, Storybook in outline, organising folders by feature
- Lab: DeskDost booking flow: a slot picker, a guest-details form with React Hook Form and Zod, an optimistic booking that rolls back on a simulated conflict from MSW, and a Zustand booking cart; done when tests cover success, validation errors, conflict rollback and retry after going offline

#### M8 · Next.js and the App Router (8 sessions)

Moves the product to Next.js and teaches the server-first model, its caching and its sharp edges.

- 8.1 The App Router model: file-system routing, layouts and templates, route groups, dynamic segments, `loading.tsx`, `error.tsx` and `not-found.tsx`, parallel and intercepting routes in outline, Next.js 16 defaults (Turbopack, async request APIs)
- 8.2 Server and Client Components: the `"use client"` boundary, what may cross it (serialisable props only), composition with server parents and client leaves, `server-only`, data fetching in Server Components, the RSC payload and its effect on bundle size
- 8.3 Server Functions and mutations: `"use server"`, forms with Actions, Zod validation on the server, `revalidatePath` and `updateTag`, redirects and errors, why every Server Function is a public endpoint that must check authorisation, and React2Shell (CVE-2025-55182) as a patching lesson
- 8.4 Caching and rendering: static versus dynamic rendering, Cache Components (`cacheComponents`, `"use cache"`, `cacheLife`, `cacheTag`), recommended since Next.js 16.4 and on by default in new apps, partial prerendering, request-time APIs (`cookies()`, `headers()`), and the older fetch-cache model in existing code
- 8.5 Route Handlers, Proxy and runtimes: `route.ts` for webhooks and public endpoints, `proxy.ts` (renamed from `middleware.ts` in Next.js 16) and why it is not an authorisation layer (CVE-2025-29927), Node.js versus edge runtimes, streaming responses
- 8.6 Streaming, media and SEO: `Suspense` streaming, `next/image` (`sizes`, priority, formats), `next/font`, the Metadata API, `sitemap.ts` and `robots.ts`, Open Graph images, structured data, and SEO for a marketplace's listing pages
- Lab: DeskDost on Next.js: listing and space pages as Server Components with Cache Components and tags, a booking Server Function with Zod and authorisation, a PaySetu webhook Route Handler with HMAC checks, and metadata with an Open Graph image; done when Lighthouse SEO and accessibility both score 100 and a price update shows on the next request
- Checkpoint: Phase 3 mixed test and a practical: build a cached, validated Next.js page with a Server Function and its tests in 60 minutes

#### M9 · Node.js back ends and APIs (8 sessions)

Builds the API side of the product in TypeScript, with a Spring Boot service as an alternative back end.

- 9.1 Node.js for back-end work: V8, libuv and the thread pool, Node 26 LTS features, ES modules in Node, `node --watch`, the built-in test runner and `fetch`, type stripping, configuration from validated environment variables, graceful shutdown
- 9.2 HTTP servers with Fastify and Express: routing, plugins and hooks versus middleware, schema-based validation and serialisation with Zod type providers, error handling, Pino logging, Express 5's async error handling, Hono awareness, and NestJS awareness (modules, dependency injection and decorators, close to Spring)
- 9.3 API design: resources and status codes, cursor versus offset pagination, filtering, idempotency keys for bookings and payments, problem details (RFC 9457), versioning, OpenAPI generation, rate limits
- 9.4 GraphQL, tRPC and Spring Boot: GraphQL schemas, resolvers, the N+1 problem and DataLoader, depth limits and persisted queries; tRPC's end-to-end types and their trade-offs; when REST is still best; calling a Spring Boot API from Next.js through an OpenAPI-generated TypeScript client
- 9.5 Real time: WebSockets versus Server-Sent Events versus polling, SSE from a Route Handler or Fastify, reconnection and back-pressure, fan-out across instances with Redis pub/sub, presence and live availability
- 9.6 Files and background work: uploads with presigned URLs to S3-compatible storage (MinIO locally, R2 or S3 in production), size and type checks, image processing with Sharp, queues with BullMQ for e-mails and thumbnails, scheduled jobs, idempotent workers
- Lab: the DeskDost API with Fastify: REST endpoints with Zod type providers and OpenAPI, cursor pagination, idempotent bookings, SSE live availability, presigned photo uploads to MinIO and a BullMQ thumbnail worker; done when contract tests pass, two browser tabs see availability change within one second, and a repeated booking request creates one booking

#### M10 · PostgreSQL with Prisma and Drizzle (7 sessions)

Puts the learner's SQL strength to work in TypeScript, with concurrency treated as a correctness problem.

- 10.1 PostgreSQL for product engineers: the DeskDost schema (spaces, slots, bookings, payments, reviews), constraints and indexes, `timestamptz`, money as integer paise, `EXPLAIN ANALYZE`, PostgreSQL in Docker or on Neon's free tier
- 10.2 Prisma ORM 7: the schema, the TypeScript-only client from the `prisma-client` generator, relations and `include`, migrations (`migrate dev` versus `migrate deploy`), seeding, driver adapters, typed raw SQL, and performance traps (N+1 queries, over-fetching)
- 10.3 Drizzle ORM: schemas as TypeScript, SQL-shaped queries and relational queries, `drizzle-kit` migrations, where Drizzle's closeness to SQL wins, and its 1.0 status
- 10.4 Transactions and concurrency: PostgreSQL isolation levels, making double bookings impossible (exclusion constraints over `tstzrange`, `SELECT ... FOR UPDATE`, unique constraints), optimistic concurrency with a version column, interactive transactions in Prisma and Drizzle, retries on serialisation failures
- 10.5 Data in production: connection pooling (PgBouncer, serverless drivers), zero-downtime migrations (expand and contract), backups, row-level security, PostgreSQL full-text and `pg_trgm` search versus a search engine, caching with Redis or Valkey
- Lab: the DeskDost data layer: schema and migrations in Prisma, a Drizzle version of the booking repository, an exclusion constraint against overlaps and 500 seeded spaces; done when 100 concurrent attempts on one slot produce exactly one booking and `EXPLAIN` shows the search query using an index

#### M11 · Authentication and authorisation (6 sessions)

Adds identity with a maintained library and makes authorisation a rule checked on every server path.

- 11.1 Sessions, cookies and tokens: session cookies (`HttpOnly`, `Secure`, `SameSite`), JWT trade-offs (revocation, size, storage), why tokens in `localStorage` are risky, refresh-token rotation, CSRF with cookie sessions
- 11.2 OAuth 2.0 and OpenID Connect for web apps: authorisation code with PKCE, signing in with Google or GitHub, ID tokens versus access tokens, the backend-for-frontend pattern, scopes, account linking
- 11.3 Better Auth in practice: e-mail and password with verification, social sign-in, sessions stored in PostgreSQL, passkeys, two-factor authentication, organisation and role plugins; Auth.js now maintained by the Better Auth team; managed options (Clerk, Supabase Auth, Auth0) and lock-in
- 11.4 Authorisation in full-stack apps: roles (guest, member, host, admin), ownership checks in every Server Function and API route, never trusting the client, a data-access layer that enforces rules, multi-tenant data, protecting uploaded files
- Lab: DeskDost accounts with Better Auth (e-mail, GitHub sign-in and passkeys), host and admin roles, and ownership checks on bookings and listings; done when 12 tests prove a member cannot edit another host's space through the UI, a Server Function or the API
- Checkpoint: Phase 4 mixed test and a practical: add an authenticated feature end to end (migration, API or Server Function, UI and tests) in 60 minutes

#### M12 · Testing full-stack applications (6 sessions)

Builds a test suite that catches real regressions quickly, including in code written with AI assistants.

- 12.1 Testing strategy: the testing trophy versus the pyramid, what to test at each level, test data builders, flaky-test causes, coverage as a signal, and reviewing and testing AI-generated code (plausible but wrong logic, invented APIs, missing edge cases)
- 12.2 Unit and component tests: Vitest, Testing Library queries by role, `user-event`, async utilities, testing custom hooks, Vitest browser mode, snapshot pitfalls
- 12.3 Mocking and integration: MSW handlers shared by tests and development, testing Server Components and Server Functions, API tests against a real PostgreSQL with Testcontainers, contract tests from the OpenAPI file
- 12.4 End-to-end with Playwright: locators, auto-waiting, fixtures, saved authentication state, network mocking, visual comparisons, axe checks, traces, parallel runs and sharding in CI
- Lab: the DeskDost test suite: Vitest unit and component tests, MSW, Testcontainers-backed API tests and five Playwright journeys (search, book, pay, cancel, host edit) with axe checks; done when the suite runs in under 5 minutes locally (recorded) and catches a planted booking regression

#### M13 · Performance and caching (6 sessions)

Turns "it feels slow" into measured, fixed and budgeted numbers.

- 13.1 Core Web Vitals: LCP, INP and CLS, their thresholds (2.5 s, 200 ms and 0.1 at the 75th percentile), lab versus field data, CrUX, the `web-vitals` library with attribution, real-user monitoring
- 13.2 Loading performance: the critical rendering path, images (formats, `srcset` and `sizes`, lazy loading, `fetchpriority`), fonts, code splitting and dynamic imports, bundle analysis, tree shaking, third-party scripts
- 13.3 Runtime performance and INP: long tasks, the Long Animation Frames API, yielding to the main thread, layout thrashing, React rendering costs, virtualisation, web workers, CSS containment
- 13.4 HTTP caching and CDNs: `Cache-Control` directives (`max-age`, `s-maxage`, `no-cache` versus `no-store`, `immutable`, `stale-while-revalidate`), validators (`ETag`, `Last-Modified`, `304`), `Vary`, content-hashed assets, CDN caching of dynamic pages, invalidation
- Lab: a DeskDost performance budget: measure with the `web-vitals` library on a throttled profile, cut the listing page's JavaScript by 30% or more, fix an INP problem in the filters and a CLS problem from late images; done when a Lighthouse CI budget passes and before-and-after numbers are recorded

#### M14 · Web security for full-stack engineers (6 sessions)

Covers the attacks a full-stack engineer must prevent in TypeScript code (depth in the Cybersecurity: AppSec, Cloud Security and DevSecOps course).

- 14.1 XSS and CSP in React and Next.js: why JSX escaping is not enough (`dangerouslySetInnerHTML`, `javascript:` URLs, rendered Markdown), sanitising with DOMPurify, a nonce-based CSP in Next.js, Trusted Types support in React 19.3
- 14.2 CSRF, CORS and cookies: what `SameSite` does and does not stop, origin checks for Server Functions, CORS for a separate API (credentials, preflight, allow-lists), cookie prefixes, `frame-ancestors` against clickjacking
- 14.3 Server-side risks in JavaScript back ends: injection through raw queries and NoSQL operators, SSRF in URL-preview and image fetchers, path traversal in file serving, prototype pollution, ReDoS, brute force and rate limits, keeping secrets on the server
- 14.4 Dependencies and the npm supply chain: lockfiles and `npm ci`, `npm audit` and OSV-Scanner, the 2025 npm worm campaigns and the npm packages compromised after the March 2026 Trivy incident, install scripts and `--ignore-scripts`, provenance and trusted publishing, Renovate or Dependabot, patching framework CVEs fast
- Lab: secure DeskDost: fix a stored XSS in Markdown reviews, add a nonce-based CSP, origin checks on Server Functions, rate limits on sign-in, an SSRF-safe link preview and a dependency gate in CI; done when the provided attack scripts fail and a ZAP baseline scan of the local build shows no high alerts

#### M15 · Deployment and operations (5 sessions)

Ships DeskDost to free tiers with a pipeline and the signals needed to run it.

- 15.1 Hosting and runtime choices: managed platforms (Vercel Hobby is for non-commercial use only, Netlify's credit-based free plan, Cloudflare Workers and Pages), containers on Render or Fly.io, serverless versus long-running servers (WebSockets and queues need the latter), Neon or Supabase for PostgreSQL, environment variables (server-only versus `NEXT_PUBLIC_`), cost and lock-in
- 15.2 Containers and CI/CD: multi-stage Dockerfiles for Next.js `output: "standalone"` and Fastify, non-root users, Compose for the full stack, a GitHub Actions pipeline (cached installs, lint, type-check, tests, Playwright, build), preview deployments per pull request, database migrations in the pipeline, rollbacks
- 15.3 Observability and operations: structured logs, error tracking (Sentry's free tier or a self-hosted alternative), OpenTelemetry traces from Next.js instrumentation and Fastify, uptime checks, feature flags, privacy-respecting analytics with DPDP and GDPR consent basics
- Lab: ship DeskDost: Docker images, a GitHub Actions pipeline with every gate and preview deployments, the web app on a free tier, the API and PostgreSQL on free-tier hosts (or local Compose behind a tunnel), error tracking and an uptime check; done when a pull request gets a preview URL and a failing test blocks the merge
- Checkpoint: Phase 5 mixed test and a practical: diagnose a slow, insecure page and ship the fix through CI with a test that proves it

#### M16 · AI features in web apps (5 sessions)

Adds an LLM feature the way a product team would: streamed, typed, safe and measured (model internals and RAG in the Generative AI and LLM Engineering course).

- 16.1 LLM features as product work: where AI helps a marketplace (intent search, review summaries, listing drafts), model choice, cost per request in rupees, latency budgets, privacy (no personal data to providers without consent), a small evaluation set and fallbacks
- 16.2 Streaming responses with the AI SDK: streaming text from a Route Handler, the React chat hooks and message parts, structured output validated with Zod, cancellation, per-user rate limits and quotas, provider-agnostic code across hosted APIs and a local Ollama model
- 16.3 Tool calls from the UI: tools defined with Zod schemas, server-side execution against DeskDost's search and booking APIs, human approval before any booking, rendering tool results as UI, prompt injection through listing text, logging and replaying conversations
- Lab: the DeskDost assistant: a streaming chat that finds spaces by intent with a search tool, proposes a booking the user must confirm, cites the listings used and degrades gracefully when the model is slow; done when 15 scripted conversations pass (with recorded responses for offline runs) and no booking happens without confirmation

#### M17 · Frontend system design and capstone (6 sessions)

Turns the course into interview performance: design rounds, machine coding and a capstone that proves ownership.

- 17.1 The frontend system design method: requirements (functional and non-functional), component architecture, the data model and API contract, state ownership, rendering strategy (CSR, SSR, static, streaming), performance and accessibility budgets, internationalisation, offline behaviour, observability
- 17.2 Component-level designs: an autocomplete (debouncing, caching, races, keyboard and screen-reader behaviour), a data table with sorting and virtualisation, a date-range picker, a design-system button and modal API
- 17.3 Application-level designs: an infinite news feed, a chat app, the DeskDost search and booking flow, a collaborative document in outline; trade-offs in pagination, real time, caching and optimistic updates
- 17.4 Machine coding and interview drill: timed 60-minute builds (star rating, tabs, nested comments, file explorer), JavaScript utilities (`Promise.all`, deep clone, `debounce`, an event emitter), React and Next.js depth questions, take-home tasks common in Europe, project stories with real numbers
- Lab: capstone integration: final DeskDost release with the assistant behind a feature flag, all gates green, a recorded performance and accessibility report, README, architecture diagram, ADRs and a recorded demo
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Area | Tools (verify at build time; values as of December 2026) |
|---|---|
| Runtime and language | Node.js 26 LTS (via `fnm` or `nvm` in WSL), npm or pnpm, TypeScript 7.x, with TypeScript 6 installed where tools still need its JavaScript API |
| Front end | React 19.3, Next.js 16.x, Vite 8, Tailwind CSS v4.x, TanStack Query, Zustand, React Hook Form, Zod 4 |
| Back end and data | Fastify 5, Express 5 for comparison, PostgreSQL in Docker or Neon, Prisma 7, Drizzle, Redis or Valkey, MinIO, BullMQ, Better Auth |
| Testing and quality | Vitest 4, Testing Library, MSW 2, Playwright, axe-core, Testcontainers for Node, ESLint with typescript-eslint, Prettier, Lighthouse CI |
| AI | The AI SDK (7.x at the time of writing), Ollama with a small open model, optionally a free API tier |
| Delivery | Docker Desktop or Docker Engine in WSL, GitHub Actions, a free hosting tier, Sentry free tier, ZAP for the security lab |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS; code in the Linux file system (`~/deskdost`), not `/mnt/c`, because file watching and installs are much faster there; Node.js through `fnm` inside WSL; VS Code with the WSL extension; browsers on Windows reach the dev server through `localhost` forwarding; Playwright browsers installed inside WSL. macOS and Linux: the same Node.js manager and Docker; OS tabs only where commands differ. For real-device checks, use the dev server's network URL on the iPhone over the same Wi-Fi.

Free-tier guardrails: deploy only non-commercial demo builds to Vercel Hobby; keep databases on free plans with auto-suspend (Neon) and seed data only; set spending limits to zero wherever a host allows it; store API keys in environment variables, never in the repository; LLM labs default to a local model and cap tokens per request and per day; every hosted resource is listed in `labs/DEPLOYED.md` with a teardown command.

Lab conventions: one monorepo, `labs/deskdost/`, with `apps/web` (Next.js), `apps/api` (Fastify), `packages/shared` (types and Zod schemas) and `packages/ui`; each module's lab is a tagged starting point (`m06-start`) and solution (`m06-done`) with a `labs/mNN/README.md` (goal, steps, expected output, the three likely failures, clean-up, a reflection question), `verify.sh` and `verify.ps1`. Verify scripts run type-checks, tests and lab-specific checks (bundle size, axe, a concurrency test) and end with PASS or FAIL.

In-browser execution: the app runs real JavaScript, CSS and a production build of React for its widgets, so event-loop snippets, layout challenges and re-render demos execute for real. TypeScript is not embedded: its JavaScript build is several megabytes, beyond the size budget, and TypeScript 7 has no JavaScript API. Type puzzles therefore show diagnostics recorded from the real compiler at build time for every offered answer, plus an optional "Check with the real compiler" button that loads TypeScript 6's JavaScript build from one allowed CDN origin, needs internet, and always offers the offline alternative of a copyable local `tsc` command.

### A8. Interactive widgets for this course

1. Event-loop visualiser: the call stack, Web APIs, the task queue, the microtask queue and the render step, animated for snippets that mix `setTimeout`, promises, `await`, `queueMicrotask` and `requestAnimationFrame`. The learner predicts the console order first; feedback shows the first divergence and why. Real: every snippet also runs in the page and its output is compared with recordings from Chrome and Node made at build time, with Node differences labelled.
2. Rendering pipeline visualiser: parse, style, layout, paint and composite as lanes. The learner toggles render-blocking CSS, `defer` and `async`, and animates properties that trigger layout (`width`), paint (`background-color`) or only compositing (`transform`), and sees which stages re-run. A documented model, cross-checked against Performance-panel traces recorded at build time.
3. CSS layout playground: live flexbox and grid controls over real elements with challenges ("three cards per row at 1024 px without a media query"). Checks are real: computed geometry from `getBoundingClientRect` at several container widths.
4. React re-render visualiser: a component tree running on a bundled production build of React. The learner changes state at a node, predicts which components re-render, then sees render counts and highlights; toggles add `memo`, stable callbacks, split contexts or compiled variants. Real React rendering; "React Compiler on" variants were compiled by the real compiler at build time.
5. Hooks pitfall exercises: buggy components with a stale closure, a missing dependency, an object dependency that loops, a fetch race and a missing cleanup. The learner picks or edits the fix (dependency arrays are parsed), and a harness with fake timers and a mock `fetch` runs the component and shows the timeline. Real execution of predefined variants; free-form code is not executed.
6. TypeScript type puzzles: narrowing, generics, mapped and conditional types and Zod inference, as "will this compile?", "fill the type" and "fix the error". Feedback shows the real compiler diagnostics recorded at build time for each option (see A7), with an explanation and the optional live check.
7. HTTP caching simulator: browser cache, CDN and origin on a timeline. The learner sets `Cache-Control`, `ETag`, `Vary` and `stale-while-revalidate`, then replays reloads, navigations and a deploy, and sees hits, misses, `304` revalidations and stale serves per layer, with challenges such as "HTML always fresh, assets cached for a year". A documented RFC 9111 model, cross-checked against responses recorded from a local server.
8. Core Web Vitals simulator: a loading timeline for the DeskDost listing page. The learner applies fixes (preload the hero, set `fetchpriority`, size images, change font loading, split code, defer a third-party script, reserve space, break up a long task) and sees LCP, INP and CLS move against the thresholds with reasons. A documented model calibrated against real Lighthouse runs of the lab pages.
9. Accessibility audit exercises: rendered snippets with planted issues (a missing label, low contrast, a clickable `div`, a focus trap, a missing `alt`, skipped heading levels, misused ARIA). The learner flags issues and chooses fixes; keyboard and focus checks run live, and axe results come from build-time runs (or embedded axe-core if the size budget allows, labelled).
10. Server and Client Component planner: a page design whose components the learner assigns to the server or the client. The tool checks the rules (hooks and event handlers need the client; secrets and database calls stay on the server; non-serialisable props cannot cross the boundary) and shows the client bundle size of the chosen split. Rule-based, with bundle sizes recorded from real builds of each variant.

Every widget has play, pause, step, reset and speed controls where it animates, works with the keyboard, honours reduced motion and explains each step in words.

### A9. Portfolio projects

All four are parts of DeskDost, so together they show one product built and run end to end.

#### P1 · Fast, accessible marketing and listing pages (M1, M2, M3)

- Problem and features: the landing and listing pages lose mobile visitors on slow networks and fail screen-reader users; rebuild them with semantic HTML, modern CSS and Tailwind, responsive images, a dark theme and accessible navigation. Stack: HTML, CSS, Tailwind v4, Vite, Playwright, axe.
- Acceptance: Lighthouse mobile performance 95 or more and accessibility 100; lab LCP under 2.5 s and CLS under 0.05 on the throttled profile; no axe violations; no horizontal scroll from 320 to 1920 px. Stretch: a container-query card system documented as tokens.
- Publish: README with before-and-after metrics, screenshots at five widths and an accessibility statement.
- Resume bullets: "Rebuilt a marketplace landing page, cutting mobile LCP from [X] s to [Y] s and reaching a Lighthouse accessibility score of 100." "Delivered responsive layouts from 320 px to 1920 px with zero axe violations, verified in CI with Playwright."

#### P2 · DeskDost web app (M4 to M8)

- Problem and features: members search, compare and book spaces; build the React and Next.js front end with typed domain models, URL-synced search, TanStack Query, an optimistic booking flow, Server Components with Cache Components, metadata and Open Graph images. Stack: TypeScript, React 19, Next.js 16, TanStack Query, Zustand, React Hook Form, Zod.
- Acceptance: `strict` TypeScript with no `any` in application code; 60 or more component and hook tests; Lighthouse SEO and accessibility 100 on space pages; filter interactions under 200 ms INP in lab measurement; a price update visible on the next request. Stretch: view transitions between listing and detail pages.
- Publish: README with a component tree, the caching map (what is cached, for how long and how it is invalidated), test counts and metrics.
- Resume bullets: "Built a Next.js 16 marketplace front end with Server Components and tag-based caching, serving space pages in [X] ms at the 75th percentile." "Designed an optimistic booking flow with rollback that kept perceived booking time under [X] ms, covered by [N] tests."

#### P3 · DeskDost platform API and data (M9, M10, M11)

- Problem and features: the product needs a real back end: a Fastify API with OpenAPI, PostgreSQL through Prisma and Drizzle, idempotent bookings, live availability over SSE, photo uploads, background thumbnails, and Better Auth with passkeys and roles. Stack: Node.js 26, Fastify, PostgreSQL, Prisma, Drizzle, Redis, MinIO, BullMQ, Better Auth.
- Acceptance: zero double bookings across 10 runs of a 100-request concurrency test; contract tests for every endpoint; 12 or more authorisation tests; availability updates within one second across two clients; p95 API latency under 150 ms for search at the learner's recorded local load. Stretch: a Spring Boot 4 implementation of the same OpenAPI contract that the web app can switch to.
- Publish: README with an ERD, the API contract, the concurrency proof, authorisation rules and load-test numbers.
- Resume bullets: "Designed a PostgreSQL booking model with exclusion constraints that held at zero double bookings under [N] concurrent requests." "Built a typed Fastify API with OpenAPI contracts and SSE live updates, reaching p95 [X] ms at [Y] requests per second."

#### P4 · Capstone: DeskDost in production, with an AI assistant (M12 to M17)

- Problem and features: run DeskDost as a production-like product: deployed to free tiers through a gated pipeline, monitored, secured with a CSP and dependency gates, held to a performance budget, and extended with an AI assistant that searches by intent and books only after confirmation; plus a written frontend system design of the search and booking experience.
- Acceptance: every pull request gets a preview and runs lint, type-check, unit, integration, Playwright, axe, Lighthouse CI and dependency checks; the production build meets the budget (LCP under 2.5 s, INP under 200 ms, CLS under 0.1 in lab runs); the attack scripts from M14 fail; 15 assistant conversations pass with zero unconfirmed bookings; a 10-minute demo. Stretch: real-user Web Vitals collected from the deployed site.
- Publish: README (overview, architecture diagram, run and deploy steps, ADRs, test strategy, performance and accessibility report, security measures, AI design and limits), the system design document and a 3-minute demo script.
- Resume bullets: "Shipped a full-stack TypeScript marketplace (Next.js, Fastify, PostgreSQL) with CI gates and monitoring, holding LCP at [X] s and INP at [Y] ms in production." "Added an LLM booking assistant with tool calls and human confirmation, resolving [X]% of [N] scripted requests with zero unconfirmed actions."

### A10. Interview preparation

Question bank: at least 200 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent interview reports.

| Category | Count |
|---|---|
| Web platform, HTTP and browsers | 14 |
| HTML, accessibility and CSS | 16 |
| JavaScript | 28 |
| TypeScript | 18 |
| React | 28 |
| Next.js | 16 |
| Node.js, APIs and real time | 16 |
| Databases and ORMs | 10 |
| Authentication and security | 14 |
| Testing | 8 |
| Performance and caching | 12 |
| Deployment and operations | 6 |
| AI features | 6 |
| Frontend system design | 10 |
| Behavioural and project stories | 8 |

#### Must-include questions

1. What happens between typing a URL and seeing the page?
2. Explain the event loop, and predict the output of a snippet that mixes `setTimeout`, promises and `await`.
3. Microtasks versus tasks: how can a promise chain block rendering?
4. What is a closure? Show a bug closures cause and fix it.
5. How is `this` set for normal functions, arrow functions and class methods?
6. How does prototypal inheritance work, and how does `class` relate to it?
7. `Promise.all`, `allSettled`, `race` and `any`: when do you use each? Implement `Promise.all`.
8. Implement `debounce` and `throttle`. Where would you use each?
9. `any`, `unknown` and `never`: when do you use each?
10. What are discriminated unions, and how do you get exhaustiveness checking?
11. Write a typed `groupBy` with generics and constraints.
12. Implement `Omit` with mapped and conditional types.
13. Why validate at runtime if you already use TypeScript? Where do the Zod schemas live?
14. What changed with TypeScript 7, and what still depends on TypeScript 6?
15. How does React decide what to re-render, and what do keys do?
16. When should you not use `useEffect`? Give three examples.
17. Explain a stale closure in a hook and two ways to fix it.
18. When are `memo`, `useMemo` and `useCallback` worth it, and what does the React Compiler change?
19. Controlled or uncontrolled inputs: what are the trade-offs for forms?
20. What do Suspense and transitions do, and how does `useTransition` keep the UI responsive?
21. Server Components versus Client Components: what runs where, and what can cross the boundary?
22. How does caching work in Next.js 16 with Cache Components, and how do you invalidate it?
23. Why must every Server Function check authorisation, and what did React2Shell teach about patching?
24. CSR, SSR, static generation and streaming: which would you choose for a listing page, a dashboard and a blog?
25. Why use TanStack Query instead of `useEffect` with `useState` for server data?
26. How do you prevent double bookings at the database level?
27. Sessions or JWTs for a web app? Justify your choice.
28. Explain XSS, CSRF and CORS, and how each is handled in a Next.js app.
29. What are LCP, INP and CLS? How would you fix a poor INP?
30. `no-cache` versus `no-store`, `ETag` and `stale-while-revalidate`: what does each do?
31. How do you make a custom dropdown accessible?
32. WebSockets, SSE or polling for live availability: what are the trade-offs?
33. How would you stream an LLM response to the UI and let it call tools safely?
34. Design an autocomplete component end to end.
35. Tell me about a feature you owned end to end and what you measured.

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): a page that is fast on the laptop and slow on a phone; a filter that freezes on every keystroke; stale prices after an update; double bookings during a sale; a hydration mismatch only in production; a CORS error that curl does not show; a memory leak from an effect without cleanup; a bundle that doubled after one import; a screen reader that skips the booking button; an AI assistant that tried to book without asking.

Machine-coding and design exercises: 12 timed builds (star rating, tabs, accordion, modal, toast queue, nested comments, file explorer, infinite list, autocomplete, data table, stopwatch, form wizard) with rubrics covering function, accessibility, state design and tests; 8 frontend system design prompts (autocomplete, news feed, chat, booking calendar, image gallery, notifications, collaborative editor, design-system library) with model answers.

| Mock format | Length | Structure |
|---|---|---|
| JavaScript and TypeScript screen | 45 min | Fundamentals, output prediction, one utility implementation |
| Machine coding | 75 min | Build a component with React and tests, then extend it |
| Frontend system design | 60 min | Requirements, architecture, data and state, performance, accessibility |
| Full-stack deep dive | 60 min | Capstone walkthrough, three decisions drilled, one failure story |
| Behavioural | 30 min | Four STAR stories: ownership, conflict, failure, learning |

Rubric, 1 to 4 on each: correctness, depth (explains why), trade-offs, production awareness (performance, accessibility, security, testing) and communication, with examples of a 2 and a 4. A mean of 3 or more in the machine-coding and design mocks suggests SDE-2 readiness.

Certifications: none are needed for these roles; a deployed product, tests and measured results carry more weight. If an employer asks, check the current status of the OpenJS Foundation's Node.js certifications before recommending one, and mark any exam as optional.

### A11. Running scenario, look and extras

Scenario: DeskDost, a fictional marketplace from Pune for booking co-working desks, meeting rooms and podcast studios by the hour or day, with spaces in Baner and Kharadi (Pune), Koramangala and HSR Layout (Bengaluru), and HITEC City (Hyderabad). Members search and book, hosts list and manage spaces, and payments go through "PaySetu", a fictional UPI sandbox with signed webhooks and late callbacks. Consistent data: spaces like `DD-PNQ-0042` ("Baner Studio Loft", day desk ₹450, illustrative), bookings like `DD-BKG-2027-000318`, members Rohan (Baner, 411045), Meera (HITEC City, 500081) and Lena, an Amsterdam visitor who raises EU accessibility and consent questions, host Imran (Koramangala), and a team of Kavya (product manager), Sana (designer and accessibility lead) and Arjun (tech lead). All data is synthetic, prices and GST are illustrative configuration, and every URL uses `deskdost.example`. The story escalates: a slow landing page on a mid-range phone (M1), an accessibility complaint about the booking form (M2), a search that re-renders on every keystroke (M6), stale availability after caching (M8), double bookings during a Diwali offer (M10), a stored XSS in reviews (M14), launch week on free tiers (M15) and the assistant launch (M16). No real company's internals appear.

Look: accent `#a21caf` (fuchsia) with a soft tint such as `#fdf4ff`, and lighter tuned shades for the dark theme so text and buttons pass contrast checks. Motif: building blocks that snap together (a component tree as stacked tiles) for icons, headers and the progress ring. Diagrams use rounded tiles for components (solid outline for Server Components, dashed for Client Components, always labelled as well), cylinders for data stores, lanes for the event loop and the rendering pipeline, a cloud for CDNs and solid arrows for requests with dashed arrows for streams. Draw neutral, labelled icons, with no framework or vendor logos.

Cheat sheets: HTTP status codes and headers; the critical rendering path; event-loop ordering rules; semantic HTML and ARIA patterns; WCAG 2.2 AA quick list; flexbox and grid; modern CSS selectors and units; Tailwind v4 configuration; JavaScript array, object, promise and async patterns; TypeScript utility and conditional types; tsconfig options; Zod recipes; React hooks rules and effect patterns; TanStack Query options; Next.js file conventions, caching APIs and rendering choices; Fastify and Express compared; Prisma and Drizzle side by side; PostgreSQL locking and constraints; cookie and CSP settings; Core Web Vitals fixes; `Cache-Control` recipes; Vitest, Testing Library and Playwright APIs; Dockerfile for Next.js; GitHub Actions for Node. Glossary: at least 150 terms, each with the module where it is taught, with US spellings (`optimization`, `behavior`) as search aliases.

Extra pages: a machine-coding problem set (12 builds with starter files, rubrics and model solutions); frontend system design walkthroughs; a version matrix with check dates; a "Legacy patterns" page (Pages Router, `getServerSideProps`, `middleware.ts`, implicit fetch caching, class components, Create React App) for reading older code; a "From Java to TypeScript" page mapping familiar Java and Spring ideas (interfaces, generics, dependency injection, exceptions, `CompletableFuture`) to their TypeScript and Node equivalents.

### A12. Verify at build time

1. React: the current version (19.3, released 9 September 2026, with no React 20 announced at the time of writing), the stable status of `ViewTransition`, Fragment refs, `Activity` and `useEffectEvent`, and the React Compiler version (1.0 since 7 October 2025) with its ESLint rules.
2. Next.js: the current 16.x release (16.4 on 6 October 2026 made Cache Components the recommended default), Next.js 17's status, the exact caching APIs (`cacheComponents`, `"use cache"`, `cacheLife`, `cacheTag`, `updateTag`, the `revalidateTag` signature), `proxy.ts` conventions and the minimum Node.js version.
3. Security advisories: the fixed versions for CVE-2025-55182 (React2Shell) and CVE-2025-29927, any later critical React or Next.js advisories, and the patched versions pinned in the labs.
4. Node.js: 26 as Active LTS (since 28 October 2026), 24 in maintenance, 22's end of life (30 April 2027), 27 becoming Current in April 2027 under the new annual schedule; type-stripping status and flags.
5. TypeScript: the current 7.0.x patch (7.0 shipped on 8 July 2026), changed tsconfig defaults and removed options, which tools still need TypeScript 6, and whether an official browser-runnable build of TypeScript 7 exists.
6. Tailwind CSS (v4.3 at the time of writing) and its configuration syntax; Vite 8 (Rolldown by default) and Vitest 4 versions.
7. Prisma (7.x stable, 8 in release candidate at the time of writing) and Drizzle (0.45.x stable, 1.0 in release candidate) APIs and migration commands; Zod 4, TanStack Query, Zustand and React Hook Form majors.
8. Better Auth: version, plugin names (passkey, two-factor, organisation), licence and the reported Vercel acquisition (7 July 2026); Auth.js maintenance status.
9. The AI SDK: version 7.x (released December 2026), current names for streaming, chat hooks, tools, approval and structured output, and supported Node.js versions (reportedly 22 and later only).
10. Free tiers: Vercel Hobby limits and its non-commercial rule, Netlify's credit-based free plan, Cloudflare Workers and Pages, Render, Fly.io, Neon, Supabase and Sentry free plans.
11. Core Web Vitals thresholds and definitions (unchanged at the time of writing), the `web-vitals` library version and browser support for the Long Animation Frames API and `scheduler.yield()`.
12. Accessibility rules: WCAG 2.2 as the baseline, the Official Journal citation of EN 301 549 v4.1.1 (published 2 September 2026) under the European Accessibility Act, and India's current GIGW and RPwD guidance.
13. Express 5.x, Fastify 5.x and NestJS (12.x reported) majors; Playwright, MSW and Testing Library versions; npm provenance, trusted publishing and token rules.

### A13. Course-specific acceptance checks

- [ ] Every code sample type-checks with TypeScript 7 under `strict` and runs on Node.js 26 LTS against the pinned React and Next.js versions; pre-16 patterns (`middleware.ts`, `getServerSideProps`, implicit fetch caching) appear only in boxes labelled "Legacy, for existing code".
- [ ] The event-loop visualiser's expected outputs match recordings from real Chrome and Node runs for every snippet, regenerated by a script under `research/recordings/`.
- [ ] Every TypeScript puzzle's feedback comes from diagnostics produced by the real compiler at build time, and the optional live check loads only from the single allowed origin after a button press.
- [ ] Every lab's verify script passes from a clean clone on Windows 11 with WSL 2 and on macOS or Linux, using only free tools and free tiers, and `labs/DEPLOYED.md` lists a teardown for every hosted resource.
- [ ] The capstone's published numbers come from recorded runs: Lighthouse mobile scores, LCP, INP and CLS, bundle sizes, test counts and the zero-double-booking test.
- [ ] The course app meets its own advice: no layout shift on load, every widget interaction under 200 ms INP on the test laptop and a clean axe scan, as recorded in the QA report.
- [ ] The interview bank meets the A10 category counts and includes all 35 must-include questions, each with a model answer and two follow-ups, plus the 12 machine-coding builds with rubrics.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `fullstack-typescript-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `fullstack-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `fullstack-typescript-course` with no shared history (`git switch --orphan fullstack-typescript-course`), as the other guides in that repository do. Put `fullstack-typescript-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
