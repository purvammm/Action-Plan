/* Extra verified prices for the never-leave-running page (task refpages): the AWS WAF charge per protected resource
   that replaces the web ACL and rule charges from 1 February 2027, and the hourly charge of a Route 53 Resolver
   endpoint network interface. Read on 26 Dec 2026 from the AWS WAF pricing page ("Pricing from February 1, 2027": the
   same price in every Region) and the AWS Price List Bulk API offer AmazonRoute53 for ap-south-1 (published 10 Dec
   2026). Until 31 January 2027 waf.webacl.month and waf.rule.month in 02-facts.js apply. Sources in
   research/modules/refpages.md. */
COURSE.setFacts({
  prices: {
    'waf.protected.resource.hour': {
      label: 'AWS WAF protected resource (a resource associated with a web ACL), from 1 February 2027',
      usd: 0.01, unit: 'per protected resource per hour', region: 'ap-south-1', checked: '2026-12-26',
      url: 'https://aws.amazon.com/waf/pricing/', src: 'pricing-page',
      notes: 'Applies to usage from 1 February 2027, the same in every Region; from then web ACLs, rules and rule groups have no charge. Requests stay at 0.60 USD per million.'
    },
    'route53.resolver.eni.hour': {
      label: 'Route 53 Resolver endpoint, per network interface (IP address)',
      usd: 0.125, unit: 'per network interface per hour', region: 'ap-south-1', checked: '2026-12-26',
      url: 'https://aws.amazon.com/route53/pricing/', src: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRoute53/current/ap-south-1/index.json',
      notes: 'Inbound and outbound endpoints; Route 53 requires at least two IP addresses per endpoint, so one endpoint is two network interfaces.'
    }
  },
  sources: [
    { id: 'waf-pricing-2027', title: 'AWS WAF pricing (pricing through 31 January 2027 and from 1 February 2027)', url: 'https://aws.amazon.com/waf/pricing/',
      date: 'n.d.', checked: '2026-12-26', used: 'From 1 February 2027 AWS WAF bills 0.01 USD per hour for each resource associated with a web ACL instead of 5 USD a month per web ACL and 1 USD a month per rule; added waf.protected.resource.hour for the never-leave-running page.' },
    { id: 'pl-route53-aps1', title: 'AWS Price List Bulk API, AmazonRoute53 offer for ap-south-1 (published 10 Dec 2026)', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRoute53/current/ap-south-1/index.json',
      date: '2026-12-10', checked: '2026-12-26', used: 'Resolver endpoint network interface 0.125 USD per hour in ap-south-1; added route53.resolver.eni.hour.' }
  ]
});
