/* Lesson 4.3: CloudFront (distributions, origins with OAC, cache behaviours and policies, TTLs,
   invalidations, signed URLs and cookies, edge functions, price classes and pricing plans). */
COURSE.addLessons('m04', [{
  id: 'm04-l3',
  num: '4.3',
  title: 'CloudFront: caching, private origins and edge code',
  minutes: 60,
  label: 'Core',
  prereqs: ['m04-l1', 'm04-l2'],
  exam: ['1.2', '2.1', '3.4', '4.4'],
  simple: `CloudFront is AWS's content delivery network: more than 750 points of presence (edge locations) that keep copies of your files close to users and pass everything else to your origin, such as an S3 bucket or a load balancer, over the AWS network. Each request is matched to a cache behaviour by its path, and that behaviour's cache policy decides what makes two requests "the same" (the cache key) and how long a copy is kept (the TTL). Origin access control lets a private S3 bucket accept requests only from your distribution, and signed URLs or cookies let only the right people download private files.`,
  analogy: {
    text: `Think of a distributor's neighbourhood godowns. A kirana store in Kothrud collects atta from the godown down the road instead of from the central warehouse in Bhiwandi. The godown keeps fast-moving stock, and each sack carries a "sell by" label (the TTL). When something is missing or past its label, the godown keeper orders it from the central warehouse, which accepts orders only from its own godowns (origin access control).`,
    limit: `A godown hands each sack to one shop, while an edge location serves the same copy to any number of users; and an edge may throw out a slow-moving item before its label expires, so a TTL is a maximum, not a promise.`
  },
  how: [
    `### What a distribution is
An {{term:Amazon CloudFront}} distribution is the front door of a website or API. It has a domain name such as d111111abcdef8.cloudfront.net, optional alternate names such as www.kiranaloop.example (each covered by a certificate), one or more **origins** where the real content lives, an ordered list of **cache behaviours**, a viewer TLS setting, a price class and, optionally, a {{term:web ACL}} (lesson 4.5). The configuration is global: CloudFront copies it to its more than 750 points of presence ({{term:edge location}}s) and to a smaller set of **regional edge caches**, a middle tier that keeps less popular objects longer.

Follow a store owner in Pune opening the storefront. DNS answers with a nearby edge location (alias records, {{lesson:m04-l1}}). TLS ends at that edge, a few milliseconds from the phone ({{lesson:m04-l2}}). The edge looks for a cached copy; on a miss it asks the regional edge cache, and only then the origin, over connections it keeps open on the AWS network. When many users ask for the same missing object at once, CloudFront sends one request to the origin and answers them all. Data from AWS origins such as S3 and an ALB to CloudFront is not charged as data transfer. Even an API call that is never cached gets faster, because the slow handshakes happen close to the user.

### Origins: a private bucket with OAC, an ALB as a custom origin
For S3, use the bucket's REST endpoint (kl-storefront-a1b2c3.s3.ap-south-1.amazonaws.com) with {{term:origin access control}} (OAC). CloudFront then signs every origin request with SigV4 as the service principal \`cloudfront.amazonaws.com\`, and the {{term:bucket policy}} allows \`s3:GetObject\` only when \`AWS:SourceArn\` is your distribution's ARN. {{term:S3 Block Public Access}} stays on because nothing is public: anyone who tries the S3 URL directly gets 403 Access Denied. OAC replaced the legacy origin access identity (OAI). Unlike OAI, it works with objects encrypted with SSE-KMS (the KMS key policy must allow the same principal and source ARN) and with write requests. Never use OAI for a new distribution. The bucket's *website* endpoint is something else: an HTTP-only custom origin that needs a public bucket, so it cannot use OAC.

An ALB is a **custom origin**: any HTTP server that CloudFront can reach by a DNS name. Two decisions matter:
- **Protocol to the origin.** Use HTTPS only. CloudFront checks that the origin's certificate matches the origin domain name, and nobody can get a certificate for kl-alb's own name, which ends in elb.amazonaws.com. So give the ALB a name such as origin-api.kiranaloop.example (an alias record) with an ACM certificate in ap-south-1. A throwaway lab without a domain may use HTTP to the ALB; production should not.
- **Stopping people from skipping CloudFront**, and with it the WAF. The best option is a **VPC origin**: CloudFront reaches an *internal* ALB in private subnets, so the ALB has no public address at all. With an internet-facing ALB, allow port 443 in its security group only from the AWS-managed {{term:prefix list}} \`com.amazonaws.global.cloudfront.origin-facing\` (prefix lists: {{lesson:m03-l5}}), and also require a secret custom header in an ALB listener rule, because that prefix list admits every CloudFront distribution, not only yours.`,
    { type: 'callout', kind: 'warn', title: 'Certificates for CloudFront live in us-east-1', md: `A certificate for an alternate domain name on a distribution must be requested in (or imported into) ACM in **us-east-1**, N. Virginia, whatever Region your origin runs in. The ALB's own certificate stays in ap-south-1. A certificate requested in ap-south-1 does not appear in the distribution's certificate list, which is the most common "why can't I select my certificate?" question.` },
    { type: 'diagram', id: 'm04-l3-d1', title: 'The KiranaLoop storefront and API behind one distribution', desc: 'A store owner\'s phone looks up www.kiranaloop.example in Route 53, which returns a nearby CloudFront edge location. The edge location ends TLS and checks its cache. On a miss for a storefront file, the request goes through a regional edge cache to the private S3 bucket kl-storefront-a1b2c3 in ap-south-1, signed with SigV4 by origin access control; the bucket policy allows only this distribution. Requests whose path matches /api/* go from the edge straight to the ALB kl-alb, which forwards them to the catalogue service. Anyone who tries the S3 bucket URL directly gets 403.', w: 6, h: 3,
      groups: [
        { label: 'CloudFront (global)', from: [1, 0], to: [2, 2], kind: 'boundary' },
        { label: 'ap-south-1 (Mumbai)', from: [3, 0], to: [5, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'phone', label: 'Store owner', sub: 'ST-PUN-0042', icon: 'phone', at: [0, 1] },
        { id: 'dns', label: 'Route 53', sub: 'alias record', icon: 'dns', at: [0, 0] },
        { id: 'edge', label: 'Edge location', sub: 'TLS, cache, functions', icon: 'cdn', at: [1, 1], tone: 'accent' },
        { id: 'rec', label: 'Regional edge cache', icon: 'cache', at: [2, 0] },
        { id: 'bucket', label: 'kl-storefront-a1b2c3', sub: 'private, Block Public Access on', icon: 'bucket', at: [4, 0] },
        { id: 'alb', label: 'kl-alb', sub: 'origin for /api/*', icon: 'lb', at: [4, 2] },
        { id: 'app', label: 'Catalogue service', icon: 'container', at: [5, 2] },
        { id: 'other', label: 'Anyone else', sub: 'direct S3 URL', icon: 'laptop', at: [5, 0], tone: 'bad' }
      ],
      edges: [
        { from: 'phone', to: 'dns', label: 'DNS lookup', style: 'dashed' },
        { from: 'phone', to: 'edge', label: 'HTTPS' },
        { from: 'edge', to: 'rec', label: 'miss' },
        { from: 'rec', to: 'bucket', label: 'GET signed with SigV4 (OAC)' },
        { from: 'edge', to: 'alb', label: '/api/*: not cached' },
        { from: 'alb', to: 'app', label: 'HTTP 8080' },
        { from: 'other', to: 'bucket', label: '403 Access Denied', style: 'dashed' }
      ] },
    `### Cache behaviours: which settings apply to which path
Each {{term:cache behaviour}} has a path pattern, a target origin and its own settings: viewer protocol policy (for example redirect HTTP to HTTPS), allowed HTTP methods, a cache policy, an origin request policy, a response headers policy (security headers such as HSTS), function associations and, for private content, trusted key groups. CloudFront compares the request path with the patterns **in order** and uses the first match; the default behaviour (\`*\`) comes last and catches everything else. Patterns are case-sensitive, so /API/catalogue does not match /api/*.`,
    { type: 'table', caption: 'KiranaLoop\'s cache behaviours', head: ['Order', 'Path pattern', 'Origin', 'Cache policy', 'Origin request policy', 'Why'], rows: [
      ['1', '/api/*', 'kl-alb', 'CachingDisabled', 'AllViewerExceptHostHeader', 'Stock and prices change per request; the API gets every header, cookie and query string, but Host is the origin\'s own name'],
      ['2', '/assets/*', 'S3 bucket', 'CachingOptimized', 'none', 'File names contain a content hash, so a copy can be kept for a year'],
      ['Default', '*', 'S3 bucket', 'CachingOptimized', 'none', 'Pages; index.html is uploaded with a short max-age']
    ] },
    `### The cache key: what makes two requests "the same"
The cache key decides whether a cached copy may answer a request. By default it contains only the domain name and the URL path. A {{term:cache policy}} adds the query strings, headers and cookies that really change the response, and sets three TTLs (minimum, default, maximum). An **origin request policy** sends extra values to the origin *without* adding them to the key. Every value you add multiplies the number of copies: put \`utm_source\` in the key and the same catalogue page is cached once per marketing campaign; put the Authorization header or a session cookie in it and every user gets a private copy, which is the same as not caching at all. KiranaLoop's catalogue varies only by city, so only \`city\` goes into its key, and a CloudFront Function can lower-case it first so that PUNE and pune share one copy.

Two managed cache policies cover most needs: **CachingOptimized** (no query strings, headers or cookies in the key, gzip and Brotli compression, minimum TTL 1 second, default 1 day, maximum 1 year) and **CachingDisabled**. Old distributions may still use the legacy "forwarded values" settings; replace them with policies.

### TTLs: how long a copy lives
The origin's \`Cache-Control\` (or \`Expires\`) header and the policy's TTLs combine like this:`,
    { type: 'table', caption: 'How CloudFront decides how long to keep an object (CloudFront Developer Guide, "Manage how long content stays in the cache")', head: ['The origin sends', 'CloudFront keeps the object for'], rows: [
      ['max-age=N, or s-maxage=N (which wins for shared caches such as CloudFront)', 'N, raised to the minimum TTL or lowered to the maximum TTL if it falls outside them'],
      ['No caching header', 'The default TTL, or the minimum TTL if that is larger'],
      ['no-cache, no-store or private', 'Not cached if the minimum TTL is 0; the minimum TTL if it is above 0'],
      ['An Expires date', 'Until that date, within the minimum and maximum TTL']
    ] },
    `Browsers follow \`max-age\`, not your policy, so \`s-maxage=120, max-age=0\` means "the CDN may keep it for two minutes, the browser must check every time". A TTL is a maximum: an edge may evict a rarely requested object sooner. When a copy expires, CloudFront revalidates it with a conditional request, and a 304 Not Modified refreshes the copy without downloading it again. The \`stale-while-revalidate\` and \`stale-if-error\` directives let CloudFront keep serving the old copy while it fetches a new one, or while the origin is failing.`,
    { type: 'diagram', kind: 'sequence', id: 'm04-l3-d2', title: 'A miss, a hit and a revalidation', desc: 'The first store owner requests /index.html. The Pune edge location has no copy, the regional edge cache has none either, so the request goes to the S3 origin, signed by origin access control. S3 returns 200 with Cache-Control max-age=300; both cache tiers store the object and the phone gets X-Cache: Miss from cloudfront. For the next 300 seconds other store owners get the copy from the edge with X-Cache: Hit from cloudfront. After the TTL, the edge sends a conditional GET with If-None-Match; S3 answers 304 Not Modified and the copy is refreshed without downloading it again.', actors: ['Phone', 'Edge location (Pune)', 'Regional edge cache', 'S3 origin'],
      steps: [
        { from: 0, to: 1, label: 'GET /index.html (first visitor)' },
        { from: 1, to: 2, label: 'not in the edge cache' },
        { from: 2, to: 3, label: 'GET signed with SigV4 (OAC)' },
        { from: 3, to: 2, label: '200, Cache-Control: max-age=300', style: 'dashed' },
        { from: 2, to: 1, label: 'stored in both tiers', style: 'dashed' },
        { from: 1, to: 0, label: '200, X-Cache: Miss from cloudfront', style: 'dashed' },
        { note: 'For the next 300 seconds the edge answers on its own', at: 1 },
        { from: 0, to: 1, label: 'GET /index.html (another store)' },
        { from: 1, to: 0, label: '200, X-Cache: Hit from cloudfront', style: 'dashed' },
        { note: 'After the TTL: revalidate, do not download again', at: 2 },
        { from: 1, to: 3, label: 'GET with If-None-Match: "etag"' },
        { from: 3, to: 1, label: '304 Not Modified: copy refreshed', style: 'dashed' }
      ] },
    `### Invalidations, or better, versioned file names
An {{term:invalidation}} removes paths from every edge before their TTL ends, for example \`aws cloudfront create-invalidation --paths "/index.html" "/assets/*"\`. The first 1,000 paths each month are free and each further path is charged; a wildcard counts as one path. Treat invalidations as the tool for mistakes, not your deployment method. Build tools put a content hash in asset names (app.3f9c2b.js), so a release creates new URLs that can be cached for a year with \`immutable\`. Only index.html, which points to the new names, needs a short \`max-age\` or an invalidation.

### Private content: signed URLs and signed cookies
Some KiranaLoop files are private: a store's invoice PDFs and a distributor's price list. You upload a public key to CloudFront, add it to a **key group**, and restrict a cache behaviour such as /invoices/* to that key group. After its own login check, the application signs a short policy with the private key, which it reads from Secrets Manager. The edge checks the signature and the expiry before it serves the file, from cache or from the origin.
- A **signed URL** covers one file: "download invoice ORD-2026-000187". A *canned* policy holds only the URL and an expiry time; a *custom* policy can add a start time, a wildcard resource and an IP range.
- **Signed cookies** carry the same policy in three cookies (CloudFront-Expires or CloudFront-Policy, CloudFront-Signature, CloudFront-Key-Pair-Id), so one sign-in unlocks many files without changing their URLs.

CloudFront accepts SHA-1 signatures (the default) or SHA-256 (add \`Hash-Algorithm=SHA256\` to the URL), made with an RSA or ECDSA key. A key group holds several public keys (five by default), which lets you rotate keys without downtime. An S3 {{term:presigned URL}} is a different thing: it goes straight to S3, skips the cache, and is signed with IAM credentials rather than a CloudFront key.

### CloudFront Functions or Lambda@Edge
Both run your code on CloudFront events, at very different weights:`,
    { type: 'table', caption: 'CloudFront Functions and Lambda@Edge (CloudFront Developer Guide, December 2026)', head: ['', 'CloudFront Functions', 'Lambda@Edge'], rows: [
      ['Events', 'Viewer request, viewer response', 'Viewer and origin request, viewer and origin response'],
      ['Language', 'JavaScript (ECMAScript 5.1 compliant; runtime 2.0 adds some newer features)', 'Node.js and Python; created in us-east-1 and replicated'],
      ['Duration and memory', 'Sub-millisecond; 2 MB', 'Up to 30 seconds; 128 MB for viewer events, up to 10,240 MB for origin events'],
      ['Code size', '10 KB', '50 MB compressed'],
      ['Network, request body, file system', 'At most one network call per invocation, to an origin of the same distribution; no body; no file system', 'Any network call (the AWS SDK too), the request body and a file system'],
      ['Scale', 'Millions of requests per second', 'Up to 10,000 requests per second per Region'],
      ['Good for', 'Normalising the cache key, redirects and rewrites, headers, checking a signed token', 'Calling other services, rendering a page, resizing images']
    ] },
    `Start with a CloudFront Function or a managed policy; reach for Lambda@Edge only when you need the network, the body or more time. Lambda@Edge costs more per request and is harder to debug, because its logs land in CloudWatch in the Region nearest each edge.

### Price classes and pricing plans
**Pay-as-you-go** charges per GB served, by the viewer's geography ({{price:cloudfront.india.gb}} per GB from India edge locations at the first tier), per 10,000 HTTPS requests ({{price:cloudfront.india.https.10k}} in India), plus invalidation paths beyond the free 1,000, functions, logs and any web ACL; an always-free monthly allowance covers small sites. A **price class** limits which edge locations serve you: Price Class All (the default), 200 or 100. Viewers outside the chosen class are served by the nearest included edge, which is slower. Price Class 100 covers mainly North America and Europe and leaves India out, so it would send Pune's users abroad; Price Class 200 includes India.

**Flat-rate pricing plans** (Free, Pro, Business and Premium) are the alternative: one monthly price per distribution, with up to one apex domain, that bundles CloudFront with a WAF web ACL and DDoS protection, Route 53 DNS for the domain, CloudWatch Logs ingestion, a TLS certificate, edge compute and S3 storage credits. Each plan has usage allowances but no overage charges, and requests blocked by WAF or DDoS protection do not count. The catches: a plan requires a WAF web ACL; some features are excluded (OAI and legacy cache settings, real-time logs, continuous deployment, your own shared WAF rule groups, Shield Advanced); the documentation lists accounts that are using the AWS Free Tier as not eligible; and you cannot delete a distribution until its plan is cancelled, which for paid plans takes effect at the end of the billing cycle. Monthly prices and allowances are on the [CloudFront pricing page](https://aws.amazon.com/cloudfront/pricing/).`
  ],
  examples: [
    {
      title: 'Serve the private storefront bucket through CloudFront with OAC',
      intro: `This is the lab's front half on AWS Emulator, which runs a working CloudFront data plane on a local address, so the \`curl\` checks are real. The two JSON tabs are the distribution and the bucket policy, with placeholders that the script fills in with \`sed\`. Read the script first and predict each status code and X-Cache value before you look at the output.`,
      tabs: [
        { label: 'dist-config.json', lang: 'json', file: 'dist-config.json', code: `{
  "CallerReference": "kl-storefront-2026-12-23",
  "Comment": "KiranaLoop storefront (S3) and API (ALB)",
  "Enabled": true,
  "DefaultRootObject": "index.html",
  "PriceClass": "PriceClass_200",
  "HttpVersion": "http2and3",
  "IsIPV6Enabled": true,
  "Origins": { "Quantity": 2, "Items": [
    { "Id": "s3-storefront",
      "DomainName": "BUCKET.s3.ap-south-1.amazonaws.com",
      "OriginAccessControlId": "OAC_ID",
      "S3OriginConfig": { "OriginAccessIdentity": "" } },
    { "Id": "alb-api",
      "DomainName": "origin-api.kiranaloop.example",
      "CustomOriginConfig": { "HTTPPort": 80, "HTTPSPort": 443, "OriginProtocolPolicy": "https-only",
        "OriginSslProtocols": { "Quantity": 1, "Items": ["TLSv1.2"] } } } ] },
  "DefaultCacheBehavior": {
    "TargetOriginId": "s3-storefront",
    "ViewerProtocolPolicy": "redirect-to-https",
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6",
    "Compress": true,
    "AllowedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"],
      "CachedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"] } } },
  "CacheBehaviors": { "Quantity": 1, "Items": [ {
    "PathPattern": "/api/*",
    "TargetOriginId": "alb-api",
    "ViewerProtocolPolicy": "https-only",
    "CachePolicyId": "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
    "OriginRequestPolicyId": "b689b0a8-53d0-40ab-baf2-68738e2966ac",
    "Compress": true,
    "AllowedMethods": { "Quantity": 7, "Items": ["GET", "HEAD", "OPTIONS", "PUT", "PATCH", "POST", "DELETE"],
      "CachedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"] } } } ] },
  "ViewerCertificate": { "CloudFrontDefaultCertificate": true }
}` },
        { label: 'bucket-policy.json', lang: 'json', file: 'bucket-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [ {
    "Sid": "AllowCloudFrontServicePrincipalReadOnly",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::BUCKET/*",
    "Condition": { "StringEquals": { "AWS:SourceArn": "DISTRIBUTION_ARN" } }
  } ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: String.raw`export CURL_CA_BUNDLE=$AWS_CA_BUNDLE   # AWS Emulator only: trust its local certificate authority
BUCKET=kl-storefront-a1b2c3
aws s3api create-bucket --bucket $BUCKET --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
printf '<!doctype html>\n<title>KiranaLoop</title>\n<h1>Order atta, oil and dal for your store</h1>\n' > index.html
aws s3api put-object --bucket $BUCKET --key index.html --body index.html --content-type text/html --cache-control max-age=300 --query ETag --output text

# 1. Origin access control: CloudFront will sign its requests to S3 with SigV4
OAC_ID=$(aws cloudfront create-origin-access-control --origin-access-control-config Name=kl-storefront-oac,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3 --query OriginAccessControl.Id --output text)

# 2. The distribution: S3 by default, the ALB for /api/*
sed -e "s|BUCKET|$BUCKET|" -e "s|OAC_ID|$OAC_ID|" dist-config.json > dist.json
aws cloudfront create-distribution --distribution-config file://dist.json --query 'Distribution.[Id,DomainName,Status]' --output text | tee dist.txt
read DIST_ID DOMAIN STATUS < dist.txt
DIST_ARN=$(aws cloudfront get-distribution --id $DIST_ID --query Distribution.ARN --output text)

# 3. No bucket policy yet: S3 refuses CloudFront's signed request
curl -s -o /dev/null -w '%{http_code}\n' https://$DOMAIN/index.html

# 4. Allow this distribution, and only this one, to read objects
sed -e "s|BUCKET|$BUCKET|" -e "s|DISTRIBUTION_ARN|$DIST_ARN|" bucket-policy.json > policy.json
aws s3api put-bucket-policy --bucket $BUCKET --policy file://policy.json

# 5. First request a miss, second a hit; a tracking parameter is not part of this cache key
curl -s -D - -o /dev/null https://$DOMAIN/index.html | grep -iE '^(HTTP|x-cache|cache-control)'
curl -s -D - -o /dev/null https://$DOMAIN/index.html | grep -iE '^(HTTP|x-cache|age)'
curl -s -D - -o /dev/null "https://$DOMAIN/index.html?utm_source=whatsapp" | grep -i '^x-cache'

# 6. Plain HTTP is redirected; the bucket URL itself is closed
#    (in AWS the bucket URL is https://kl-storefront-a1b2c3.s3.ap-south-1.amazonaws.com/index.html)
curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}\n' http://$DOMAIN/index.html
curl -s -o /dev/null -w '%{http_code}\n' $AWS_ENDPOINT_URL/$BUCKET/index.html

# 7. /api/* goes to the ALB origin, which does not exist here, so CloudFront answers 502
curl -s -o /dev/null -w '%{http_code}\n' https://$DOMAIN/api/catalogue

# 8. Publish a new page: the edge keeps the old copy until the TTL ends or you invalidate it
printf '<!doctype html>\n<title>KiranaLoop</title>\n<h1>Sankranti offers: til and jaggery</h1>\n' > index.html
aws s3api put-object --bucket $BUCKET --key index.html --body index.html --content-type text/html --cache-control max-age=300 --query ETag --output text
curl -s https://$DOMAIN/index.html | grep h1
INV_ID=$(aws cloudfront create-invalidation --distribution-id $DIST_ID --paths /index.html --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id $DIST_ID --id $INV_ID
curl -s https://$DOMAIN/index.html | grep h1`, run: { id: 'm04-l3-oac', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:
- **403 before the bucket policy.** OAC only signs requests; S3 still needs a bucket policy that allows the \`cloudfront.amazonaws.com\` principal for this distribution's ARN. "403 through CloudFront" right after creating a distribution almost always means a missing or wrong bucket policy.
- **Miss, then Hit.** The first request filled the cache (\`X-Cache: Miss from cloudfront\`) and the second was answered by the edge (\`Hit\`). The \`?utm_source=whatsapp\` request was also a hit, because CachingOptimized leaves query strings out of the cache key.
- **301 for HTTP** comes from the viewer protocol policy \`redirect-to-https\`. **403 for the bucket URL** shows the bucket is private: only signed requests from the distribution get in.
- **502 for /api/catalogue** proves the path pattern sent the request to the other origin. In AWS you would see the ALB's answer, or 502 if CloudFront could not resolve or connect to origin-api.kiranaloop.example.
- **The stale page.** After the upload, the edge still served the old heading until the invalidation completed. With \`max-age=300\` it would have fixed itself within five minutes; with no Cache-Control header and CachingOptimized it would have waited a whole day.

In AWS Emulator the distribution's domain name is a local address and it deploys in seconds; in AWS it is a cloudfront.net name, and configuration changes take a few minutes to reach every edge. To delete a distribution you first update it with \`Enabled: false\`, wait for \`aws cloudfront wait distribution-deployed\`, then call \`delete-distribution\` with the latest ETag.`
    },
    {
      title: 'Cache keys, TTLs and signed URLs, computed for real',
      intro: `Three small programs. The CloudFront Function normalises the catalogue's cache key and is tested with \`aws cloudfront test-function\` on AWS Emulator, which runs the JavaScript. The Python program applies the TTL rules from the table above to real KiranaLoop objects and measures what tracking parameters do to the hit ratio. The Java program signs and checks a CloudFront URL for a private invoice with a throwaway RSA key, using only the JDK.`,
      tabs: [
        { label: 'kl-normalise.js', lang: 'javascript', file: 'kl-normalise.js', code: `function handler(event) {
  var request = event.request;
  var qs = request.querystring;
  var keep = {};
  // The catalogue varies only by city: keep it, in lower case,
  // and drop tracking parameters such as utm_source and fbclid.
  if (qs.city && qs.city.value) {
    keep.city = { value: qs.city.value.toLowerCase() };
  }
  request.querystring = keep;
  // Directory-style links such as /stores/ should serve /stores/index.html.
  if (request.uri.endsWith('/')) {
    request.uri += 'index.html';
  }
  return request;
}` },
        { label: 'Test the function (AWS CLI)', lang: 'bash', code: `aws cloudfront create-function --name kl-normalise-catalogue --function-config 'Comment=Normalise the catalogue cache key,Runtime=cloudfront-js-2.0' --function-code fileb://kl-normalise.js --query FunctionSummary.Status --output text
ETAG=$(aws cloudfront describe-function --name kl-normalise-catalogue --query ETag --output text)
cat > event-catalogue.json <<'EOF'
{"version": "1.0", "context": {"eventType": "viewer-request"}, "viewer": {"ip": "203.0.113.42"},
 "request": {"method": "GET", "uri": "/catalogue/atta", "headers": {"host": {"value": "www.kiranaloop.example"}}, "cookies": {},
  "querystring": {"city": {"value": "PUNE"}, "utm_source": {"value": "whatsapp"}, "fbclid": {"value": "IwAR3x"}}}}
EOF
aws cloudfront test-function --name kl-normalise-catalogue --if-match $ETAG --event-object fileb://event-catalogue.json --query 'TestResult.[ComputeUtilization,FunctionOutput]' --output text
cat > event-stores.json <<'EOF'
{"version": "1.0", "context": {"eventType": "viewer-request"}, "viewer": {"ip": "203.0.113.42"},
 "request": {"method": "GET", "uri": "/stores/", "headers": {}, "cookies": {}, "querystring": {}}}
EOF
aws cloudfront test-function --name kl-normalise-catalogue --if-match $ETAG --event-object fileb://event-stores.json --query 'TestResult.[ComputeUtilization,FunctionOutput]' --output text
aws cloudfront publish-function --name kl-normalise-catalogue --if-match $ETAG --query FunctionSummary.FunctionMetadata.Stage --output text`, run: { id: 'm04-l3-function', env: 'emulator', transcript: true } },
        { label: 'TTL rules and hit ratio (Python)', lang: 'python', code: `"""How long does CloudFront keep a copy, and what do tracking parameters cost?
The TTL rules follow the table in the CloudFront Developer Guide."""
import random

POLICIES = {                       # minimum, default and maximum TTL in seconds
    "CachingOptimized": (1, 86_400, 31_536_000),
    "kl-catalogue-60s": (0, 60, 300),
}

def directives(cache_control):
    found = {}
    for part in (p.strip() for p in cache_control.split(",")):
        if part:
            name, _, value = part.partition("=")
            found[name.lower()] = int(value) if value.isdigit() else True
    return found

def cloudfront_ttl(policy, cache_control):
    low, default, high = POLICIES[policy]
    d = directives(cache_control)
    if "no-cache" in d or "no-store" in d or "private" in d:
        return low                  # 0 means not cached; above 0 the minimum TTL still applies
    origin = d.get("s-maxage", d.get("max-age"))
    if origin is None:
        return max(low, default)
    return min(max(origin, low), high)

def browser_ttl(cache_control):
    d = directives(cache_control)
    if "no-cache" in d or "no-store" in d or "private" in d:
        return "revalidates or does not store"
    return f"{d['max-age']:,} s" if "max-age" in d else "browser decides"

def human(seconds):
    if seconds == 0:
        return "not cached"
    if seconds >= 86_400:
        return f"{seconds:,} s ({seconds / 86_400:g} d)"
    return f"{seconds:,} s"

CASES = [
    ("index.html", "no-cache", "CachingOptimized"),
    ("assets/app.3f9c2b.js", "max-age=31536000, immutable", "CachingOptimized"),
    ("offers/today.json", "", "CachingOptimized"),
    ("offers/today.json", "", "kl-catalogue-60s"),
    ("api/catalogue?city=pune", "max-age=30", "kl-catalogue-60s"),
    ("api/catalogue?city=pune", "max-age=3600", "kl-catalogue-60s"),
    ("api/catalogue?city=pune", "s-maxage=120, max-age=0", "kl-catalogue-60s"),
    ("api/cart", "private", "kl-catalogue-60s"),
]
print(f"{'Object':25} {'Cache-Control from origin':29} {'Cache policy':17} {'CloudFront keeps it':22} Browser")
for obj, cc, policy in CASES:
    print(f"{obj:25} {cc or '(none)':29} {policy:17} {human(cloudfront_ttl(policy, cc)):22} {browser_ttl(cc)}")

# 10,000 catalogue requests from three cities, with the tracking parameters real links carry
random.seed(42)
requests = []
for _ in range(10_000):
    q = {"city": random.choice(["pune", "hyderabad", "bengaluru"])}
    source = random.choice(["whatsapp", "sms", "email", "app", None])
    if source:
        q["utm_source"] = source
    if random.random() < 0.3:
        q["fbclid"] = f"IwAR{random.randrange(10**6)}"
    requests.append(q)

def misses(key):
    return len({key(q) for q in requests})   # one miss per distinct cache key, if nothing expires

print()
for name, key in (("every query string in the key", lambda q: tuple(sorted(q.items()))),
                  ("only city in the key", lambda q: q["city"])):
    m = misses(key)
    print(f"{name:30} {m:6,} distinct keys, hit ratio {1 - m / len(requests):.2%}")`, run: { id: 'm04-l3-ttl', env: 'python' } },
        { label: 'Signed URL (Java)', lang: 'java', code: String.raw`import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

public class SignedUrlDemo {
    // The ID CloudFront gives the public key you upload (an example value)
    static final String KEY_PAIR_ID = "K1KLSTOREFRONT";

    // Canned policy: one resource and an expiry time, with no spaces, exactly as the edge rebuilds it
    static String cannedPolicy(String resource, long expires) {
        return "{\"Statement\":[{\"Resource\":\"" + resource
            + "\",\"Condition\":{\"DateLessThan\":{\"AWS:EpochTime\":" + expires + "}}}]}";
    }

    // Base64, then swap the three characters that are not safe in a query string
    static String urlSafe(byte[] bytes) {
        return Base64.getEncoder().encodeToString(bytes).replace('+', '-').replace('=', '_').replace('/', '~');
    }

    static byte[] fromUrlSafe(String s) {
        return Base64.getDecoder().decode(s.replace('-', '+').replace('_', '=').replace('~', '/'));
    }

    static String sign(String resource, long expires, PrivateKey key) throws Exception {
        Signature rsa = Signature.getInstance("SHA256withRSA");
        rsa.initSign(key);
        rsa.update(cannedPolicy(resource, expires).getBytes(StandardCharsets.UTF_8));
        return resource + "?Expires=" + expires + "&Signature=" + urlSafe(rsa.sign())
            + "&Key-Pair-Id=" + KEY_PAIR_ID + "&Hash-Algorithm=SHA256";
    }

    // What an edge location does: rebuild the policy from the URL, verify the signature, check the time
    static String check(String url, PublicKey key, long now) throws Exception {
        String base = url.substring(0, url.indexOf('?'));
        Map<String, String> q = new HashMap<>();
        for (String pair : url.substring(url.indexOf('?') + 1).split("&")) {
            String[] kv = pair.split("=", 2);
            q.put(kv[0], kv[1]);
        }
        long expires = Long.parseLong(q.get("Expires"));
        Signature rsa = Signature.getInstance("SHA256withRSA");
        rsa.initVerify(key);
        rsa.update(cannedPolicy(base, expires).getBytes(StandardCharsets.UTF_8));
        if (!rsa.verify(fromUrlSafe(q.get("Signature")))) return "403: the signature does not match the policy";
        if (now >= expires) return "403: the URL has expired";
        return "200: served";
    }

    public static void main(String[] args) throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair keys = generator.generateKeyPair();   // throwaway; a real private key lives in Secrets Manager

        String invoice = "https://www.kiranaloop.example/invoices/ST-PUN-0042/ORD-2026-000187.pdf";
        long now = Instant.now().getEpochSecond();
        long expires = now + 15 * 60;                  // valid for 15 minutes
        String url = sign(invoice, expires, keys.getPrivate());

        String signature = url.replaceAll(".*Signature=([^&]+).*", "$1");
        System.out.println("Signed policy: " + cannedPolicy(invoice, expires).replace(String.valueOf(expires), "<now + 900>"));
        System.out.println("Signature:     " + signature.length() + " characters, starting " + signature.substring(0, 12) + "...");
        System.out.println("Other params:  Key-Pair-Id=" + KEY_PAIR_ID + ", Hash-Algorithm=SHA256");
        System.out.println();
        String otherOrder = url.replace("ORD-2026-000187", "ORD-2026-000188");
        String extended = url.replace("Expires=" + expires, "Expires=" + (expires + 86_400));
        System.out.printf("%-46s %s%n", "1. The URL as issued", check(url, keys.getPublic(), now));
        System.out.printf("%-46s %s%n", "2. Same signature, another order's invoice", check(otherOrder, keys.getPublic(), now));
        System.out.printf("%-46s %s%n", "3. Expires pushed back by one day", check(extended, keys.getPublic(), now));
        System.out.printf("%-46s %s%n", "4. The URL as issued, 16 minutes later", check(url, keys.getPublic(), now + 16 * 60));
    }
}`, run: { id: 'm04-l3-signed-url', env: 'java' } }
      ],
      after: `What to notice:
- **The function** turned \`?city=PUNE&utm_source=whatsapp&fbclid=…\` into \`?city=pune\` and \`/stores/\` into \`/stores/index.html\`, using a small fraction of its time budget (\`ComputeUtilization\` is the percentage of the maximum allowed run time). Because it runs on the viewer request, before the cache lookup, every variant of a link now shares one cache entry. Publishing moves it from DEVELOPMENT to LIVE; only then can a cache behaviour use it.
- **TTLs.** index.html sent with \`no-cache\` is still kept for 1 second, because CachingOptimized's minimum TTL is 1: use a policy with a minimum TTL of 0 if \`no-cache\` must be honoured exactly. offers/today.json with no header is kept for a whole day under CachingOptimized, which is how stale prices happen. \`max-age=3600\` is cut to the policy's maximum of 300 seconds, and \`s-maxage\` gives CloudFront two minutes while browsers keep nothing.
- **Hit ratio.** With every query string in the key, the same three city pages became thousands of distinct cache entries, and almost a third of requests missed. With only \`city\` in the key there are three entries. The simulation ignores expiry and the fact that each edge has its own cache, both of which make the real gap larger.
- **Signed URL.** The edge rebuilds the policy from the URL itself, so changing the file name or the expiry breaks the signature, and an untouched URL stops working when it expires. The signature is 344 characters because a 2,048-bit RSA signature is 256 bytes before base64. In an application you would use \`CloudFrontUtilities\` from the AWS SDK for Java's cloudfront module instead of writing this by hand.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The distribution's behaviours are, in order: \`/api/*\` → kl-alb, \`/assets/*\` → S3, default (\`*\`) → S3. The bucket policy grants CloudFront only \`s3:GetObject\`. A buggy Android build calls \`GET /API/catalogue?city=pune\`. What does the store owner get?`, options: [
      { text: 'The catalogue JSON from kl-alb', correct: false, why: 'Path patterns are case-sensitive, so /API/catalogue does not match /api/*.' },
      { text: '403 from S3, through the default behaviour', correct: true, why: 'The request falls through to the default behaviour and goes to the bucket. There is no object called API/catalogue, and S3 answers 403 rather than 404 to a requester that lacks s3:ListBucket, so it does not reveal which keys exist. CloudFront passes the 403 on.' },
      { text: '404 generated by CloudFront', correct: false, why: 'CloudFront does not know which objects exist; it forwards the request and returns what the origin says.' },
      { text: 'A redirect to /api/catalogue', correct: false, why: 'CloudFront never changes the case of a path on its own. A CloudFront Function could do it if you wrote one.' }
    ] },
    { type: 'fill', prompt: `A cache policy has minimum TTL 60, default TTL 300 and maximum TTL 3600 seconds. The origin sends \`Cache-Control: max-age=30\`, so CloudFront keeps the object for ___ seconds. With no Cache-Control header, it keeps it for ___ seconds. With \`max-age=86400\`, it keeps it for ___ seconds.`, answers: [['60'], ['300'], ['3600', '3,600']], explain: `The origin's max-age is clamped between the minimum and maximum TTL: 30 is raised to 60 and 86,400 is lowered to 3,600. Without a header CloudFront uses the default TTL, 300, because it is larger than the minimum.` },
    { type: 'widget', widget: 'cost-estimator', preset: 'm04-edge-lab', prompt: `Open the M4 lab preset. Which item dominates the cost of leaving the lab running for a week, and what does CloudFront itself add at lab traffic?`, model: `The ALB: {{cost:elb.alb.hour * 168}} for a week in hours alone, plus its public IPv4 addresses ({{cost:vpc.ipv4.hour * 168 * 2}} for two), before LCUs. The WAF web ACL and one rule are prorated by the hour (about {{cost:(waf.webacl.month + waf.rule.month) * 168 / 730}} for a week; from 1 February 2027 WAF bills {{price:waf.protected.resource.hour}} instead, {{cost:waf.protected.resource.hour * 168}} a week). CloudFront at lab traffic, a few hundred requests and a few MB, costs a fraction of a cent. Delete the ALB first when you clean up.` }
  ],
  mistakes: [
    { mistake: 'Making the bucket public and using its website endpoint as the origin, "because CloudFront needs to read it".', fix: 'Use the REST endpoint with origin access control and a bucket policy for the cloudfront.amazonaws.com principal with an AWS:SourceArn condition. Keep Block Public Access on. If you need index.html for directory paths, set a default root object or use a small CloudFront Function.' },
    { mistake: 'Putting everything in the cache key: all query strings, all headers or all cookies (or the legacy "forward all" setting), then wondering why the hit ratio is low.', fix: 'Include only what changes the response. Send everything else to the origin with an origin request policy, and normalise values such as city with a CloudFront Function.' },
    { mistake: 'Invalidating /* on every deployment, or deploying assets with the same names and no Cache-Control header, so users see a mix of old and new files for a day.', fix: 'Hash asset file names and cache them for a year with immutable; give index.html a short max-age. Keep invalidations for emergencies.' },
    { mistake: 'Requesting the certificate for www.kiranaloop.example in ap-south-1 and finding it missing from the distribution settings.', fix: 'Certificates for CloudFront must be in ACM in us-east-1. The ALB keeps its own certificate in ap-south-1.' },
    { mistake: 'Leaving the ALB origin open to the whole internet, so attackers call it directly and bypass CloudFront\'s caching and the WAF.', fix: 'Use a VPC origin with an internal ALB, or allow only the CloudFront origin-facing prefix list in the ALB security group and require a secret header in a listener rule.' }
  ],
  production: `KiranaLoop's production distribution keeps every origin private: OAC and a bucket policy for the storefront bucket, and a VPC origin for an internal ALB (or the origin-facing prefix list plus a secret header). It attaches the WAF web ACL from lesson 4.5, uses a modern viewer TLS policy (lesson 4.2), turns on HTTP/2 and HTTP/3, and adds a response headers policy for HSTS and other security headers. Invoices sit behind /invoices/* with signed URLs that expire after 15 minutes; the signing key lives in Secrets Manager, and the key group holds the next key during rotation.

**Cost.** CloudFront charges {{price:cloudfront.india.gb}} per GB to viewers in India, which is close to the {{price:data.internet.out.gb}} per GB that ap-south-1 charges for data sent straight to the internet. In India the saving therefore comes from offload, not from a cheaper GB: origin-to-CloudFront transfer is free, and every cache hit is an ALB request, an instance second or an S3 GET you do not pay for. A month of 2 TB and 50 million HTTPS requests costs about {{cost:cloudfront.india.gb * 2000 + cloudfront.india.https.10k * 5000}} on pay-as-you-go, before the always-free allowance. Compare that with a flat-rate plan when traffic is spiky or when you would buy WAF and DNS anyway.

**Operations.** Manage the distribution with infrastructure as code, because every change redeploys the configuration to all edges and takes minutes. Watch the cache hit ratio, 4xx and 5xx error rates and origin latency, and alarm on 5xx. Send standard logs to S3 with a lifecycle rule. Test risky changes with continuous deployment, which sends a small share of traffic to a staging distribution first.`,
  deeper: `### Origin Shield, origin groups and request collapsing
Each regional edge cache asks the origin for a missing object separately. **Origin Shield** adds one more caching layer in a Region you choose, normally the origin's own (ap-south-1), so all regional caches ask it instead of the origin. It costs a fee per request but can sharply cut origin load for content that is requested everywhere at once, such as a morning price list.

An **origin group** pairs a primary and a secondary origin. When the primary returns a status code you list (for example 500, 502, 503 or 504) or times out, CloudFront retries that GET, HEAD or OPTIONS request on the secondary. KiranaLoop can pair the Mumbai bucket with a replica in ap-south-2 (S3 replication, module 13). Writes do not fail over.

### Why the Host header matters
S3, API Gateway and many load balancer rules route by the Host header. If CloudFront forwarded the viewer's Host (www.kiranaloop.example) to S3, S3 would look for a bucket of that name. That is why the managed origin request policy for an API is AllViewer*ExceptHostHeader*: everything else from the viewer is forwarded, but CloudFront sends the origin's own domain name (origin-api.kiranaloop.example) as Host, so the ALB's certificate and its host-based listener rules match.

### Stale content on purpose
\`stale-if-error\` lets an edge keep answering with an expired copy while the origin returns errors, which turns a short ALB outage into stale prices instead of an error page. \`stale-while-revalidate\` hides revalidation latency. Both are directives the origin sends; the cache policy's maximum TTL still caps how long CloudFront keeps the object. If a response must never be served stale, send \`stale-if-error=0\`.`,
  interview: {
    answer: `I'd keep the storefront's files in a private S3 bucket and serve them through CloudFront with origin access control, so the bucket policy allows only our distribution and Block Public Access stays on. The default behaviour uses a managed caching policy; built assets get hashed names and a one-year TTL and index.html a short max-age, so deployments rarely need invalidations. A /api/* behaviour sends requests to the ALB with caching disabled and an origin request policy that forwards what the API needs. I'd make the ALB reachable only from CloudFront, ideally as a VPC origin, attach a WAF web ACL, and use signed URLs for invoices. Then I'd watch the cache hit ratio and 5xx rates.`,
    followups: [
      { q: 'Why not make the bucket public and use the website endpoint?', a: 'Anyone could then bypass CloudFront, the WAF and its logs and read the bucket directly. The website endpoint only speaks HTTP to CloudFront, cannot use origin access control and would force Block Public Access off. OAC gives private storage, SigV4-signed origin requests and SSE-KMS support.' },
      { q: 'The cache hit ratio is 20 percent. What do you check?', a: 'First the cache key: which query strings, headers and cookies the cache policy includes. Tracking parameters, the Authorization header, session cookies or forwarding all headers will fragment it. Then the TTLs: an origin sending no-cache or max-age=0, or a default TTL of 0. Then whether responses are really personalised. Fix it with a tighter policy, an origin request policy for values the origin needs, and a CloudFront Function that normalises values.' }
    ]
  },
  recall: {
    line: 'Distribution = origins + ordered cache behaviours; the cache policy sets the key and the TTLs; OAC plus a bucket policy keeps S3 private; CloudFront certificates live in us-east-1.',
    cards: [
      { front: 'Which managed policies suit an /api/* behaviour?', back: 'Cache policy CachingDisabled with the origin request policy AllViewerExceptHostHeader.' },
      { front: 'The origin sends Cache-Control: no-cache and the cache policy is CachingOptimized. What happens?', back: 'CloudFront still keeps it for the minimum TTL, 1 second. Use a policy whose minimum TTL is 0 to honour no-cache.' },
      { front: 'Signed URL or signed cookies?', back: 'A signed URL for one file (an invoice); signed cookies for many files without changing their URLs (a members-only area).' },
      { front: 'What does an OAC bucket policy allow, and for whom?', back: 's3:GetObject for the service principal cloudfront.amazonaws.com, with the condition AWS:SourceArn equal to the distribution\'s ARN.' }
    ]
  },
  quick: [
    { id: 'm04-l3-q1', type: 'single', stem: 'KiranaLoop adds the alternate domain name www.kiranaloop.example to its distribution. Where must the ACM certificate be?', options: [
      { text: 'In ACM in us-east-1', correct: true, why: 'CloudFront reads viewer certificates only from ACM in US East (N. Virginia).' },
      { text: 'In ACM in ap-south-1, next to the origin', correct: false, why: 'That is where the ALB\'s own certificate belongs, not the distribution\'s.' },
      { text: 'In any Region; CloudFront copies it', correct: false, why: 'CloudFront does not look in other Regions.' },
      { text: 'It must be bought from a third-party authority and uploaded to IAM', correct: false, why: 'A free public ACM certificate in us-east-1 works; IAM server certificates are a legacy option.' }
    ] },
    { id: 'm04-l3-q2', type: 'multi', stem: 'Which two changes raise the cache hit ratio of the catalogue pages without serving the wrong data? (Choose two.)', options: [
      { text: 'Remove utm_source and fbclid from the cache key', correct: true, why: 'Tracking parameters do not change the response, so they only fragment the cache.' },
      { text: 'Lower-case the city parameter in a viewer-request CloudFront Function', correct: true, why: 'PUNE, Pune and pune then share one cache entry.' },
      { text: 'Add the Authorization header to the cache key', correct: false, why: 'That gives every user a private copy, which lowers the hit ratio.' },
      { text: 'Set the default TTL to 0', correct: false, why: 'Objects without caching headers would then not be cached at all.' },
      { text: 'Remove city from the cache key', correct: false, why: 'Pune users would then get Hyderabad\'s catalogue: a higher hit ratio, but wrong data.' }
    ] },
    { id: 'm04-l3-q3', type: 'short', stem: 'Which CloudFront feature, the replacement for origin access identity, signs requests to a private S3 origin with SigV4? Give its name or its abbreviation.', accept: ['origin access control', 'OAC', 'origin access control (OAC)', 'CloudFront origin access control'], explain: 'Origin access control (OAC) signs every request to the bucket with SigV4 as the cloudfront.amazonaws.com service principal; the bucket policy then allows only your distribution\'s ARN. OAI is the legacy option.' }
  ],
  refs: [
    { title: 'Restrict access to an Amazon S3 origin (CloudFront Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html' },
    { title: 'Manage how long content stays in the cache (expiration)', url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html' },
    { title: 'CloudFront flat-rate pricing plans', url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html' }
  ]
}]);
