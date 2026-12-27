/* Lesson 4.5 (30 minutes): AWS WAF (web ACLs, called protection packs in the new console; managed rule
   groups; rate-based rules; where WAF attaches) and AWS Shield Standard versus Shield Advanced. */
COURSE.addLessons('m04', [{
  id: 'm04-l5',
  num: '4.5',
  title: 'AWS WAF and Shield',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m04-l3'],
  exam: ['1.2', '2.2'],
  simple: `AWS WAF is a web application firewall: it checks each HTTP request that reaches CloudFront, an ALB, an API Gateway REST API or another supported resource, and allows, blocks, counts or challenges it according to rules. The rules live in a web ACL, which the new WAF console calls a protection pack. AWS managed rule groups block common attacks such as SQL injection, and rate-based rules block a client that sends too many requests. AWS Shield Standard protects every AWS customer from common network-level DDoS attacks at no cost; Shield Advanced is a paid subscription that adds detection, expert help and cost protection.`,
  analogy: {
    text: `WAF is the guard at the housing society's gate with a rule book. Every visitor is checked against the rules in order: names on the banned list are turned away, anyone carrying something suspicious is stopped, and a visitor who has rung the bell more than ten times in a minute is sent away for a while. Shield is the city traffic police, who stop a crowd from blocking the road long before it reaches the gate.`,
    limit: `A guard counts bell-rings exactly; WAF estimates request rates and starts blocking within seconds to tens of seconds, and it only sees requests that pass through the resource it is attached to.`
  },
  how: [
    `### Where WAF can attach
{{term:AWS WAF}} inspects HTTP and HTTPS requests at the resource it protects, after TLS has been decrypted there. A {{term:web ACL}} has a scope. A **CloudFront** web ACL is created in us-east-1 (some tools call it "Global (CloudFront)"), whatever Region the origin is in. A **Regional** web ACL is created in the same Region as the resource it protects. The new WAF console calls web ACLs **protection packs**; the API, the CLI (\`aws wafv2 create-web-acl\`) and CloudFormation still say web ACL.`,
    { type: 'table', caption: 'Where a web ACL can be associated (AWS WAF Developer Guide, December 2026)', head: ['Can attach directly', 'Cannot attach directly'], rows: [
      ['CloudFront distributions (web ACL in us-east-1)', 'API Gateway **HTTP APIs**'],
      ['Application Load Balancers', 'Network Load Balancers and Gateway Load Balancers'],
      ['API Gateway **REST APIs** (a stage)', 'EC2 instances and Elastic IP addresses'],
      ['AppSync GraphQL APIs, Cognito user pools, App Runner services, Verified Access instances, Amplify apps, and a few newer resource types', 'Global Accelerator accelerators']
    ] },
    `Each resource can have one web ACL, and one web ACL can protect many resources of its scope; a web ACL associated with a CloudFront distribution cannot be associated with other resource types. For an HTTP API, KiranaLoop has two options: put CloudFront with a web ACL in front and have CloudFront add a secret header that the API checks (in a {{term:Lambda authorizer}}, for example) so that callers cannot go around it, or use a REST API, which supports WAF directly.

### Inside a web ACL
A web ACL has a **default action** (Allow, for a public site) and **rules** evaluated in priority order, lowest number first. Each rule has a statement and an action: Allow, Block, Count, CAPTCHA or Challenge. Allow and Block end the evaluation; Count records a match and carries on, which is how you test a rule on real traffic. Rules come from three places:
- **AWS managed rule groups**, maintained by AWS: the core rule set (common web exploits such as cross-site scripting and path traversal), known bad inputs (for example Log4j-style payloads), SQL database, the Amazon IP reputation list, the anonymous IP list and more. Bot Control and the account takeover and account creation fraud groups cost extra.
- **AWS Marketplace rule groups** from security vendors, with their own subscription fees.
- **Your own rules**: IP sets, country matches, string or regex matches, size limits and rate-based rules.

Capacity is measured in **web ACL capacity units (WCUs)**: the core rule set uses 700, known bad inputs 200, the IP reputation list 25 and a simple rate-based rule 2. A web ACL of up to 1,500 WCUs is covered by the base price; larger ones cost extra per request (from 1 February 2027 the base price covers 2,500).

Managed rules can block legitimate traffic. The core rule set's \`SizeRestrictions_BODY\` rule, for example, blocks request bodies over 8 KB, which would stop a distributor's bulk order upload. Add each new group with its rules overridden to Count, read the sampled requests and logs for a few days, then enforce, keeping Count only for the rules that misfire.

### Rate-based rules
A {{term:rate-based rule}} counts requests per **aggregation key** and applies its action (Block, Count, CAPTCHA or Challenge, never Allow) to any key whose count passes the limit:
- **Evaluation window**: 60, 120, 300 or 600 seconds (300 by default), meaning how far back WAF looks each time it checks.
- **Limit**: at least 10 requests per window.
- **Aggregation**: the source IP, an IP taken from a header such as X-Forwarded-For, custom keys (a header, cookie, query argument, label, HTTP method or path, alone or combined), or all requests together, which needs a scope-down statement.
- **Scope-down statement**: count only matching requests, for example \`POST /api/orders\`.

WAF *estimates* the rate, giving more weight to recent requests, so blocking starts near the limit rather than exactly at it, usually within 30 seconds; changing a rule's settings resets its counts. Treat it as a flood brake, not a precise quota. Per-customer quotas belong in API Gateway usage plans or in the application.

Two gotchas for KiranaLoop. Mobile networks often put many phones behind one public IPv4 address (carrier-grade NAT), so a per-IP limit must allow for dozens of store apps sharing an address, or aggregate on the store's API key header together with the IP. And a rate rule on an ALB behind CloudFront sees CloudFront's addresses, not the stores': put the rate rule in the CloudFront web ACL, or aggregate on the forwarded IP.`,
    { type: 'diagram', id: 'm04-l5-d1', title: 'Where WAF and Shield sit in front of KiranaLoop', desc: 'Store apps, a scraper bot sending hundreds of requests a minute from one IP address, and network-level floods all arrive at the CloudFront edge. Shield Standard absorbs SYN and UDP floods at the edge for every customer. The web ACL kl-edge-acl, created in us-east-1 with CloudFront scope, checks each HTTP request: the bot is blocked by the rate-based rule with HTTP 403, and allowed requests continue through CloudFront to the ALB kl-alb in ap-south-1, which could also have its own Regional web ACL, and on to the catalogue service. An API Gateway HTTP API cannot have a web ACL attached directly, so it sits behind CloudFront, which adds a secret header that the API checks.', w: 6, h: 3,
      groups: [
        { label: 'Edge (global)', from: [1, 0], to: [2, 2], kind: 'boundary' },
        { label: 'ap-south-1 (Mumbai)', from: [3, 0], to: [5, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'users', label: 'Store apps', icon: 'phone', at: [0, 0] },
        { id: 'bot', label: 'Scraper bot', sub: 'one IP, hundreds of requests', icon: 'laptop', at: [0, 1], tone: 'bad' },
        { id: 'flood', label: 'SYN and UDP floods', icon: 'internet', at: [0, 2], tone: 'bad' },
        { id: 'waf', label: 'kl-edge-acl', sub: 'CloudFront scope, us-east-1', icon: 'firewall', at: [1, 1], tone: 'accent' },
        { id: 'shield', label: 'Shield Standard', sub: 'layers 3 and 4, always on', icon: 'shield', at: [1, 2] },
        { id: 'cf', label: 'CloudFront', icon: 'cdn', at: [2, 1] },
        { id: 'alb', label: 'kl-alb', sub: 'Regional web ACL possible', icon: 'lb', at: [4, 1] },
        { id: 'app', label: 'Catalogue service', icon: 'container', at: [5, 1] },
        { id: 'http', label: 'Orders HTTP API', sub: 'no direct WAF', icon: 'api', at: [4, 2], tone: 'bad' },
        { id: 'fn', label: 'Orders function', icon: 'function', at: [5, 2] }
      ],
      edges: [
        { from: 'users', to: 'waf', label: 'HTTPS' },
        { from: 'bot', to: 'waf', label: 'rate rule: 403', style: 'dashed' },
        { from: 'flood', to: 'shield', label: 'absorbed at the edge', style: 'dashed' },
        { from: 'waf', to: 'cf', label: 'allowed' },
        { from: 'cf', to: 'alb', label: '/api/*' },
        { from: 'alb', to: 'app' },
        { from: 'cf', to: 'http', label: 'secret header', style: 'dotted' },
        { from: 'http', to: 'fn' }
      ] },
    `### Shield Standard and Shield Advanced
{{term:AWS Shield}} defends against distributed denial of service (DDoS) attacks.`,
    { type: 'table', caption: 'Shield Standard and Shield Advanced', head: ['', 'Shield Standard', 'Shield Advanced'], rows: [
      ['Price', 'Included for every AWS customer, nothing to enable', '{{price:shield.advanced.month}} per month for the whole organisation (billed to the payer account), with a 1-year commitment, plus data transfer out fees for protected resources; AWS lists it for customers on Business or Enterprise Support'],
      ['What it protects', 'Common network and transport layer attacks (layers 3 and 4, such as SYN floods and UDP reflection), strongest at CloudFront, Route 53 and Global Accelerator', 'Resources you name: CloudFront distributions, Route 53 hosted zones, Global Accelerator accelerators, load balancers and Elastic IP addresses'],
      ['Application layer (layer 7)', 'Not included: use WAF', 'Automatic application-layer DDoS mitigation, which adds a 150-WCU rule group to your web ACL, and the anti-DDoS managed rule group'],
      ['People', 'None', '24/7 access to the Shield Response Team, and proactive engagement when health checks show an attack hurting you'],
      ['Money', 'None', 'DDoS cost protection (credits for scaling charges caused by an attack); standard WAF fees for protected resources included, up to 1,500 WCUs and 50 billion requests a month'],
      ['Visibility', 'Basic', 'Attack diagnostics, metrics and reports']
    ] },
    `For KiranaLoop today, CloudFront in front of everything (which brings Shield Standard's edge protection), WAF managed rule groups and rate-based rules are the right size. Shield Advanced pays off when an hour of downtime, or an attack-driven scaling bill, would cost more than the subscription. A distribution with Shield Advanced cannot use a CloudFront flat-rate plan.`
  ],
  examples: [
    {
      title: 'Build kl-edge-acl, attach it to CloudFront and trip the rate-based rule',
      intro: `A hidden setup step created the storefront distribution from lesson 4.3 (private bucket, origin access control, bucket policy), an API Gateway REST API and an HTTP API. The rules file uses the minimum limit, 10 requests per 60 seconds, so that a short burst from one address is enough to trip it; a production limit would be far higher. AWS Emulator enforces the rate-based rule on its CloudFront data plane. Predict what the burst prints before you look.`,
      tabs: [
        { label: 'kl-edge-acl-rules.json', lang: 'json', file: 'kl-edge-acl-rules.json', code: `[
  { "Name": "aws-ip-reputation", "Priority": 0,
    "Statement": { "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesAmazonIpReputationList" } },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-ip-reputation" } },
  { "Name": "kl-rate-per-ip", "Priority": 1,
    "Statement": { "RateBasedStatement": { "Limit": 10, "EvaluationWindowSec": 60, "AggregateKeyType": "IP" } },
    "Action": { "Block": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "kl-rate-per-ip" } },
  { "Name": "aws-common", "Priority": 2,
    "Statement": { "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesCommonRuleSet",
      "RuleActionOverrides": [ { "Name": "SizeRestrictions_BODY", "ActionToUse": { "Count": {} } } ] } },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-common" } }
]` },
        { label: 'AWS CLI', lang: 'bash', code: `export CURL_CA_BUNDLE=$AWS_CA_BUNDLE   # AWS Emulator only: trust its local certificate authority

# CloudFront scope: the web ACL and its rules live in us-east-1, whatever Region the origin is in
aws wafv2 describe-managed-rule-group --scope CLOUDFRONT --region us-east-1 --vendor-name AWS --name AWSManagedRulesCommonRuleSet --query '{WCUs:Capacity,Rules:length(Rules)}' --output text
aws wafv2 check-capacity --scope CLOUDFRONT --region us-east-1 --rules file://kl-edge-acl-rules.json
ACL_ARN=$(aws wafv2 create-web-acl --name kl-edge-acl --scope CLOUDFRONT --region us-east-1 --default-action Allow={} --rules file://kl-edge-acl-rules.json --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=kl-edge-acl --query Summary.ARN --output text)

# For CloudFront, the web ACL is part of the distribution's configuration (WebACLId)
DIST_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Comment=='KiranaLoop storefront'].Id" --output text)
aws cloudfront get-distribution-config --id $DIST_ID > current.json
jq --arg acl "$ACL_ARN" '.DistributionConfig | .WebACLId = $acl' current.json > updated.json
aws cloudfront update-distribution --id $DIST_ID --if-match $(jq -r .ETag current.json) --distribution-config file://updated.json --query 'Distribution.Status' --output text
aws cloudfront wait distribution-deployed --id $DIST_ID

# A burst from one address, as fast as curl can send it
DOMAIN=$(aws cloudfront get-distribution --id $DIST_ID --query Distribution.DomainName --output text)
for i in $(seq 1 40); do curl -s -o /dev/null -w '%{http_code} ' https://$DOMAIN/index.html; done; echo
# Then one request every 2 seconds: when does the block start?
for t in $(seq 2 2 20); do sleep 2; printf '%ss=%s  ' $t $(curl -s -o /dev/null -w '%{http_code}' https://$DOMAIN/index.html); done; echo
ACL_ID=$(aws wafv2 list-web-acls --scope CLOUDFRONT --region us-east-1 --query "WebACLs[?Name=='kl-edge-acl'].Id" --output text)
aws wafv2 get-rate-based-statement-managed-keys --scope CLOUDFRONT --region us-east-1 --web-acl-name kl-edge-acl --web-acl-id $ACL_ID --rule-name kl-rate-per-ip --query ManagedKeysIPV4.Addresses --output text

# Regional web ACLs protect ALBs and REST APIs in their own Region; HTTP APIs are not supported
API_ACL=$(aws wafv2 create-web-acl --name kl-api-acl --scope REGIONAL --default-action Allow={} --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=kl-api-acl --query Summary.ARN --output text)
REST_ID=$(aws apigateway get-rest-apis --query "items[?name=='kl-orders-rest'].id" --output text)
aws wafv2 associate-web-acl --web-acl-arn $API_ACL --resource-arn arn:aws:apigateway:ap-south-1::/restapis/$REST_ID/stages/prod && echo "REST API stage prod: protected by kl-api-acl"
HTTP_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='kl-orders-http'].ApiId" --output text)
aws wafv2 associate-web-acl --web-acl-arn $API_ACL --resource-arn arn:aws:apigateway:ap-south-1::/apis/$HTTP_ID/stages/prod || echo "HTTP API: WAF cannot attach here; put CloudFront and its web ACL in front"`, run: { id: 'm04-l5-waf', env: 'emulator', transcript: true, setup: String.raw`B=kl-storefront-a1b2c3
aws s3api create-bucket --bucket $B --create-bucket-configuration LocationConstraint=ap-south-1 > /dev/null
printf '<h1>KiranaLoop storefront</h1>' > index.html
aws s3api put-object --bucket $B --key index.html --body index.html --content-type text/html --cache-control max-age=300 > /dev/null
OAC=$(aws cloudfront create-origin-access-control --origin-access-control-config Name=kl-storefront-oac,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3 --query OriginAccessControl.Id --output text)
printf '{"CallerReference":"kl-storefront","Comment":"KiranaLoop storefront","Enabled":true,"DefaultRootObject":"index.html","Origins":{"Quantity":1,"Items":[{"Id":"s3-storefront","DomainName":"%s.s3.ap-south-1.amazonaws.com","OriginAccessControlId":"%s","S3OriginConfig":{"OriginAccessIdentity":""}}]},"DefaultCacheBehavior":{"TargetOriginId":"s3-storefront","ViewerProtocolPolicy":"redirect-to-https","CachePolicyId":"658327ea-f89d-4fab-a63d-7e88639e58f6"}}' $B $OAC > setup-dist.json
D=$(aws cloudfront create-distribution --distribution-config file://setup-dist.json --query Distribution.Id --output text)
ARN=$(aws cloudfront get-distribution --id $D --query Distribution.ARN --output text)
printf '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"cloudfront.amazonaws.com"},"Action":"s3:GetObject","Resource":"arn:aws:s3:::%s/*","Condition":{"StringEquals":{"AWS:SourceArn":"%s"}}}]}' $B $ARN > setup-policy.json
aws s3api put-bucket-policy --bucket $B --policy file://setup-policy.json
aws cloudfront wait distribution-deployed --id $D
R=$(aws apigateway create-rest-api --name kl-orders-rest --query id --output text)
ROOT=$(aws apigateway get-resources --rest-api-id $R --query 'items[0].id' --output text)
printf '{"restApiId":"%s","resourceId":"%s","httpMethod":"GET","authorizationType":"NONE"}' $R $ROOT > setup-method.json
aws apigateway put-method --cli-input-json file://setup-method.json > /dev/null
aws apigateway put-integration --rest-api-id $R --resource-id $ROOT --http-method GET --type MOCK --request-templates '{"application/json":"{\"statusCode\":200}"}' > /dev/null
aws apigateway create-deployment --rest-api-id $R --stage-name prod > /dev/null
H=$(aws apigatewayv2 create-api --name kl-orders-http --protocol-type HTTP --query ApiId --output text)
aws apigatewayv2 create-stage --api-id $H --stage-name prod > /dev/null` } }
      ],
      after: `What to notice:
- **Capacity.** The core rule set alone is 700 WCUs; with the IP reputation list (25) and the rate-based rule (2) the whole web ACL needs 727, comfortably inside the 1,500 WCUs of the base price.
- **Attaching to CloudFront** is a distribution update (\`WebACLId\`), not \`associate-web-acl\`, and it needs the current ETag. In CloudFormation, too, the association lives in the distribution's configuration.
- **The burst.** All 40 requests were served (200), four times the limit, because WAF had not yet noticed. The requests sent every two seconds afterwards turned to 403 once WAF's periodic estimate caught up, and stayed blocked. That is the detection delay the documentation describes: in AWS it is usually under 30 seconds, so a 300-request burst in the lab shows many 200s before the 403s, never exactly 10 successes. The managed-keys call lists the address that is currently rate limited; it is released once its rate falls below the limit.
- **Where WAF attaches.** The REST API stage accepted the Regional web ACL. The HTTP API stage's ARN was rejected with \`WAFInvalidParameterException\`, because WAF does not support HTTP APIs: front them with CloudFront and its web ACL.

To watch a rule in AWS, open the protection pack in the WAF console, or query the CloudWatch metrics \`BlockedRequests\` and \`AllowedRequests\` in the \`AWS/WAFV2\` namespace (dimensions WebACL and Rule); for CloudFront web ACLs the metrics are in us-east-1.`
    }
  ],
  tryIt: [
    { type: 'mcq', prompt: 'KiranaLoop\'s new orders API is an API Gateway HTTP API. The security review requires AWS WAF managed rules in front of it. What do you do?', options: [
      { text: 'Associate a Regional web ACL with the HTTP API stage', correct: false, why: 'WAF does not support HTTP APIs; the association is rejected.' },
      { text: 'Put CloudFront with a web ACL in front, and have the API reject requests that lack CloudFront\'s secret header', correct: true, why: 'WAF then inspects every request at the edge, and the secret header stops callers from going around CloudFront to the execute-api endpoint.' },
      { text: 'Subscribe to Shield Advanced, which includes WAF for every API', correct: false, why: 'Shield Advanced covers WAF fees for protected resources, but it cannot attach WAF to a resource type that WAF does not support.' },
      { text: 'Put a Network Load Balancer in front and attach the web ACL to it', correct: false, why: 'WAF cannot attach to an NLB, which works at layer 4 and never sees HTTP requests.' }
    ] },
    { type: 'predict', prompt: `A rate-based rule (limit 500 per 300 seconds, aggregated on the source IP) is in a Regional web ACL on kl-alb. kl-alb is reachable only through CloudFront. On a busy morning, what happens?`, options: [
      { text: 'Each store app is limited to 500 requests per five minutes, as intended', correct: false, why: 'The ALB sees CloudFront\'s addresses as the source, not the stores\' addresses.' },
      { text: 'Many legitimate stores are blocked together, because the rule counts requests per CloudFront edge address', correct: true, why: 'Hundreds of stores share a few CloudFront addresses, so their combined traffic passes the limit. Put the rule in the CloudFront web ACL, or aggregate on the forwarded IP header.' },
      { text: 'Nothing is ever blocked, because WAF cannot run on an ALB behind CloudFront', correct: false, why: 'WAF works on the ALB, but for this rule it sees the wrong source addresses.' },
      { text: 'WAF blocks every request after the first 500 of the day', correct: false, why: 'The evaluation window looks back only 300 seconds, and the limit applies per aggregation key.' }
    ] }
  ],
  mistakes: [
    { mistake: 'Creating the web ACL for a CloudFront distribution in ap-south-1, then not finding it when editing the distribution.', fix: 'CloudFront web ACLs must be created with CloudFront scope in us-east-1. Regional web ACLs for the ALB stay in ap-south-1.' },
    { mistake: 'Switching on managed rule groups in Block mode on launch day, and blocking distributors\' large order uploads and some store apps.', fix: 'Start each new group with rule action overrides set to Count, review sampled requests and logs, then enforce; keep Count overrides only for rules that misfire.' },
    { mistake: 'Treating a rate-based rule as an exact per-customer quota ("each store gets exactly 100 requests a minute").', fix: 'WAF rate limiting is approximate and reacts within seconds. Use API Gateway usage plans or application logic for exact quotas, and WAF as a flood brake.' },
    { mistake: 'Protecting CloudFront with WAF while the ALB or API still accepts requests from anywhere.', fix: 'Close the back door: a VPC origin or the origin-facing prefix list plus a secret header for the ALB, and a header check for an HTTP API.' },
    { mistake: 'Buying Shield Advanced for a small application because "DDoS sounds serious".', fix: 'Shield Standard is automatic and free, and CloudFront plus WAF rate rules handle most attacks at KiranaLoop\'s size. Shield Advanced is a 1-year commitment at {{price:shield.advanced.month}} a month; buy it when downtime or attack-driven scaling costs more than that.' }
  ],
  production: `**Cost.** WAF charges {{price:waf.webacl.month}} per web ACL per month, {{price:waf.rule.month}} per rule or rule group per month (both prorated by the hour) and {{price:waf.requests.million}} per million requests inspected. KiranaLoop's kl-edge-acl with four rules (IP reputation, rate limit, core rule set, known bad inputs) and 30 million requests a month costs about {{cost:waf.webacl.month + waf.rule.month * 4 + waf.requests.million * 30}}. Bot Control, fraud control, CAPTCHA, larger body inspection and web ACLs above 1,500 WCUs add charges, as do logs. These prices apply until 31 January 2027. From 1 February 2027 [AWS WAF pricing](https://aws.amazon.com/waf/pricing/) bills {{price:waf.protected.resource.hour}} (a protected resource is anything associated with a web ACL, such as a distribution or an ALB) instead of the web ACL, rule, capacity, body inspection and CAPTCHA charges, so kl-edge-acl on one distribution would cost about {{cost:waf.protected.resource.hour * 730 + waf.requests.million * 30}} a month; premium rule groups such as targeted Bot Control still cost extra. A CloudFront flat-rate plan includes a web ACL, which can be cheaper for spiky traffic.

**Security.** Keep the web ACL in infrastructure as code with the distribution. Log to CloudWatch Logs, S3 or Data Firehose, with filters to keep only blocked and counted requests, and redact the Authorization header and cookies from the logs. Alarm on sudden rises in \`BlockedRequests\`, which mean either an attack or a rule that started blocking customers. Review managed rule group versions: AWS updates them, and you can pin a static version and move to a newer one after testing it in a staging web ACL.

**Operations.** Write the rate limit from measurements, not guesses: take the busiest store's normal request rate, multiply by the number of apps that can share one carrier-grade NAT address, and add headroom. Use CAPTCHA or Challenge instead of Block for browser traffic that might be human. Across many accounts, AWS Firewall Manager can apply the same web ACL everywhere.`,
  deeper: `### What happens when WAF itself has a problem
If WAF hits an internal error and cannot decide in time, CloudFront typically allows the request (fails open), while Regional resources such as an ALB typically deny it (fail closed). That is one more reason to protect the edge and keep the origin closed: an attacker gains nothing by aiming at a short WAF hiccup if the origin accepts only CloudFront.

### Labels, CAPTCHA and Challenge
Rules can add **labels** to a request instead of, or as well as, taking an action, and later rules can match those labels. A common pattern is to let the managed groups label suspicious requests, then decide in one rule of your own, for example Block a request labelled by the anonymous IP list only when it targets \`/api/orders\`. **CAPTCHA** shows a puzzle; **Challenge** runs a silent browser check. Both issue a token that exempts the client for an immunity time, so real users are not asked again on every request. Neither works for a mobile app's API calls unless the app integrates the WAF SDK, so use them for browser paths.

### Rate rules with custom keys
Aggregating on several keys (for example the store's API key header *and* the IP address) counts each combination separately. That limits one store hammering the API from many addresses, and avoids punishing a whole mobile network for one noisy client. Each key adds WCUs, and a request that lacks one of the keys is not counted by that rule at all, so pair it with a rule for requests without the header.`,
  interview: {
    answer: `I'd put CloudFront in front of everything, which gives Shield Standard's network-layer DDoS protection at the edge, and attach a CloudFront-scoped web ACL in us-east-1. It would start with AWS managed rule groups, the IP reputation list, the core rule set and known bad inputs, first in Count mode to tune false positives, then Block. I'd add a rate-based rule per client IP with a scope-down on the API paths, set from measured traffic and allowing for carrier-grade NAT, and remember it's approximate. I'd make sure the ALB and any HTTP API accept traffic only via CloudFront, since WAF can't attach to HTTP APIs directly. Shield Advanced I'd consider only when downtime costs justify it.`,
    followups: [
      { q: 'What is the difference between Shield Standard and Shield Advanced?', a: 'Standard is free and automatic and protects against common layer 3 and 4 attacks on all AWS resources. Advanced is a paid subscription with a 1-year commitment for named resources: enhanced detection, automatic layer 7 mitigation with WAF, the 24/7 Shield Response Team, DDoS cost protection, and WAF fees included for protected resources.' },
      { q: 'How would you rate-limit per customer rather than per IP?', a: 'Use a rate-based rule with custom aggregation keys, for example the customer\'s API key header combined with the IP, and a scope-down statement on the API paths. For exact quotas, such as a paid tier\'s monthly allowance, use API Gateway usage plans or application logic, because WAF rate limits are estimates.' }
    ]
  },
  recall: {
    line: 'WAF = web ACL (protection pack) of prioritised rules at CloudFront (us-east-1), ALB, REST API and more, not HTTP APIs; rate rules: windows 60 to 600 s, limit at least 10, approximate; Shield Standard free, Advanced paid with a 1-year commitment.',
    cards: [
      { front: 'What are the valid evaluation windows and the minimum limit of a rate-based rule?', back: '60, 120, 300 or 600 seconds (300 by default); the lowest limit is 10 requests per window.' },
      { front: 'Can a web ACL be attached to an API Gateway HTTP API?', back: 'No. Put CloudFront with a web ACL in front (plus a secret header check), or use a REST API, which WAF supports.' },
      { front: 'Where do you create a web ACL for a CloudFront distribution?', back: 'In us-east-1, with CloudFront scope; then set it as the distribution\'s WebACLId.' }
    ]
  },
  quick: [
    { id: 'm04-l5-q1', type: 'single', stem: 'Which of these resources can **not** have an AWS WAF web ACL associated with it directly?', options: [
      { text: 'An API Gateway HTTP API', correct: true, why: 'WAF supports REST APIs, not HTTP APIs. Front an HTTP API with CloudFront and a web ACL.' },
      { text: 'An Application Load Balancer', correct: false, why: 'ALBs support Regional web ACLs.' },
      { text: 'An API Gateway REST API stage', correct: false, why: 'REST API stages support Regional web ACLs.' },
      { text: 'A CloudFront distribution', correct: false, why: 'Distributions support web ACLs created in us-east-1 with CloudFront scope.' }
    ] },
    { id: 'm04-l5-q2', type: 'short', stem: 'What is the lowest rate limit you can set in an AWS WAF rate-based rule (requests per evaluation window)?', accept: ['10', 'ten', '10 requests'], explain: 'The lowest limit is 10. The evaluation window can be 60, 120, 300 or 600 seconds, and WAF applies the limit approximately.' },
    { id: 'm04-l5-q3', type: 'multi', stem: 'Which three come with Shield Advanced but **not** with Shield Standard? (Choose three.)', options: [
      { text: '24/7 access to the Shield Response Team', correct: true, why: 'Expert help during an attack is part of Advanced only.' },
      { text: 'DDoS cost protection for scaling charges caused by an attack', correct: true, why: 'Advanced subscribers can claim credits for attack-driven scaling.' },
      { text: 'Standard WAF fees covered for protected resources', correct: true, why: 'Web ACL, rule and request fees (up to 1,500 WCUs) are included for resources Advanced protects.' },
      { text: 'Protection against common layer 3 and layer 4 attacks such as SYN floods', correct: false, why: 'Shield Standard already gives every customer this, at no cost.' },
      { text: 'The ability to attach WAF to HTTP APIs', correct: false, why: 'No subscription changes which resource types WAF supports.' }
    ] }
  ],
  refs: [
    { title: 'Resources that you can protect with AWS WAF', url: 'https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works-resources.html' },
    { title: 'Rate-based rule high-level settings in AWS WAF', url: 'https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based-high-level-settings.html' },
    { title: 'AWS Shield Advanced overview', url: 'https://docs.aws.amazon.com/waf/latest/developerguide/ddos-advanced-summary.html' }
  ]
}]);
