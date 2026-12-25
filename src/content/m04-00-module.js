/* Module 4 registration. Lessons in m04-l1.js … m04-l5.js (4.4 and 4.5 are 30-minute lessons that share one
   session); lab in m04-y-lab.js; quiz, summary, inline cheat sheet and references in m04-z-wrap.js. */
COURSE.addModule({
  id: 'm04',
  num: 4,
  phase: 2,
  title: 'Edge, DNS, load balancing and protection',
  sessions: 5,
  intro: `A store owner in Pune taps "Order" on a phone. Before KiranaLoop's Java code runs, a chain of systems has already decided where that request goes: DNS turns a name into an address, a CDN edge location answers what it can from cache, TLS proves the server is really KiranaLoop and encrypts the traffic, a load balancer picks a healthy instance, and a web application firewall drops abusive traffic. When any link is misconfigured, users see errors, slow pages or someone else's certificate, and the application logs show nothing at all.

This module builds that front door from first principles: how a DNS lookup really works and what TTLs do during a migration, how ALB listeners, rules and target groups route requests and how health checks decide who gets traffic, how CloudFront caches and protects a private S3 bucket with origin access control, when Global Accelerator is the better entry point, and how AWS WAF rate-based rules and managed rule groups stop common attacks. The lab puts the KiranaLoop storefront behind CloudFront and WAF and proves each layer with \`curl\`.`,
  objectives: [
    'Explain a DNS lookup end to end and choose Route 53 record types, alias records, TTLs and routing policies (including failover with health checks) for a given requirement.',
    'Design ALB and NLB front ends: listeners, rules, target groups, health checks and stickiness, and say when each load balancer type is the right choice.',
    'Terminate TLS with ACM certificates using DNS validation, choose a TLS security policy and redirect HTTP to HTTPS.',
    'Serve a private S3 bucket and an API through CloudFront with origin access control, cache behaviours, cache policies and invalidations, and choose between CloudFront Functions and Lambda@Edge.',
    'Choose between CloudFront, Global Accelerator and Route 53 latency or failover routing for multi-Region entry points.',
    'Protect the front door with AWS WAF managed rule groups and rate-based rules, and explain what Shield Standard and Shield Advanced add.'
  ],
  lessons: []
});
