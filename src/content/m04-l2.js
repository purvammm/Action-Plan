/* Lesson 4.2: load balancers and TLS (ALB listeners, rules, target groups, health checks and
   stickiness; NLB; Gateway Load Balancer awareness; TLS from first principles; ACM certificates
   with DNS validation; TLS termination, security policies and the HTTP to HTTPS redirect). */
COURSE.addLessons('m04', [{
  id: 'm04-l2',
  num: '4.2',
  title: 'Load balancers and TLS: ALB, NLB and ACM certificates',
  minutes: 60,
  label: 'Core',
  prereqs: ['m04-l1', 'm03-l3'],
  exam: ['1.2', '2.1', '2.2', '3.4'],
  simple: `A load balancer is one stable front door that spreads requests across many servers and stops sending traffic to servers that fail their health checks. The Application Load Balancer reads each HTTP request and routes it by path or host name; the Network Load Balancer forwards TCP and UDP connections and can keep fixed IP addresses. TLS is the encryption behind HTTPS: the load balancer presents a certificate from AWS Certificate Manager to prove it really is kiranaloop.example, decrypts the request and passes it on to your servers.`,
  analogy: {
    text: `Think of the front office of a large wholesale market. The guard at the gate shows each visitor the market's licence, so they know they are at the real market and not a copy (the certificate). The receptionist reads each visitor's slip and sends grain orders to counters 1 to 3 and oil orders to counters 4 and 5 (listener rules and target groups), and she skips any counter whose clerk has stepped away (health checks). Visitors only ever see the front office, never the counters' back doors.`,
    limit: `The receptionist reads every slip in plain text, which is exactly what TLS termination means; if the slips must stay sealed all the way to the counter, you re-encrypt to the targets, or use a Network Load Balancer that passes the sealed envelope through unopened.`
  },
  how: [
    `### One front door for many servers
The catalogue service runs on several instances in two AZs, and instances come and go. Clients need one name that always works. A load balancer gives them that: a DNS name (which Route 53 points at with an alias record, {{lesson:m04-l1}}), nodes in every AZ you enable, health checks on every target, and capacity that scales by itself. Elastic Load Balancing has three current types; the older Classic Load Balancer is for legacy workloads only.`,
    { type: 'table', caption: 'The three Elastic Load Balancing types', head: ['', 'Application Load Balancer', 'Network Load Balancer', 'Gateway Load Balancer'], rows: [
      ['Works at', 'Layer 7: HTTP, HTTPS, HTTP/2, gRPC, WebSockets', 'Layer 4: TCP, UDP, TLS', 'Layer 3: whole IP packets'],
      ['Routes by', 'host, path, headers, method, query string, source IP', 'protocol and port', 'flow (addresses, ports, protocol)'],
      ['Addresses', 'a DNS name; node addresses change', 'one static IP per AZ, or your Elastic IPs', 'reached through endpoints in route tables'],
      ['TLS', 'terminates HTTPS with ACM certificates', 'terminates on TLS listeners, or passes TLS through on TCP', 'does not touch TLS'],
      ['Typical use', 'web apps and APIs: kl-alb', 'fixed IPs for partners, non-HTTP protocols, PrivateLink services', 'inserting firewall appliances into traffic'],
      ['Price in ap-south-1', '{{price:elb.alb.hour}} an hour plus LCUs', '{{price:elb.nlb.hour}} an hour plus NLCUs', 'per hour plus GLCUs (pricing page)']
    ] },
    `### Listeners, rules and target groups
An {{term:Application Load Balancer}} (ALB) is configured in three layers.

- A {{term:listener}} is a protocol and port on which the load balancer accepts connections, for example HTTPS:443. Every listener has a **default action** that runs when no rule matches.
- **Rules** belong to a listener and are evaluated in priority order, lowest number first; the first rule whose conditions all match wins, even if a later rule is more specific. Conditions test the host header, path, HTTP headers, method, query string or source IP. Actions are **forward** (to one {{term:target group}}, or to several with weights, which gives an exact per-request canary split), **redirect**, **fixed-response**, and **authenticate** with Amazon Cognito or an OpenID Connect provider before forwarding. A listener holds 100 rules by default.
- A **target group** is a set of targets of one type (instances, IP addresses or one Lambda function) with a protocol, a port, a health check and attributes such as stickiness. One target group can serve several rules.

Path patterns are case-sensitive and match only the path: \`/api/*\` matches \`/api/products\` and \`/api/orders/ORD-2026-000187\`, but not \`/API/products\` or \`/api\`.`,
    { type: 'diagram', id: 'm04-l2-d1', title: 'kl-alb: listeners, rules and target groups', desc: 'A store app or browser connects to kl-alb. Plain http:// requests reach the HTTP:80 listener, whose only action is a 301 redirect to HTTPS. https:// requests reach the HTTPS:443 listener, which holds the ACM certificate and the TLS13-1-2-Res-PQ security policy, and evaluates its rules in priority order. Rule 10 matches the path /api/* and forwards to the target group kl-catalogue-tg (instance targets on HTTP port 8080, health check GET /health), which reaches the catalogue service on two instances in private subnets in AZs 1a and 1b over plain HTTP. Rule 20 matches the host admin.kiranaloop.example together with the office source IP range and forwards to kl-admin-tg, whose IP targets run the admin console. A request that matches no rule gets the default action, a fixed JSON 404 response.', w: 5, h: 3,
      groups: [
        { label: 'kl-alb (nodes in two AZs)', from: [1, 0], to: [2, 2], kind: 'boundary' },
        { label: 'Private subnets, 1a and 1b', from: [4, 0], to: [4, 1], kind: 'private' }
      ],
      nodes: [
        { id: 'client', label: 'Store app or browser', icon: 'phone', at: [0, 1] },
        { id: 'l80', label: 'Listener HTTP:80', sub: 'default: 301 to HTTPS', icon: 'router', at: [1, 0] },
        { id: 'l443', label: 'Listener HTTPS:443', sub: 'ACM certificate, Res-PQ policy', icon: 'lock', at: [1, 1], tone: 'accent' },
        { id: 'r10', label: 'Rule 10', sub: 'path /api/*', icon: 'file', at: [2, 0] },
        { id: 'r20', label: 'Rule 20', sub: 'host admin.* and office source IP', icon: 'file', at: [2, 1] },
        { id: 'rdef', label: 'Default action', sub: 'fixed-response 404 JSON', icon: 'file', at: [2, 2], tone: 'muted' },
        { id: 'tgc', label: 'kl-catalogue-tg', sub: 'HTTP:8080, GET /health', icon: 'asg', at: [3, 0] },
        { id: 'tga', label: 'kl-admin-tg', sub: 'IP targets, HTTP:8081', icon: 'asg', at: [3, 1] },
        { id: 'app', label: 'Catalogue service', sub: 'instances in 1a and 1b', icon: 'instance', at: [4, 0] },
        { id: 'adm', label: 'Admin console', icon: 'container', at: [4, 1] }
      ],
      edges: [
        { from: 'client', to: 'l80', label: 'http://', style: 'dashed' },
        { from: 'client', to: 'l443', label: 'https:// (TLS)' },
        { from: 'l443', to: 'r10', label: '1st' },
        { from: 'l443', to: 'r20', label: '2nd' },
        { from: 'l443', to: 'rdef', label: 'no match' },
        { from: 'r10', to: 'tgc', label: 'forward' },
        { from: 'r20', to: 'tga', label: 'forward' },
        { from: 'tgc', to: 'app', label: 'plain HTTP' },
        { from: 'tga', to: 'adm' }
      ] },
    `### Health checks decide who gets traffic
Every ALB node sends health check requests to every registered target. The defaults are an HTTP GET of \`/\` on the traffic port every 30 seconds with a 5-second timeout; 5 consecutive successes make a target healthy, 2 consecutive failures make it unhealthy, and only status 200 counts as success. For kl-catalogue-tg you set the path to \`/health\` and usually shorten the interval. Targets move through the states initial, healthy, unhealthy, draining and unused.

Three behaviours surprise people. The target's security group must allow the load balancer's security group on the health check port ({{lesson:m03-l3}}), or every target stays unhealthy. When every target in a group is unhealthy, the ALB **fails open** and sends requests to all of them anyway, because a half-working service beats none. And a target being removed, by a deployment or by scale-in, gets no new requests but keeps its in-flight ones for the **deregistration delay**: 300 seconds by default, far longer than a 200-millisecond API needs.

Make \`/health\` test the process itself (it can serve requests, its thread pool is not exhausted), not every dependency. If \`/health\` fails whenever the database is slow, all targets fail together and the load balancer has nothing left to choose from.

### Stickiness
By default the ALB spreads requests over healthy targets (round robin, or least outstanding requests, or weighted random with anomaly mitigation if you choose them). **Stickiness** sends one client's requests to the same target. **Duration-based** stickiness uses a cookie the ALB sets itself (AWSALB), valid for 1 second to 7 days; **application-based** stickiness follows a cookie your application names. It keeps in-memory sessions working, but it makes load uneven and loses those sessions when the instance goes away. KiranaLoop's services are stateless (tokens on every request, carts in DynamoDB), so kl-catalogue-tg leaves stickiness off.

### Network Load Balancer and Gateway Load Balancer
A {{term:Network Load Balancer}} (NLB) works with connections, not requests: it forwards TCP, UDP or TLS flows with very little added latency and handles millions of requests per second. Choose it when a partner's firewall needs fixed addresses (one static IP per AZ, or your own Elastic IPs), for protocols that are not HTTP, to keep the client's source address visible to targets, or to offer a service to other VPCs through {{term:PrivateLink}}, whose endpoint services sit behind an NLB ({{lesson:m03-l5}}). An NLB can also forward to an ALB (an ALB-type target group), which puts fixed addresses in front of HTTP routing. Give an NLB its security group when you create it; one cannot be added later to an NLB created without.

A {{term:Gateway Load Balancer}} is for network appliances such as third-party firewalls. It wraps whole packets in GENEVE (UDP port 6081), spreads them over a fleet of appliances and returns them; route tables steer traffic into Gateway Load Balancer endpoints. Recognise it in exam scenarios ("inspect all traffic with a third-party firewall"); this course does not build one.

### TLS from first principles
HTTPS is HTTP carried inside TLS (Transport Layer Security). TLS gives three guarantees: **confidentiality** (nobody on the path can read the order), **integrity** (nobody can change it unnoticed) and **authentication** (the phone is talking to the real kiranaloop.example). Authentication rests on a **certificate**: a small document that binds a public key to one or more names (its subject alternative names, SANs) for a validity period, signed by a **certificate authority** (CA). A client accepts it only if three checks pass: the chain of signatures leads to a root CA in its trust store (the operating system's, the browser's, or the JVM's \`cacerts\`), one SAN matches the name it asked for, and today is inside the validity dates. A wildcard SAN such as \`*.kiranaloop.example\` matches exactly one label: www.kiranaloop.example yes; kiranaloop.example and api.v2.kiranaloop.example no.

A TLS 1.3 handshake takes one round trip, and only then does the first HTTP request travel:`,
    { type: 'diagram', kind: 'sequence', id: 'm04-l2-d2', title: 'TLS 1.3 handshake and termination at kl-alb', desc: 'The store app opens a TCP connection to kl-alb on port 443 and sends a ClientHello listing TLS 1.3 and 1.2, its cipher suites, key shares for X25519MLKEM768 and x25519, and the server name www.kiranaloop.example (SNI). The listener picks the certificate that matches the SNI and the version, cipher and key exchange group its security policy allows, and replies with a ServerHello carrying its own key share. Everything after that is encrypted: the certificate for kiranaloop.example with the SAN *.kiranaloop.example, a CertificateVerify signature that proves the load balancer holds the private key, and Finished. The app checks the chain to a trusted root, the name and the dates, sends its own Finished and then the encrypted GET /api/products. TLS ends at the listener: kl-alb decrypts the request, matches rule 10, adds X-Forwarded-Proto: https and sends the request over plain HTTP inside the VPC to the catalogue service. The 200 JSON reply returns to kl-alb, which encrypts it for the app.',
      actors: ['Store app', 'kl-alb HTTPS:443', 'Catalogue service'],
      steps: [
        { from: 0, to: 1, label: 'TCP connection to port 443' },
        { from: 0, to: 1, label: 'ClientHello: TLS 1.3/1.2, ciphers, key shares, SNI www.kiranaloop.example' },
        { note: 'Certificate chosen by SNI; version, cipher and group allowed by the security policy', at: 1 },
        { from: 1, to: 0, label: 'ServerHello: TLS 1.3, TLS_AES_128_GCM_SHA256, its key share', style: 'dashed' },
        { from: 1, to: 0, label: 'Encrypted: certificate (SAN *.kiranaloop.example), CertificateVerify, Finished', style: 'dashed' },
        { note: 'Checks the chain to a trusted root, the name and the dates', at: 0 },
        { from: 0, to: 1, label: 'Finished, then GET /api/products (encrypted)' },
        { note: 'TLS ends here: decrypt, match rule 10, add X-Forwarded-Proto: https', at: 1 },
        { from: 1, to: 2, label: 'GET /api/products over HTTP inside the VPC' },
        { from: 2, to: 1, label: '200 JSON', style: 'dashed' },
        { from: 1, to: 0, label: '200 JSON (encrypted)', style: 'dashed' }
      ] },
    `In the ClientHello the client also sends **SNI** (server name indication), the host name it wants, which lets one listener hold several certificates (by default 25 besides the default one) and pick the right one before any HTTP is sent. The **key exchange** gives both sides the same fresh session keys without ever sending them: x25519 elliptic-curve Diffie-Hellman, or the hybrid **X25519MLKEM768**, which adds ML-KEM, a post-quantum algorithm, so that traffic recorded today cannot be decrypted by a future quantum computer. Because the keys are thrown away after the session, a recording stays safe even if the certificate's private key leaks later (forward secrecy). The hybrid groups need TLS 1.3. TLS 1.2 takes two round trips and names its key exchange inside the cipher suite, as in ECDHE-RSA-AES128-GCM-SHA256.

### Certificates from ACM, validated through DNS
{{term:AWS Certificate Manager}} (ACM) issues public certificates at no charge for use with integrated services such as load balancers, CloudFront and API Gateway. The private key never leaves AWS, and ACM renews the certificate by itself. First ACM needs proof that you control the domain. With **DNS validation** it gives you a CNAME record (a random name under kiranaloop.example pointing at a name under acm-validations.aws); you create it in the public hosted zone, ACM finds it in public DNS and issues the certificate. Leave the record in place: ACM checks it again at every renewal, and ACM public certificates are now valid for only 198 days, so renewals come round often. Renewal starts 45 days before expiry and happens only while the certificate is in use by an AWS service, such as a listener or a distribution. Email validation needs a person to approve every renewal, and HTTP validation exists only for certificates used with CloudFront.

Two rules catch people. A certificate lives in one Region, so kl-alb in ap-south-1 needs a certificate requested in ap-south-1, while CloudFront always uses certificates from us-east-1 ({{lesson:m04-l3}}). And if the zone has CAA records, one must allow \`amazon.com\`, or the certificate is never issued.

### TLS termination, security policies and the redirect
{{term:TLS termination}} means the load balancer ends the TLS session: it decrypts the request, applies its rules and sends it on. kl-alb forwards to its targets over plain HTTP inside the VPC and adds headers that tell the application what happened: \`X-Forwarded-Proto: https\`, \`X-Forwarded-Port\` and \`X-Forwarded-For\` (the client's address). If a policy demands encryption all the way, use an HTTPS target group: the ALB opens a second TLS session to each target and accepts any certificate there, even a self-signed one. An NLB can do either: a TLS listener terminates, while a TCP listener on 443 passes the encrypted bytes to targets that hold the certificate themselves.

The listener's **security policy** decides which TLS versions, cipher suites and key exchange groups it accepts. AWS recommends \`ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09\`: TLS 1.3 and 1.2 with strong ciphers only, plus hybrid post-quantum key exchange for clients that support it. It is the console's default, but the CLI, CloudFormation and the CDK still default to \`ELBSecurityPolicy-2016-08\`, which accepts TLS 1.0, so always set the policy explicitly. A TLS 1.3-only policy (\`ELBSecurityPolicy-TLS13-1-3-2021-06\`) refuses older clients outright; before tightening, count who would be cut off in the \`ssl_protocol\` field of the access logs, as the second example does.

Finally, the HTTP:80 listener does one thing: a 301 redirect to HTTPS:443 that keeps the host, path and query. A store owner who types kiranaloop.example reaches the secure site, and nothing is ever served in clear text.`
  ],
  examples: [
    {
      title: "Build kl-alb's HTTPS front door",
      intro: `Against AWS Emulator, which implements Elastic Load Balancing with a working data plane (listeners, rules, redirects and Lambda targets really answer requests) and ACM certificates that become ISSUED once their DNS validation record exists in the Route 53 zone. A hidden setup step has created what lesson 3.2 taught: kl-vpc with two public subnets, the security group kl-alb-sg, the public hosted zone kiranaloop.example, and kl-catalogue-fn, a small Lambda function that returns JSON (Lambda itself is module 8). A Lambda target keeps the example cheap and fast; with instances the commands are the same apart from the target type.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# Look up what the base stack created, the way a deployment script would
SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-public-1a,kl-public-1b \\
  --query 'Subnets[].SubnetId' --output text)
SG_ID=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-alb-sg \\
  --query 'SecurityGroups[0].GroupId' --output text)
VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
ZONE_ID=$(aws route53 list-hosted-zones-by-name --dns-name kiranaloop.example \\
  --query 'HostedZones[0].Id' --output text)
FN_ARN=$(aws lambda get-function --function-name kl-catalogue-fn --query Configuration.FunctionArn --output text)

# 1. The load balancer: internet-facing, with a node in each of the two public subnets
LB_ARN=$(aws elbv2 create-load-balancer --name kl-alb --type application --scheme internet-facing \\
  --subnets $SUBNETS --security-groups "$SG_ID" --query 'LoadBalancers[0].LoadBalancerArn' --output text)
aws elbv2 describe-load-balancers --load-balancer-arns "$LB_ARN" \\
  --query 'LoadBalancers[0].[State.Code,Scheme,DNSName]' --output text

# 2. kl-catalogue-tg with the Lambda function as its target; the ALB needs permission to invoke it
TG_ARN=$(aws elbv2 create-target-group --name kl-catalogue-tg --target-type lambda \\
  --query 'TargetGroups[0].TargetGroupArn' --output text)
aws lambda add-permission --function-name kl-catalogue-fn --statement-id alb-invoke \\
  --action lambda:InvokeFunction --principal elasticloadbalancing.amazonaws.com \\
  --source-arn "$TG_ARN" > /dev/null
aws elbv2 register-targets --target-group-arn "$TG_ARN" --targets Id="$FN_ARN"
aws elbv2 describe-target-health --target-group-arn "$TG_ARN" \\
  --query 'TargetHealthDescriptions[].[TargetHealth.State,TargetHealth.Reason]' --output text

#    For instance targets you tune the health check and the deregistration delay
ORDERS_TG=$(aws elbv2 create-target-group --name kl-orders-tg --target-type instance \\
  --protocol HTTP --port 8080 --vpc-id "$VPC_ID" --health-check-path /health \\
  --health-check-interval-seconds 10 --healthy-threshold-count 2 --unhealthy-threshold-count 2 \\
  --matcher HttpCode=200 --query 'TargetGroups[0].TargetGroupArn' --output text)
aws elbv2 modify-target-group-attributes --target-group-arn "$ORDERS_TG" \\
  --attributes Key=deregistration_delay.timeout_seconds,Value=30 \\
  --query "Attributes[?Key=='deregistration_delay.timeout_seconds' || Key=='stickiness.enabled'].[Key,Value]" --output text
aws elbv2 describe-target-groups --target-group-arns "$ORDERS_TG" \\
  --query 'TargetGroups[0].[HealthCheckPath,HealthCheckIntervalSeconds,HealthCheckTimeoutSeconds,HealthyThresholdCount,UnhealthyThresholdCount,Matcher.HttpCode]' --output text

# 3. A public certificate for the apex and one level of subdomains, validated through DNS
CERT_ARN=$(aws acm request-certificate --domain-name kiranaloop.example \\
  --subject-alternative-names '*.kiranaloop.example' --validation-method DNS \\
  --query CertificateArn --output text)
sleep 2   # ACM needs a moment to generate the validation record
aws acm describe-certificate --certificate-arn "$CERT_ARN" \\
  --query 'Certificate.DomainValidationOptions[0].ResourceRecord' > validation.json
cat validation.json
jq '{Changes: [{Action: "UPSERT", ResourceRecordSet: {Name: .Name, Type: .Type, TTL: 300, ResourceRecords: [{Value: .Value}]}}]}' \\
  validation.json > validation-change.json
aws route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" \\
  --change-batch file://validation-change.json --query ChangeInfo.Status --output text
for i in $(seq 1 60); do
  [ "$(aws acm describe-certificate --certificate-arn "$CERT_ARN" --query Certificate.Status --output text)" = ISSUED ] && break
  sleep 5
done
aws acm describe-certificate --certificate-arn "$CERT_ARN" \\
  --query "Certificate.[Status,Type,KeyAlgorithm,join(', ', SubjectAlternativeNames)]" --output text

# 4. The HTTPS listener: the certificate, an explicit security policy, and a JSON 404 as the
#    default action; then rule 10 sends /api/* to kl-catalogue-tg
L443=$(aws elbv2 create-listener --load-balancer-arn "$LB_ARN" --protocol HTTPS --port 443 \\
  --certificates CertificateArn="$CERT_ARN" --ssl-policy ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09 \\
  --default-actions '[{"Type": "fixed-response", "FixedResponseConfig": {"StatusCode": "404", "ContentType": "application/json", "MessageBody": "{\\"error\\": \\"no rule matched\\"}"}}]' \\
  --query 'Listeners[0].ListenerArn' --output text)
aws elbv2 create-rule --listener-arn "$L443" --priority 10 \\
  --conditions '[{"Field": "path-pattern", "PathPatternConfig": {"Values": ["/api/*"]}}]' \\
  --actions Type=forward,TargetGroupArn="$TG_ARN" --query 'Rules[0].[Priority,Actions[0].Type]' --output text

# 5. The HTTP listener, whose only job is the permanent redirect to HTTPS
aws elbv2 create-listener --load-balancer-arn "$LB_ARN" --protocol HTTP --port 80 \\
  --default-actions '[{"Type": "redirect", "RedirectConfig": {"Protocol": "HTTPS", "Port": "443", "StatusCode": "HTTP_301"}}]' \\
  --query 'Listeners[0].[Protocol,Port,DefaultActions[0].Type]' --output text
aws elbv2 describe-listeners --load-balancer-arn "$LB_ARN" --query 'Listeners[].[Protocol,Port,SslPolicy]' --output text
aws elbv2 describe-rules --listener-arn "$L443" \\
  --query "Rules[].[Priority,Actions[0].Type,Conditions[0].PathPatternConfig.Values[0] || 'anything else']" --output text`,
          run: { id: 'm04-l2-alb', env: 'emulator', transcript: true, timeout: 300, setup: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc}]' --query Vpc.VpcId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-public-1a}]' > /dev/null
aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.1.0/24 --availability-zone ap-south-1b --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-public-1b}]' > /dev/null
aws ec2 create-security-group --group-name kl-alb-sg --description "kl-alb: 80 and 443 from the internet" --vpc-id "$VPC_ID" > /dev/null
aws route53 create-hosted-zone --name kiranaloop.example --caller-reference "kl-zone-$(date +%s)" > /dev/null
cat > app.py <<'EOF'
import json

def handler(event, context):
    headers = event.get("headers") or {}
    query = event.get("queryStringParameters") or {}
    return {
        "statusCode": 200,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps({
            "sku": "PR-ATTA-5KG",
            "store": query.get("store"),
            "seenByTarget": {k: headers.get(k) for k in ("x-forwarded-proto", "x-forwarded-port", "x-forwarded-for")},
        }),
    }
EOF
python3 -c "import zipfile; z = zipfile.ZipFile('fn.zip', 'w'); z.write('app.py'); z.close()"
ROLE_ARN=$(aws iam create-role --role-name kl-catalogue-fn-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws lambda create-function --function-name kl-catalogue-fn --runtime python3.12 --handler app.handler --role "$ROLE_ARN" --zip-file fileb://fn.zip > /dev/null
aws lambda wait function-active-v2 --function-name kl-catalogue-fn` } }
      ],
      after: `What to notice:

1. **The load balancer** is active and internet-facing. AWS Emulator publishes it on a local address and port; in AWS the DNS name looks like \`kl-alb-1234567890.ap-south-1.elb.amazonaws.com\` and resolves to one address per AZ node, which is why Route 53 points at it with an alias record.
2. **Target health.** The Lambda target is \`unused\` with the reason \`Target.NotInUse\`: no listener rule forwards to kl-catalogue-tg yet, so the load balancer neither sends it requests nor checks it. That reason code is the first thing to look for when a new target group gets no traffic. (Once rule 10 uses it, a Lambda target reports \`unavailable\` with \`Target.HealthCheckDisabled\`, because health checks are off by default for Lambda targets and the ALB invokes the function anyway.) The instance target group kl-orders-tg shows the settings you tune: \`/health\` every 10 seconds, a 5-second timeout, 2 successes to become healthy, 2 failures to become unhealthy, only 200 counts as success, stickiness off, and a 30-second deregistration delay instead of 300.
3. **DNS validation.** \`describe-certificate\` returns a CNAME: a random label under kiranaloop.example pointing at a name under acm-validations.aws. The apex and the wildcard share that same record, so one CNAME validates both. Once the record is in the zone, the status becomes ISSUED (seconds in the emulator, usually minutes in AWS) and the certificate covers both names.
4. **Listeners and rules.** Port 443 carries the explicit policy \`ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09\`; port 80 has no policy because it never speaks TLS. The rules list shows rule 10 forwarding \`/api/*\` and the default action answering everything else.

Nothing has answered a request yet. The next example sends real ones.`
    },
    {
      title: 'Watch TLS termination, then check who a stricter policy would cut off',
      intro: `The first tab continues against the same emulator: \`curl\` sends real requests to kl-alb, using \`--resolve\` so that the names www.kiranaloop.example and api.v2.kiranaloop.example reach the emulator's address (the domain is fictional, so there is no public DNS for it). The second tab is a local Python script over labelled sample access-log lines, the evidence you collect before tightening a TLS policy.`,
      tabs: [
        { label: 'curl through kl-alb', lang: 'bash', code: `LB_ARN=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].LoadBalancerArn' --output text)
ALB=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].DNSName' --output text)
PORT=\${ALB#*:}
CERT_ARN=$(aws acm list-certificates --query "CertificateSummaryList[?DomainName=='kiranaloop.example'].CertificateArn | [0]" --output text)
# Browsers and the JVM already trust Amazon's root CAs; the emulator's ACM uses its own root, so trust it explicitly
aws acm get-certificate --certificate-arn "$CERT_ARN" --query CertificateChain --output text > acm-root.pem
OPTS="--cacert acm-root.pem --resolve www.kiranaloop.example:$PORT:127.0.0.1 --resolve api.v2.kiranaloop.example:$PORT:127.0.0.1"

# 1. Plain HTTP: a 301 to HTTPS that keeps the host, path and query
curl -sS -o /dev/null -w '%{http_code} -> %{redirect_url}\\n' $OPTS "http://www.kiranaloop.example:$PORT/api/products?store=ST-PUN-0042"

# 2. HTTPS: the negotiated version, cipher and key exchange group, the certificate checks, the reply
curl -sS -v -o reply.json $OPTS "https://www.kiranaloop.example:$PORT/api/products?store=ST-PUN-0042" 2>&1 \\
  | grep -E 'SSL connection|subject:|issuer:|subjectAltName|< HTTP'
jq -c . reply.json

# 3. A client that stops at TLS 1.2 is accepted by this policy (TLS 1.2 names the key exchange in the cipher)
curl -sS -v --tls-max 1.2 -o /dev/null $OPTS "https://www.kiranaloop.example:$PORT/api/products" 2>&1 | grep 'SSL connection'

# 4. A name the certificate does not cover: the wildcard matches exactly one label
curl -sS -o /dev/null $OPTS "https://api.v2.kiranaloop.example:$PORT/api/products" || echo "curl exit code $?"

# 5. Tighten the listener to TLS 1.3 only: the TLS 1.2 client is now refused during the handshake
L443=$(aws elbv2 describe-listeners --load-balancer-arn "$LB_ARN" --query "Listeners[?to_string(Port)=='443'].ListenerArn" --output text)
aws elbv2 modify-listener --listener-arn "$L443" --ssl-policy ELBSecurityPolicy-TLS13-1-3-2021-06 --query 'Listeners[0].SslPolicy' --output text
curl -sS --tls-max 1.2 -o /dev/null $OPTS "https://www.kiranaloop.example:$PORT/api/products" || echo "curl exit code $?"
curl -sS -o /dev/null -w 'TLS 1.3 client: HTTP %{http_code}\\n' $OPTS "https://www.kiranaloop.example:$PORT/api/products"
# Put the recommended policy back
aws elbv2 modify-listener --listener-arn "$L443" --ssl-policy ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09 --query 'Listeners[0].SslPolicy' --output text`,
          run: { id: 'm04-l2-tls', env: 'emulator', transcript: true } },
        { label: 'Python: TLS versions in access logs', lang: 'python', code: `# Before moving kl-alb to a TLS 1.3-only policy, count who still connects with TLS 1.2.
# The lines below are labelled samples in the documented ALB access-log format, not real
# KiranaLoop traffic. In production you read the gzip files the ALB writes to S3 every 5 minutes.
import shlex
from collections import Counter, defaultdict
from urllib.parse import parse_qs, urlsplit

ARN = "arn:aws:elasticloadbalancing:ap-south-1:111122223333:targetgroup"
CERT = "arn:aws:acm:ap-south-1:111122223333:certificate/0b1c2d3e-1111-2222-3333-444455556666"
SAMPLE_LOG = f"""
h2 2026-12-22T04:31:07.112233Z app/kl-alb/50dc6c495c0c9188 198.51.100.18:53122 10.20.10.15:8080 0.001 0.038 0.000 200 200 412 1880 "GET https://www.kiranaloop.example:443/api/products?store=ST-PUN-0042 HTTP/2.0" "KiranaLoop/3.4 (Android 14)" TLS_AES_128_GCM_SHA256 TLSv1.3 {ARN}/kl-catalogue-tg/73e2d6bc24d8a067 "Root=1-6767a1cb-0a1b2c3d4e5f60718293a4b5" "www.kiranaloop.example" "{CERT}" 10 2026-12-22T04:31:07.073000Z "forward" "-" "-" "10.20.10.15:8080" "200" "-" "-" TID_a1b2c3d4e5f60718
h2 2026-12-22T04:31:09.404512Z app/kl-alb/50dc6c495c0c9188 198.51.100.77:61544 10.20.11.21:8080 0.000 0.052 0.000 200 200 388 2410 "GET https://www.kiranaloop.example:443/api/products?store=ST-BLR-0019 HTTP/2.0" "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0" TLS_AES_256_GCM_SHA384 TLSv1.3 {ARN}/kl-catalogue-tg/73e2d6bc24d8a067 "Root=1-6767a1cd-1b2c3d4e5f60718293a4b5c6" "www.kiranaloop.example" "{CERT}" 10 2026-12-22T04:31:09.351000Z "forward" "-" "-" "10.20.11.21:8080" "200" "-" "-" TID_b2c3d4e5f6071829
https 2026-12-22T04:31:12.918004Z app/kl-alb/50dc6c495c0c9188 192.0.2.140:40112 10.20.10.15:8080 0.001 0.061 0.000 201 201 905 342 "POST https://www.kiranaloop.example:443/api/orders?store=ST-HYD-0311 HTTP/1.1" "KiranaLoop/2.9 (Android 7.1.2)" ECDHE-RSA-AES128-GCM-SHA256 TLSv1.2 {ARN}/kl-orders-tg/0f1e2d3c4b5a6978 "Root=1-6767a1d0-2c3d4e5f60718293a4b5c6d7" "www.kiranaloop.example" "{CERT}" 5 2026-12-22T04:31:12.850000Z "forward" "-" "-" "10.20.10.15:8080" "201" "-" "-" TID_c3d4e5f607182930
https 2026-12-22T04:31:15.004417Z app/kl-alb/50dc6c495c0c9188 192.0.2.140:40118 10.20.11.21:8080 0.000 0.044 0.000 200 200 297 1795 "GET https://www.kiranaloop.example:443/api/products?store=ST-HYD-0311 HTTP/1.1" "KiranaLoop/2.9 (Android 7.1.2)" ECDHE-RSA-AES128-GCM-SHA256 TLSv1.2 {ARN}/kl-catalogue-tg/73e2d6bc24d8a067 "Root=1-6767a1d3-3d4e5f60718293a4b5c6d7e8" "www.kiranaloop.example" "{CERT}" 10 2026-12-22T04:31:14.960000Z "forward" "-" "-" "10.20.11.21:8080" "200" "-" "-" TID_d4e5f60718293a41
https 2026-12-22T04:31:18.250981Z app/kl-alb/50dc6c495c0c9188 203.0.113.45:52210 10.20.10.15:8080 0.001 0.087 0.000 200 200 1210 655 "POST https://api.kiranaloop.example:443/api/orders?distributor=DS-HYD-0007 HTTP/1.1" "Apache-HttpClient/4.5.14 (Java/1.8.0_202)" ECDHE-RSA-AES256-GCM-SHA384 TLSv1.2 {ARN}/kl-orders-tg/0f1e2d3c4b5a6978 "Root=1-6767a1d6-4e5f60718293a4b5c6d7e8f9" "api.kiranaloop.example" "{CERT}" 5 2026-12-22T04:31:18.160000Z "forward" "-" "-" "10.20.10.15:8080" "200" "-" "-" TID_e5f60718293a4b52
h2 2026-12-22T04:31:20.661208Z app/kl-alb/50dc6c495c0c9188 198.51.100.18:53130 10.20.11.21:8080 0.001 0.049 0.000 201 201 874 351 "POST https://www.kiranaloop.example:443/api/orders?store=ST-PUN-0042 HTTP/2.0" "KiranaLoop/3.4 (Android 14)" TLS_AES_128_GCM_SHA256 TLSv1.3 {ARN}/kl-orders-tg/0f1e2d3c4b5a6978 "Root=1-6767a1d8-5f60718293a4b5c6d7e8f90a" "www.kiranaloop.example" "{CERT}" 5 2026-12-22T04:31:20.600000Z "forward" "-" "-" "10.20.11.21:8080" "201" "-" "-" TID_f60718293a4b5c63
h2 2026-12-22T04:31:23.090375Z app/kl-alb/50dc6c495c0c9188 198.51.100.203:49822 10.20.10.15:8080 0.000 0.041 0.000 200 200 401 1902 "GET https://www.kiranaloop.example:443/api/products?store=ST-HYD-0107 HTTP/2.0" "KiranaLoop/3.4 (Android 13)" TLS_AES_128_GCM_SHA256 TLSv1.3 {ARN}/kl-catalogue-tg/73e2d6bc24d8a067 "Root=1-6767a1db-60718293a4b5c6d7e8f90a1b" "www.kiranaloop.example" "{CERT}" 10 2026-12-22T04:31:23.040000Z "forward" "-" "-" "10.20.10.15:8080" "200" "-" "-" TID_0718293a4b5c6d74
h2 2026-12-22T04:31:26.517640Z app/kl-alb/50dc6c495c0c9188 198.51.100.77:61560 10.20.11.21:8080 0.001 0.036 0.000 200 200 392 2388 "GET https://www.kiranaloop.example:443/api/products?store=ST-BLR-0019 HTTP/2.0" "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0" TLS_AES_256_GCM_SHA384 TLSv1.3 {ARN}/kl-catalogue-tg/73e2d6bc24d8a067 "Root=1-6767a1de-718293a4b5c6d7e8f90a1b2c" "www.kiranaloop.example" "{CERT}" 10 2026-12-22T04:31:26.470000Z "forward" "-" "-" "10.20.11.21:8080" "200" "-" "-" TID_18293a4b5c6d7e85
"""

by_version = Counter()
legacy = defaultdict(list)                   # user agent -> callers still on TLS 1.2
for line in SAMPLE_LOG.strip().splitlines():
    f = shlex.split(line)                    # respects the quoted fields
    method, url, http_version = f[12].split(" ")
    user_agent, cipher, tls_version = f[13], f[14], f[15]
    by_version[tls_version] += 1
    if tls_version != "TLSv1.3":
        query = parse_qs(urlsplit(url).query)
        legacy[(user_agent, cipher)] += query.get("store", []) + query.get("distributor", [])

total = sum(by_version.values())
print("Requests by TLS version")
for version, n in by_version.most_common():
    print(f"  {version}  {n} of {total} ({100 * n / total:.0f}%)")
print()
print("Still on TLS 1.2, so a TLS 1.3-only policy would refuse them:")
for (agent, cipher), callers in legacy.items():
    print(f"  {agent:42} {cipher:28} {len(callers)} request(s) from {', '.join(sorted(set(callers)))}")`, run: { id: 'm04-l2-logs', env: 'python' } }
      ],
      after: `The curl tab shows each layer doing its job:

1. **Redirect.** Plain HTTP gets a 301 whose Location keeps the host, path and query, so bookmarks keep working after the move to HTTPS.
2. **Termination.** The handshake used TLS 1.3 with TLS_AES_128_GCM_SHA256, and the connection then carried HTTP/2. The certificate's subject is kiranaloop.example, its issuer is CN=Amazon (the emulator's stand-in for Amazon's CAs), and curl reports that www.kiranaloop.example matched the SAN \`*.kiranaloop.example\`. The JSON came from the Lambda target, which received an ordinary event with \`x-forwarded-proto: https\` and \`x-forwarded-port: 443\`: the encryption ended at the listener. The key exchange group shows as x25519 because AWS Emulator implements only classical groups; against a real ALB with this policy, the same curl (built on OpenSSL 3.5, which offers X25519MLKEM768 first) would negotiate the hybrid post-quantum group. The emulator also issues certificates valid for about 13 months, while real ACM public certificates last 198 days.
3. **TLS 1.2 still works** under the Res-PQ policy, with an ECDHE cipher whose name carries the key exchange.
4. **Wrong name.** api.v2.kiranaloop.example is two labels below the domain, so the wildcard does not cover it and curl refuses the connection (exit code 60). A Java client fails the same way with \`No subject alternative DNS name matching api.v2.kiranaloop.example found\`.
5. **Policy enforcement.** With \`ELBSecurityPolicy-TLS13-1-3-2021-06\` the TLS 1.2 client gets a \`protocol version\` alert and exit code 35, while the TLS 1.3 client still gets HTTP 200.

The Python tab is the check you run before step 5 in production. Three of eight sample requests still use TLS 1.2: old store handsets on app version 2.9 and a distributor's integration on Java 8u202, which predates TLS 1.3 support in Java 8. Switching policy today would break their ordering. Keep the Res-PQ policy, ask those callers to upgrade, and watch the share fall in the logs before tightening.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `kl-alb's HTTPS listener has these rules:

| Priority | Condition | Action |
| --- | --- | --- |
| 10 | path \`/api/*\` | forward to kl-catalogue-tg |
| 20 | path \`/api/orders/*\` | forward to kl-orders-tg |
| default | none | fixed-response 404 |

A store app sends \`POST /api/orders/ORD-2026-000187\`. Which target group receives it?`, options: [
      { text: 'kl-catalogue-tg', correct: true, why: 'Rules are evaluated from the lowest priority number, and the first match wins. /api/* matches first, so the orders rule never sees the request. Give the more specific rule the lower number, for example 5.' },
      { text: 'kl-orders-tg, because its pattern is more specific', correct: false, why: 'The ALB does not look for the most specific pattern. It takes the first matching rule in priority order.' },
      { text: 'Neither: the default action returns 404', correct: false, why: 'The default action runs only when no rule matches; here two rules match.' }
    ] },
    { type: 'widget', widget: 'vpc-trace', preset: 'sg-healthcheck-block', prompt: `Every target in kl-catalogue-tg is unhealthy, yet the catalogue service answers when you call it on the instance itself. Trace the health check from kl-alb to the app on port 8080. Where does it stop, and which single rule fixes it?`, model: `It stops at the app's security group: nothing allows inbound TCP 8080 from the load balancer. Add an inbound rule for TCP 8080 whose source is the security group kl-alb-sg (a group reference, not a CIDR), so that every ALB node, whatever its address, can reach the target. The health checks then pass after the healthy threshold is reached.` },
    { type: 'fill', prompt: `To redirect HTTP to HTTPS, the listener on port ___ has a default action of type ___ that returns status code ___ and keeps the host, path and query.`, answers: [['80'], ['redirect', 'a redirect'], ['301', 'HTTP_301', 'http 301']], explain: `The HTTP:80 listener exists only to send browsers to HTTPS:443. A 301 (permanent) redirect lets browsers and search engines remember the HTTPS address; the default redirect configuration keeps #{host}, #{path} and #{query}.` }
  ],
  mistakes: [
    { mistake: `Creating the HTTPS listener with the CLI, CloudFormation or the CDK and leaving out the security policy.`, fix: `Those tools default to \`ELBSecurityPolicy-2016-08\`, which still accepts TLS 1.0 and 1.1. Set \`ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09\` explicitly, and enforce it across accounts with the \`elasticloadbalancing:SecurityPolicy\` condition key in a service control policy.` },
    { mistake: `All targets show unhealthy, yet the app answers when you call it on the instance.`, fix: `The health check cannot reach it or does not like the answer: the app's security group does not allow kl-alb-sg on the health check port, the path returns a redirect or 401 instead of 200, or the app listens on 127.0.0.1 only. Read the reason code from \`describe-target-health\` (\`Target.Timeout\`, \`Target.ResponseCodeMismatch\`) before changing anything.` },
    { mistake: `The certificate stays in Pending validation for hours.`, fix: `ACM looks the CNAME up in public DNS. Usual causes: the record went into a private hosted zone, or into a zone that is not delegated; the domain was typed twice (\`_abc.kiranaloop.example.kiranaloop.example\`); or a CAA record does not allow \`amazon.com\`.` },
    { mistake: `Expecting \`*.kiranaloop.example\` to cover kiranaloop.example and api.v2.kiranaloop.example.`, fix: `A wildcard covers exactly one label. Request kiranaloop.example and *.kiranaloop.example together, and add deeper names explicitly as further SANs.` },
    { mistake: `A Spring Boot app behind the ALB builds http:// links, or loops on its own "require HTTPS" redirect.`, fix: `TLS ended at the load balancer, so the app sees plain HTTP. Make it trust the forwarded headers (\`server.forward-headers-strategy=framework\`, or \`native\` on Tomcat) and do the HTTP to HTTPS redirect only on the load balancer.` }
  ],
  production: [
    `### Running load balancers in production
- **Cost.** An ALB costs {{price:elb.alb.hour}} an hour plus {{price:elb.alb.lcu.hour}} per LCU-hour, where an LCU is the largest of four measures: new connections, active connections, processed bytes and rule evaluations. An internet-facing ALB also holds a public IPv4 address in each AZ at {{price:vpc.ipv4.hour}} each, so kl-alb in two AZs costs about {{cost:(elb.alb.hour + 2 * vpc.ipv4.hour) * 730}} a month before any traffic. An NLB is {{price:elb.nlb.hour}} an hour plus {{price:elb.nlb.lcu.hour}} per NLCU-hour. ACM public certificates for these services are free. One ALB can serve several applications through host-based rules, which saves hourly charges but shares one blast radius.
- **Security.** kl-alb-sg allows 443, and 80 for the redirect, from the internet; the targets' group allows only kl-alb-sg. Attach AWS WAF ({{lesson:m04-l5}}), drop invalid header fields (\`routing.http.drop_invalid_header_fields.enabled\`), and turn on deletion protection. For distributor systems that hold client certificates, ALB mutual TLS verifies them against a trust store.
- **Visibility.** Send access logs and connection logs to S3: access logs show status codes, target timings, the matched rule and the TLS version of every request, and connection logs add the key exchange group. Alarm on HTTPCode_ELB_5XX_Count, TargetResponseTime and UnHealthyHostCount.
- **Performance.** Cross-zone load balancing is always on for ALBs at no extra charge; on NLBs it is off by default and adds inter-AZ data charges when turned on. Keep the application's HTTP keep-alive timeout longer than the ALB idle timeout (60 seconds by default), or targets close connections the ALB is about to reuse and users see occasional 502s.`,
    { type: 'widget', widget: 'cost-estimator', preset: 'm04-edge-lab', caption: `The module lab's front door: CloudFront, kl-alb and a WAF web ACL with one rate-based rule. The ALB and its public IPv4 addresses are the parts billed every hour, so watch the "left running" figure.` }
  ],
  deeper: `### Mutual TLS on the ALB
Ordinary TLS authenticates only the server. With mutual TLS (mTLS) the client presents a certificate too. An ALB listener can verify client certificates against a trust store (a CA bundle you upload to S3) and reject the rest, or pass the certificate through in a request header for the application to check. KiranaLoop could require it for distributor systems that call the order API, instead of long-lived API keys.

### What an LCU measures
An ALB's LCU-hours are the highest of: 25 new connections a second, 3,000 active connections a minute, 1 GB an hour of processed bytes (0.4 GB for Lambda targets), and 1,000 rule evaluations a second, where the first 10 rules are free. Thousands of phones opening short TLS connections raise the new-connections dimension, which is one reason HTTP keep-alive in the app lowers the bill as well as latency.

### Why post-quantum now
A large enough quantum computer could break today's elliptic-curve key exchange, and an attacker who records encrypted traffic today could decrypt it then ("harvest now, decrypt later"). Hybrid groups such as X25519MLKEM768 combine x25519 with ML-KEM, so a session stays safe unless both are broken. Only the key exchange changes in these policies; certificates and their signatures are a separate, later migration. Clients need support too: recent browsers, OpenSSL 3.5, and the Java 25 runtime used in this course, which offers X25519MLKEM768 first by default.

### Choosing the protocol to the targets
HTTP from the ALB to targets in private subnets is common and saves CPU on the targets. HTTPS to targets adds encryption on the VPC network, which some compliance regimes require. Because the ALB does not validate target certificates, it protects against eavesdropping inside the VPC, not against a target pretending to be another. Service-to-service authentication belongs to mTLS between services or to a service mesh.`,
  interview: {
    answer: `I'd put an internet-facing ALB in two AZs, with targets in private subnets whose security group allows only the ALB's security group. I request a public ACM certificate for kiranaloop.example and *.kiranaloop.example with DNS validation, so it renews itself as long as the CNAME stays. The HTTPS listener uses that certificate and an explicit security policy, ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09, because the CLI and CDK default is the 2016 policy that still accepts TLS 1.0. Port 80 only redirects to HTTPS with a 301. Rule 10 sends /api/* to the catalogue target group, whose health check calls a shallow /health. The app trusts X-Forwarded-Proto, and access logs and WAF go on before launch.`,
    followups: [
      { q: 'When would you choose an NLB instead?', a: 'For TCP or UDP protocols that are not HTTP, when partners need fixed IP addresses to allow-list, for very high connection rates at the lowest latency, for TLS passthrough to targets, or to publish a PrivateLink endpoint service. If I need fixed addresses and HTTP routing, I put an NLB with an ALB-type target group in front of the ALB, or use Global Accelerator ({{lesson:m04-l4}}).' },
      { q: 'Do you re-encrypt between the ALB and the targets?', a: 'For most internal APIs, plain HTTP inside private subnets is acceptable and cheaper. Where compliance or a zero-trust policy requires encryption in transit everywhere, I use HTTPS target groups; the ALB accepts any certificate on the target, so a self-signed or private-CA certificate works. The cost is target CPU and certificate rotation on the instances.' }
    ]
  },
  recall: {
    line: 'Listener (protocol + port) → rules in priority order → target group with health checks → targets; TLS ends at the listener with an ACM certificate and a security policy you set yourself; port 80 only redirects.',
    cards: [
      { front: 'What does an ALB do when every target in a group is unhealthy?', back: 'It fails open and sends requests to all of them anyway. Fix the health check or the targets; do not rely on the load balancer to save you.' },
      { front: 'Default security policy for an HTTPS listener created by the CLI, CloudFormation or CDK?', back: 'ELBSecurityPolicy-2016-08 (accepts TLS 1.0). The console default and AWS recommendation is ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09. Always set it explicitly.' },
      { front: 'What is SNI used for?', back: 'The client sends the host name in its ClientHello, so the listener can choose the matching certificate from its list before any HTTP is exchanged.' },
      { front: 'Which names does *.kiranaloop.example cover?', back: 'Exactly one label: www.kiranaloop.example, api.kiranaloop.example. Not the apex kiranaloop.example and not api.v2.kiranaloop.example.' }
    ]
  },
  quick: [
    { id: 'm04-l2-q1', type: 'single', stem: 'You create kl-alb\'s HTTPS listener with `aws elbv2 create-listener` and no `--ssl-policy`. Which security policy does it get?', options: [
      { text: 'ELBSecurityPolicy-2016-08, which still accepts TLS 1.0 and 1.1', correct: true, why: 'The API, CLI, CloudFormation and CDK default is the 2016 policy. Only the console defaults to the Res-PQ policy.' },
      { text: 'ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09', correct: false, why: 'That is the console default and AWS\'s recommendation, not the API default.' },
      { text: 'ELBSecurityPolicy-TLS13-1-3-2021-06', correct: false, why: 'A TLS 1.3-only policy is never a default; it refuses TLS 1.2 clients.' },
      { text: 'None: the call fails until you choose one', correct: false, why: 'An HTTPS listener always has a policy; the API fills in its default without warning.' }
    ] },
    { id: 'm04-l2-q2', type: 'multi', stem: 'Which requirements point to a Network Load Balancer rather than an Application Load Balancer? (Choose all that apply.)', options: [
      { text: "A distributor's firewall allows only a fixed list of IP addresses", correct: true, why: 'An NLB has one static IP per AZ, or your Elastic IPs; ALB node addresses change.' },
      { text: 'Telemetry from delivery vans arrives over UDP', correct: true, why: 'ALBs speak HTTP only; NLBs forward UDP.' },
      { text: "Offering the order API to another account's VPC as a PrivateLink endpoint service", correct: true, why: 'Endpoint services for applications are fronted by an NLB.' },
      { text: 'Sending /api/* and /images/* to different target groups', correct: false, why: 'Path-based routing is a layer 7 feature of the ALB.' },
      { text: 'Signing users in with Amazon Cognito before requests reach the app', correct: false, why: 'The authenticate action exists only on ALB listener rules.' }
    ] },
    { id: 'm04-l2-q3', type: 'order', stem: 'Put the steps for getting an ACM certificate onto kl-alb in order.', items: [
      'Request a public certificate for kiranaloop.example and *.kiranaloop.example with DNS validation',
      'Read the CNAME name and value from describe-certificate',
      'Create the CNAME in the public hosted zone kiranaloop.example',
      'Wait for the certificate status to become ISSUED',
      'Create the HTTPS:443 listener with the certificate and an explicit security policy'
    ], explain: 'ACM can only issue after it finds the validation CNAME in public DNS, and a listener only accepts an issued certificate. Keep the CNAME afterwards: ACM uses it again at every renewal.' }
  ],
  refs: [
    { title: 'Security policies for your Application Load Balancer', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/describe-ssl-policies.html' },
    { title: 'Health checks for Application Load Balancer target groups', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html' },
    { title: 'DNS validation (AWS Certificate Manager User Guide)', url: 'https://docs.aws.amazon.com/acm/latest/userguide/dns-validation.html' }
  ]
}]);
