# Sources: 15 · Full-Stack TypeScript: React, Next.js and Node.js

Sources consulted while writing [`prompts/15-fullstack-typescript-react-nextjs.md`](../../prompts/15-fullstack-typescript-react-nextjs.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. "n.d." means the page shows no date. Secondary sources are marked; facts that rest on them are listed in A12 for checking against the primary source at build time.

## Positioning

1. Pack research notes, "Skills research: 15 high-paying tech skills" (internal). [research/skills-research.md](../skills-research.md). Dec 2026. WEF 2027 expects full-stack engineer jobs to grow 32% while web-developer jobs shrink (secondary figure), so the course is positioned as end-to-end product engineering; informed A2 and A4.

## React and Next.js

2. React, "React 19.3". https://react.dev/blog/2026/09/09/react-19-3. 9 Sep 2026. `ViewTransition` and Fragment refs are stable; Trusted Types support and other additions; informed 6.6, 14.1 and A12 item 1.
3. React, "React Versions". https://react.dev/versions. n.d. 19.3 is the latest version; informed A7.
4. Luke Oliff, "React 19.3 Is Out and React 20 Is Not" (secondary). https://dev.to/lukeocodes/react-193-is-out-and-react-20-is-not-2gad. Sep 2026. No React 20 announced; informed A12 item 1.
5. React, "React Compiler v1.0". https://react.dev/blog/2025/10/07/react-compiler-1. 7 Oct 2025. The compiler is stable and production-ready; informed 6.5 and widget 4.
6. Issoh, "What is React Compiler?" (secondary, Japanese). https://www.issoh.co.jp/tech/details/9415/. Dec 2026. `babel-plugin-react-compiler` was still at 1.0.0 on 17 December 2026; informed A12 item 1.
7. React blog security post on the React Server Components RCE (Ukrainian mirror of react.dev). https://uk.react.dev/blog. Dec 2025. Fixes in 19.0.1, 19.1.2 and 19.2.1; informed 8.3 and A12 item 3.
8. Microsoft Security, "Defending against the CVE-2025-55182 (React2Shell) vulnerability in React Server Components". https://www.microsoft.com/en-us/security/blog/2025/12/15/defending-against-the-cve-2025-55182-react2shell-vulnerability-in-react-server-components/. 15 Dec 2025. Pre-authentication RCE in RSC; CVE-2025-66478 merged into it; informed 8.3 and 14.4.
9. Next.js, "Next.js 16". https://nextjs.org/blog/next-16. Oct 2025. Cache Components with `use cache`, Turbopack as default; informed 8.1 and 8.4.
10. InfoQ, "Next.js 16.4 Makes Cache Components the Recommended Default, with ensureStatic and Navigation APIs". https://www.infoq.com/news/2026/11/nextjs-16-4-cache-components/. Nov 2026. 16.4 shipped on 6 October 2026; Cache Components become the framework default in Next.js 17; informed 8.4 and A12 item 2.
11. Next.js docs, "Caching". https://nextjs.org/docs/app/getting-started/caching. 2026. New App Router apps from `create-next-app` have Cache Components and Partial Prefetching enabled; informed 8.4.
12. Next.js docs, "Renaming Middleware to Proxy". https://nextjs.org/docs/messages/middleware-to-proxy. n.d. Why `middleware` became `proxy` and why it is a last resort; informed 8.5.
13. Next.js docs, "File-system conventions: proxy.js". https://nextjs.org/docs/app/api-reference/file-conventions/proxy. 2026. The `proxy.ts` convention; informed 8.5.
14. Next.js docs, "reactCompiler". https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler. 2026. The opt-in compiler flag; informed 6.5.

## Runtimes, language and tooling

15. Node.js, "Node.js Releases". https://nodejs.org/en/about/previous-releases. 2026. From Node.js 27 the cycle is annual and every major becomes LTS; informed 9.1 and A12 item 4.
16. Node.js, "Evolving the Node.js Release Schedule". https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule. n.d. One major per year in April, LTS in October; informed A12 item 4.
17. HeroDevs, "Node.js End-of-Life Dates" (secondary). https://www.herodevs.com/blog-posts/node-js-end-of-life-dates-you-should-be-aware-of. Nov 2026. Node.js 26 Active LTS, 24 in maintenance, the November 2026 security release; informed A7.
18. TechEarl, "Node 26 (LTS vs Current)" (secondary). https://techearl.com/nodejs-lts-vs-current. 24 Nov 2026. Node.js 27 is in Alpha until it becomes Current on 22 April 2027; informed A12 item 4.
19. Microsoft, "Announcing TypeScript 7.0". https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/. Jul 2026. The native port of the compiler and language service to Go; informed 5.5 and A7.
20. ts-jest docs, "TypeScript 7". https://github.com/kulshekhar/ts-jest/blob/main/website%2Fdocs%2Fguides%2Ftypescript-7.md. n.d. TypeScript 7.0 has no compatible JavaScript API; informed 5.5, A7 and widget 6.
21. JavaScript Hacker, "TypeScript 7 migration guide" (secondary). https://www.javascripthacker.com/blog/typescript-7-native-compiler-migration. Dec 2026. Keep TypeScript 6 installed for tools that need its API; informed A7 and A12 item 5.
22. Tailwind Labs, "Tailwind CSS v4.3". https://tailwindcss.com/blog/tailwindcss-v4-3. May 2026. Current minor and the v4.2 additions; informed 3.4 and A12 item 6.
23. endoflife.date, "Tailwind CSS". https://endoflife.date/tailwind-css. Nov 2026. Release dates of the v4 minors; informed A12 item 6.
24. Vite, "Vite 8.0 is out!" and "Vite 8.1 is out!". https://vite.dev/blog/announcing-vite8 and https://vite.dev/blog/announcing-vite8-1. 12 Mar 2026 and Jun 2026. Rolldown as the single default bundler; informed A7.
25. Vitest, "Vitest 4.0 is out!" and "Vitest 4.1 is out!". https://v4.vitest.dev/blog/vitest-4 and https://vitest.dev/blog/vitest-4-1. 2025 and 2026. Browser Mode stable; Vite 8 support; informed 12.2.
26. Fabwaseem, "NestJS vs Hono vs Fastify (2026): Benchmarked on Node.js 26" (secondary). https://dev.to/fabwaseem/nestjs-vs-hono-vs-fastify-2026-benchmarked-on-nodejs-26-41dp. Nov 2026. Versions in use (Express 5.3, Fastify 5.12, Hono 4.13, NestJS 12.3); informed A7 and A12 item 13.

## Data, auth and AI

27. Prisma, "Prisma ORM v7.0.0: Rust-free Prisma Client becomes the default". https://www.prisma.io/changelog/2025-11-19. 19 Nov 2025. The `prisma-client` generator and the TypeScript query engine; informed 10.2.
28. MakerKit, "Drizzle vs Prisma" (secondary). https://makerkit.dev/blog/tutorials/drizzle-vs-prisma. Nov 2026. Prisma 7.10.1 stable with Prisma 8 in RC; Drizzle 0.45.4 stable with 1.0 in RC; informed A12 item 7.
29. Drizzle, "Latest releases". https://orm.drizzle.team/docs/latest-releases. Oct 2026. Drizzle ORM and Kit v1.0.0-rc.5; informed 10.3.
30. Auth.js, "Migrating from Auth.js to Better Auth". https://authjs.dev/getting-started/migrate-to-better-auth. 2026. The Better Auth team maintains Auth.js and recommends Better Auth for new projects; informed 11.3.
31. DevStacked, "Auth.js vs Better Auth in 2026" (secondary). https://devstacked.hashnode.dev/auth-js-vs-better-auth-in-2026-which-should-you-use. 2026. Vercel's acquisition of Better Auth on 7 July 2026, still MIT-licensed; informed A12 item 8.
32. Noorix, "Self-hosted NodeJS Authentication in 2026" (secondary). https://dev.to/noorix1/self-hosted-nodejs-authentication-in-2026-9ao. Apr 2026. Lucia is deprecated; informed 11.3.
33. Vercel, "AI SDK 7 is now available" and "AI SDK 7.1 is now available". https://vercel.com/blog/ai-sdk-7 and https://vercel.com/blog/ai-sdk-7-1. Dec 2026. The current major and its agent, tool-approval and streaming features; informed 16.2, 16.3 and A12 item 9.
34. DSSpec, "AI SDK 7 Migration for Chat Apps" (secondary). https://dev.to/dsspec/ai-sdk-7-migration-for-chat-apps-upgrade-from-ai-sdk-6-or-5-47j2. Dec 2026. AI SDK 7 drops Node.js 18 and 20; informed A12 item 9.

## Performance, accessibility and hosting

35. CoreWebVitals.io, "What Are the Core Web Vitals?" (secondary). https://www.corewebvitals.io/core-web-vitals. Nov 2026. Thresholds for LCP, INP and CLS; informed 13.1.
36. Goran Stimac, "Core Web Vitals after INP" (secondary). https://goranstimac.com/blog/core-web-vitals-after-inp-2026/. Sep 2026. Thresholds unchanged in 2026 at the 75th percentile; informed A12 item 11.
37. Level Access, "European Accessibility Act". https://www.levelaccess.com/compliance-overview/european-accessibility-act-eaa/. Dec 2026. Enforcement began on 28 June 2025 and applies to businesses serving EU consumers; informed 2.4 and A4.
38. Level Access, "EN 301 549 compliance". https://www.levelaccess.com/compliance-overview/en-301-549-compliance/. 2026. v4.1.1, published 2 September 2026, aligns with WCAG 2.2 AA; informed 2.4 and A12 item 12.
39. Accessibility.build, "European Accessibility Act" (secondary). https://accessibility.build/compliance/eaa. Dec 2026. Citation of the new EN 301 549 in the Official Journal was still pending on 11 December 2026; informed A12 item 12.
40. Vercel, "Hobby Plan". https://vercel.com/docs/plans/hobby. 2026. Free-tier limits and behaviour on exceeding them; informed 15.1 and A7.
41. Flavio Copes, "Every hosting provider's free tier, side by side" (secondary). https://flaviocopes.com/hosting-free-tiers/. Dec 2026. Netlify's credit billing and Fly.io's returned free plan; informed 15.1 and A12 item 10.
42. Render, "Best Netlify Alternatives in 2026". https://render.com/articles/best-netlify-alternatives-in-2026. 2026. Netlify's credit-based free plan with 300 credits a month; informed 15.1.

## Jobs and interviews

43. Indeed India, "Full Stack Developer". https://in.indeed.com/viewjob?jk=f3dcd21a00e1f4f2. Dec 2026. TypeScript, React, Next.js, Node.js and NestJS; informed A4.
44. Jobaaj, "Sprinto: Full Stack Engineer (Bengaluru, remote)". https://www.jobaaj.com/job/sprinto-full-stack-engineer-remote-bengaluru-india-2-to-5-years-2367630. Dec 2026. React, Next.js and Node.js with GraphQL over MongoDB and PostgreSQL; informed A4.
45. Indeed India, "Full Stack Developer jobs in Bengaluru". https://in.indeed.com/q-full-stack-developer-immediate-joining-l-bengaluru,-karnataka-jobs.html. 13 Dec 2026. Next.js, React, TypeScript and PostgreSQL in current listings; informed A4.
46. TechScreen, "Frontend Engineer Interview Guide 2026". https://techscreen.app/articles/frontend-engineer-interview-guide-2026. 2026. The four parts of a frontend loop; informed A4 and A10.
47. GreatFrontEnd, "Machine Coding Round: The Complete Frontend Guide (2026)". https://greatfrontend.com/blog/machine-coding-round. 2026. 60 to 90 minute live builds; informed 17.4 and A10.
48. DesignGurus, "Frontend System Design Interview". https://www.designgurus.io/blog/frontend-system-design-interview. 2026. 45 to 60 minute rounds on components such as autocomplete or products such as a feed or chat; informed 17.1 to 17.3 and A10.
