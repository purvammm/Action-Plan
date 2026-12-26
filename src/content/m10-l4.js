/* Lesson 10.4 (30 minutes): EKS on AWS, and choosing ECS or EKS. Kubernetes in two paragraphs (depth is left
   to the Docker and Kubernetes course); what EKS manages and the data plane options (managed node groups,
   Karpenter, EKS Auto Mode, Fargate); EKS Pod Identity; the cluster fee, the version lifecycle and the extended
   support charge; a decision table. The worked example creates EKS control planes and a Pod Identity association
   in AWS Emulator, which models the control plane only (no nodes, no Kubernetes API). */
COURSE.addLessons('m10', [{
  id: 'm10-l4',
  num: '10.4',
  title: 'EKS on AWS, and choosing ECS or EKS',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m10-l1', 'm10-l2', 'm02-l4'],
  exam: ['3.2', '4.2', '1.1'],
  simple: `Kubernetes is an open-source system that runs containers on a group of machines, with its own API and a very large ecosystem of tools. Amazon EKS runs the Kubernetes control plane for you and connects it to AWS networking, IAM and load balancers, while you choose how the worker machines are provided. ECS is simpler and AWS-only; EKS is worth its extra cost and effort when you really need Kubernetes.`,
  analogy: {
    text: `ECS is like KiranaLoop's own dispatch system, built around its vans and routes: quick to learn, but it exists only here. Kubernetes is a franchise system for dispatch used by thousands of companies, with standard forms that every franchise understands, many add-on suppliers, and staff who can move between franchises without retraining. EKS is AWS running the franchise head office for you; you still provide the vans, or pay AWS to provide and service them too (EKS Auto Mode).`,
    limit: `A franchise manual changes slowly, but Kubernetes releases a new minor version about every four months and EKS supports each one for a limited time, so an EKS cluster always has an upgrade coming.`
  },
  how: [
    `### Kubernetes in two paragraphs
A {{term:Kubernetes}} cluster has a **control plane** (the API server, the etcd database that stores the cluster's state, the scheduler and the controllers) and **nodes**, the machines that run your containers through an agent called the kubelet. You never start containers directly: you send the API a declaration of what should exist, usually as YAML applied with \`kubectl\`, and controllers keep reality in line with it.

The smallest unit is a **{{term:pod}}**: one or more containers that share a network address, the counterpart of an ECS task. A **Deployment** keeps a number of identical pods running and rolls out new versions, like an ECS service; a **Service** gives a set of pods one stable name and address; an **Ingress** exposes HTTP routes through a load balancer. **Namespaces** separate teams or applications, and every pod runs as a **service account**. Writing manifests, Helm charts and operating clusters belongs to the Docker and Kubernetes course; this lesson is about what AWS adds.

### What EKS manages, and what you still choose
**{{term:Amazon EKS}}** gives every cluster its own control plane: at least two API server instances and three etcd instances spread over three Availability Zones, patched and replaced by AWS, with a private or public API endpoint in your VPC. Pods get IP addresses from your VPC subnets through the Amazon VPC CNI plug-in, much like \`awsvpc\` tasks. What you choose is the **data plane**, the nodes:`,
    { type: 'table', caption: 'Ways to provide nodes for an EKS cluster', head: ['Option', 'Who runs the nodes', 'Notes'], rows: [
      ['**{{term:EKS Auto Mode}}**', 'AWS, in your account: Bottlerocket nodes, no SSH, replaced after at most 21 days', 'Scaling (built on Karpenter), load balancers, block storage, Pod networking and the Pod Identity Agent are built in; a fee per instance-hour on top of EC2, for example {{price:eks.automode.m8g.large.hour}} for an m8g.large'],
      ['**{{term:Managed node group}}s**', 'An EC2 Auto Scaling group that EKS creates and drains for you', 'EKS publishes patched AMIs, but you start the node update; On-Demand or Spot; no extra fee'],
      ['**Karpenter** on your own nodes', 'You install and run the open-source autoscaler', 'Watches for pods that cannot be scheduled and launches right-sized EC2 instances directly, then consolidates them; the engine inside Auto Mode'],
      ['**Fargate for EKS**', 'AWS: one pod per isolated environment, like ECS on Fargate', 'No DaemonSets and no Pod Identity; billed per vCPU and GB like ECS tasks'],
      ['Self-managed nodes', 'You: AMI, bootstrap, scaling, upgrades', 'Full control, full responsibility']
    ] },
    `### Pod Identity: an IAM role for a service account
Pods need AWS credentials as ECS tasks do, and the answer is the same idea: no access keys, short-lived role credentials. With **{{term:EKS Pod Identity}}** you create an **association** between an IAM role and a Kubernetes service account in a namespace (here \`kl-catalogue\` in \`catalogue\`). The role trusts \`pods.eks.amazonaws.com\` with \`sts:AssumeRole\` and \`sts:TagSession\`. The Pod Identity Agent on each node (built into Auto Mode) hands the credentials to the pod, and the AWS SDK for Java finds them through its default chain ({{lesson:m02-l4}}). Only pods that use that service account get the role. The older method, IAM roles for service accounts (IRSA), needs an OIDC provider per cluster and is still common in existing clusters.

### What EKS costs, and the extended-support trap
Every cluster pays a fee for each hour it exists, with or without nodes: {{price:eks.cluster.hour}}, so {{cost:eks.cluster.hour * 730}} a month. Kubernetes releases a minor version about every four months, and EKS supports each version for **14 months of standard support**, then **12 months of extended support** at {{price:eks.cluster.extended.hour}}, six times as much ({{cost:eks.cluster.extended.hour * 730}} a month). Extended support is **on by default**: a cluster nobody upgrades moves into it silently, and when extended support ends, EKS upgrades the control plane itself (not the nodes). On 26 December 2026, versions 1.37, 1.36 and 1.35 are in standard support, and 1.34 (since 2 December 2026), 1.33 and 1.32 are in extended support. Setting the cluster's upgrade policy to \`STANDARD\` refuses the extra charge: the control plane is upgraded automatically when standard support ends instead.

On top of the fee come the nodes (EC2 or Fargate, plus the Auto Mode fee), load balancers, NAT gateways or endpoints, and logs. ECS has no cluster fee at all.

### Choosing ECS or EKS`,
    { type: 'table', caption: 'ECS on Fargate or EKS', head: ['Question', 'ECS (on Fargate)', 'EKS'], rows: [
      ['What the team must learn and run', 'AWS concepts only: task definitions and services; nothing to upgrade but your images', 'The Kubernetes API, manifests, Helm, controllers and add-ons; a cluster upgrade at least once a year'],
      ['Fixed cost', 'None for ECS itself', '{{price:eks.cluster.hour}} per cluster, {{price:eks.cluster.extended.hour}} in extended support'],
      ['AWS integration', 'Built in: task roles, ALB target groups, Cloud Map, CloudWatch Logs', 'Through add-ons (VPC CNI, AWS Load Balancer Controller, Pod Identity Agent), or built into Auto Mode'],
      ['Portability', 'AWS only', 'The same manifests run on any conformant Kubernetes, in other clouds or on premises'],
      ['Ecosystem', 'AWS services and partners', 'Operators, service meshes, GitOps tools such as Argo CD, batch and ML schedulers'],
      ['Fits', 'Small and medium teams that run their services on AWS', 'Teams that already know Kubernetes, need portability or Kubernetes-native tools, or run a shared platform for many teams']
    ] },
    `For KiranaLoop, five engineers who deploy only to AWS and have never run Kubernetes, ECS on Fargate wins: fewer moving parts, no cluster fee, no yearly upgrade project.`
  ],
  examples: [
    {
      title: 'Two EKS control planes, their support tiers and a Pod Identity association',
      intro: `AWS Emulator models the EKS control plane API only: it creates clusters and associations, but there are no nodes and no Kubernetes API to send manifests to. That is enough to see the support tiers and the role rules. The hidden setup created the private subnets \`kl-private-1a\` and \`kl-private-1b\`. Predict: which support tier does a cluster get when you do not say?`,
      tabs: [
        { label: 'trust-eks.json', lang: 'json', file: 'trust-eks.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "eks.amazonaws.com" },
      "Action": ["sts:AssumeRole", "sts:TagSession"]
    }
  ]
}` },
        { label: 'trust-pods.json', lang: 'json', file: 'trust-pods.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "pods.eks.amazonaws.com" },
      "Action": ["sts:AssumeRole", "sts:TagSession"],
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/kubernetes-namespace": "catalogue",
          "aws:RequestTag/kubernetes-service-account": "kl-catalogue"
        }
      }
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-private-1a,kl-private-1b \\
  --query 'Subnets[].SubnetId' --output text | tr '\\t' ',')

# 1. The Kubernetes versions EKS offers today, and their support tier
aws eks describe-cluster-versions --query 'clusterVersions[].[clusterVersion,status]' --output text

# 2. A role for the control plane and a role for the catalogue pods
CLUSTER_ROLE=$(aws iam create-role --role-name kl-eks-cluster-role \\
  --assume-role-policy-document file://trust-eks.json --query Role.Arn --output text)
aws iam attach-role-policy --role-name kl-eks-cluster-role \\
  --policy-arn arn:aws:iam::aws:policy/AmazonEKSClusterPolicy
POD_ROLE=$(aws iam create-role --role-name kl-catalogue-pod-role \\
  --assume-role-policy-document file://trust-pods.json --query Role.Arn --output text)

# 3. Version 1.34 with no upgrade policy given
aws eks create-cluster --name kl-eks-old --kubernetes-version 1.34 --role-arn "$CLUSTER_ROLE" \\
  --resources-vpc-config "subnetIds=$SUBNETS,endpointPublicAccess=false,endpointPrivateAccess=true" \\
  --query 'cluster.[name,version,status,upgradePolicy.supportType]' --output text

# 4. Version 1.37 with standard support only, a private API endpoint and tags
aws eks create-cluster --name kl-eks --kubernetes-version 1.37 --role-arn "$CLUSTER_ROLE" \\
  --resources-vpc-config "subnetIds=$SUBNETS,endpointPublicAccess=false,endpointPrivateAccess=true" \\
  --upgrade-policy supportType=STANDARD --tags project=kiranaloop,owner=purvam \\
  --query 'cluster.[name,version,status,upgradePolicy.supportType]' --output text
aws eks wait cluster-active --name kl-eks
aws eks describe-cluster --name kl-eks \\
  --query 'cluster.[status,version,upgradePolicy.supportType,resourcesVpcConfig.endpointPublicAccess]' --output text

# 5. A version past the end of extended support cannot be created at all
aws eks create-cluster --name kl-eks-ancient --kubernetes-version 1.31 --role-arn "$CLUSTER_ROLE" \\
  --resources-vpc-config "subnetIds=$SUBNETS" --query cluster.status --output text

# 6. Pod Identity: the role only works with its trust in pods.eks.amazonaws.com
aws eks create-pod-identity-association --cluster-name kl-eks --namespace catalogue \\
  --service-account kl-catalogue --role-arn "$CLUSTER_ROLE" --query association.associationId --output text
aws eks create-pod-identity-association --cluster-name kl-eks --namespace catalogue \\
  --service-account kl-catalogue --role-arn "$POD_ROLE" \\
  --query 'association.[namespace,serviceAccount,roleArn]' --output text

# 7. Clean up: a control plane is billed for every hour it exists, nodes or not
ASSOC=$(aws eks list-pod-identity-associations --cluster-name kl-eks --query 'associations[0].associationId' --output text)
aws eks delete-pod-identity-association --cluster-name kl-eks --association-id "$ASSOC" \\
  --query association.serviceAccount --output text
for c in kl-eks-old kl-eks; do aws eks delete-cluster --name $c --query 'cluster.[name,status]' --output text; done`, run: { id: 'm10-l4-eks', env: 'emulator', transcript: true, timeout: 300, setup: `tag() { echo "ResourceType=$1,Tags=[{Key=Name,Value=$2},{Key=project,Value=kiranaloop},{Key=lab,Value=m10},{Key=owner,Value=purvam}]"; }
VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(tag vpc kl-vpc)" --query Vpc.VpcId --output text)
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --tag-specifications "$(tag subnet kl-private-1a)" > /dev/null
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --tag-specifications "$(tag subnet kl-private-1b)" > /dev/null` } }
      ],
      after: `What to notice:

- **No upgrade policy means \`EXTENDED\`.** \`kl-eks-old\` on 1.34 is billed at the extended-support rate from its first hour: {{cost:eks.cluster.extended.hour * 730}} a month, against {{cost:eks.cluster.hour * 730}} for \`kl-eks\` on 1.37 with \`STANDARD\`. Over a year that difference is {{cost:(eks.cluster.extended.hour - eks.cluster.hour) * 730 * 12}} for one idle control plane.
- **Version 1.31 is gone**: its extended support ended in November 2026, so EKS refuses to create it. Existing clusters on a version that leaves extended support are upgraded by EKS itself.
- **The first association was refused** because the cluster role trusts \`eks.amazonaws.com\`, not \`pods.eks.amazonaws.com\`. The pod role's trust policy also uses the session tags that Pod Identity adds, so only the service account \`kl-catalogue\` in namespace \`catalogue\` can use it.
- **Deleting** takes minutes on AWS, and the fee stops only when the cluster is gone; in your account the nodes and the load balancers the cluster created must go too.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `\`kl-eks\` was created months ago with the default upgrade policy. Write the AWS CLI command that makes it refuse extended support, so that EKS upgrades it when standard support ends instead of charging the higher rate.`, accept: ['re:^aws eks update-cluster-config --name kl-eks --upgrade-policy supportType=STANDARD$', 're:^aws eks update-cluster-config --upgrade-policy supportType=STANDARD --name kl-eks$', 're:^aws eks update-cluster-config --name kl-eks --upgrade-policy (\'|")?\\{?"?supportType"?: ?"?STANDARD"?\\}?(\'|")?$'], model: 'aws eks update-cluster-config --name kl-eks --upgrade-policy supportType=STANDARD', explain: `The upgrade policy is a cluster setting: STANDARD means no extended-support charge and an automatic control plane upgrade at the end of standard support; EXTENDED (the default) means 12 more months at the extended rate. Plan the upgrade yourself either way, including nodes and add-ons.` },
    { type: 'open', prompt: `KiranaLoop's new CTO asks whether to move the catalogue and order services from ECS to EKS "because everyone uses Kubernetes". The team is five Java engineers, everything runs on AWS in ap-south-1, nobody has run Kubernetes, and a distributor's analytics partner runs its own Kubernetes on another cloud. Write the answer you would give in a design review: your recommendation, the costs, and what would change your mind.`, checklist: [
      'Recommends staying on ECS on Fargate for now, with reasons tied to team size and skills',
      'Names the EKS costs: the cluster fee per hour (and extended support), nodes, and the upgrade work every year',
      'Explains that the partner running Kubernetes elsewhere does not require KiranaLoop to (they integrate through APIs and events)',
      'Says what would change the decision: Kubernetes skills in the team, a platform shared with other teams, portability to on-premises or another cloud, or a Kubernetes-only tool',
      'Mentions a way to reduce the risk if EKS is chosen later: EKS Auto Mode, one cluster, standard support only'
    ], model: `Stay on ECS on Fargate. Five engineers shipping Java services only to AWS get what they need from ECS (task definitions, services, safe deployments, task roles, ALB integration) with no cluster fee and nothing to upgrade but the images. EKS would add {{cost:eks.cluster.hour * 730}} a month per cluster before any nodes ({{cost:eks.cluster.extended.hour * 730}} if a version slips into extended support), a version upgrade project at least once a year, and time to learn manifests, Helm and add-ons. The partner's Kubernetes does not need to match ours: we integrate through order events and APIs. I would revisit the choice if we hired people who run Kubernetes, if several teams needed one shared platform, if workloads had to run on premises or on another cloud, or if we needed a Kubernetes-only tool; then I would start with one EKS Auto Mode cluster with the upgrade policy STANDARD.` }
  ],
  mistakes: [
    { mistake: `Leaving a cluster on an old Kubernetes version with the default upgrade policy, and discovering months later that it has been billed at {{price:eks.cluster.extended.hour}} instead of {{price:eks.cluster.hour}}.`, fix: `Upgrade at least once a year, watch the AWS Health notices that arrive before standard support ends, and set \`--upgrade-policy supportType=STANDARD\` on clusters that must not pay for extended support.` },
    { mistake: `Upgrading the control plane and forgetting the nodes and add-ons; managed node groups and self-managed nodes are not upgraded with it.`, fix: `Treat an upgrade as a project: check EKS upgrade insights, upgrade the control plane, then the add-ons (VPC CNI, CoreDNS, kube-proxy) and the node groups, one minor version at a time. Auto Mode upgrades its own nodes.` },
    { mistake: `Giving the node's instance role the application's permissions, so every pod on the node can use them.`, fix: `Use Pod Identity (or IRSA) so that only pods with the right service account get the role, and keep the node role to what nodes need.` },
    { mistake: `Choosing EKS for a small team because it looks good on a CV, then spending more time on the cluster than on the product.`, fix: `Decide on the team's skills, the need for portability and the Kubernetes tools you need. You can learn Kubernetes in the Docker and Kubernetes course without running KiranaLoop on it.` }
  ],
  production: `**Platform teams.** Organisations that choose EKS usually run a small number of shared clusters per environment, owned by a platform team, with namespaces, quotas and network policies per team, and GitOps (Argo CD) for deployments. A cluster per microservice multiplies the fee and the upgrade work.

**Upgrades.** Plan one minor-version upgrade every few months to stay in standard support: read the version's release notes for removed APIs, check EKS upgrade insights, upgrade a staging cluster first, then production control plane, add-ons and nodes. In-place control plane upgrades can be rolled back within 7 days, but plan as if they cannot.

**Cost.** The fee is small next to nodes for most clusters, but idle test clusters add up: three forgotten clusters cost {{cost:eks.cluster.hour * 730 * 3}} a month before any nodes, and {{cost:eks.cluster.extended.hour * 730 * 3}} once they drift into extended support. Tag clusters with an owner and an expiry date, and add EKS clusters to the "never leave running" checks of the sweep. Karpenter or Auto Mode consolidation, Spot nodes for interruptible pods and Graviton nodes cut the node bill, which is usually the largest part.

**Security.** Keep the API endpoint private (or restrict its public CIDRs), map IAM principals to Kubernetes permissions with EKS access entries, use Pod Identity for workloads, and scan images in ECR exactly as for ECS.`,
  deeper: `### Pod Identity or IRSA
IRSA (IAM roles for service accounts) predates Pod Identity: each cluster gets an OIDC identity provider in IAM, each role's trust policy names that provider and the service account, and the SDK exchanges a projected service account token with STS (\`AssumeRoleWithWebIdentity\`, the same mechanism as GitHub Actions OIDC in {{lesson:m02-l4}}). Pod Identity removes the per-cluster provider: one service principal, \`pods.eks.amazonaws.com\`, works for every cluster, the association lives in EKS, and the agent caches credentials per node, which matters with thousands of pods. IRSA is still needed for pods on Fargate, where Pod Identity is not available.

### How Karpenter differs from the Cluster Autoscaler
The Kubernetes Cluster Autoscaler grows and shrinks node groups (Auto Scaling groups) of fixed instance types. Karpenter skips node groups: it reads the CPU, memory, architecture and zone requirements of the pods that cannot be scheduled, picks the cheapest instance types that fit from a NodePool's allowed list, launches them through EC2 Fleet, and later replaces several half-empty nodes with fewer full ones (consolidation). It is open source and actively released, with long-term-support versions, and EKS Auto Mode runs it for you.

### ECS and EKS side by side
| ECS | EKS (Kubernetes) |
| --- | --- |
| Task definition | Pod spec in a Deployment |
| Task | Pod |
| Service | Deployment plus Service |
| Task role | Service account with Pod Identity |
| Target group type \`ip\` | AWS Load Balancer Controller with target type \`ip\` |
| Service Connect, Cloud Map | Kubernetes Service DNS, optional service mesh |
| Capacity providers | Node groups, Karpenter NodePools, Auto Mode |`,
  interview: {
    answer: `For a team of five shipping Java services only on AWS, I would choose ECS on Fargate. ECS has no cluster fee and nothing to upgrade but our images, integrates natively with IAM task roles, ALB target groups and CloudWatch, and supports rolling, circuit-breaker and blue/green deployments. EKS gives us the Kubernetes API and its ecosystem and portability across clouds, but it costs a control-plane fee per cluster-hour, six times that in extended support, and a version upgrade project at least once a year. I would pick EKS if the team already runs Kubernetes, if several teams need one shared platform, or if we must run the same workloads on premises or on another cloud, and then start with EKS Auto Mode and Pod Identity.`,
    followups: [
      { q: 'What does EKS Auto Mode manage that a standard EKS cluster does not?', a: 'The nodes and their core components: it launches and scales Bottlerocket nodes with Karpenter, patches and replaces them within 21 days, and runs the load balancer, storage, networking and Pod Identity components as built-in parts, for a fee per instance-hour on top of EC2.' },
      { q: 'How do pods on EKS get AWS credentials without access keys?', a: 'With Pod Identity: an association maps an IAM role to a service account in a namespace, the role trusts pods.eks.amazonaws.com, and the agent on the node gives the pod short-lived credentials that the SDK default chain picks up. IRSA, with an OIDC provider per cluster, is the older alternative and the one Fargate pods need.' }
    ]
  },
  recall: {
    line: 'EKS: AWS runs the Kubernetes control plane (3 AZs); you choose nodes: Auto Mode, managed node groups, Karpenter, Fargate. Pod Identity: role ↔ service account, trust pods.eks.amazonaws.com. Fee per cluster-hour, six times as much in extended support (on by default). Versions: 14 months standard + 12 extended. Small AWS-only team: ECS on Fargate.',
    cards: [
      { front: 'EKS version support windows', back: '14 months of standard support, then 12 months of extended support at a higher cluster fee; extended support is the default upgrade policy, and EKS upgrades the control plane when extended support ends.' },
      { front: 'EKS Auto Mode in one line', back: 'AWS runs the nodes too: Bottlerocket, scaled by Karpenter, replaced within 21 days, with load balancing, storage, networking and the Pod Identity Agent built in; a management fee per instance-hour on top of EC2.' },
      { front: 'ECS on Fargate or EKS for a team of five on AWS?', back: 'Usually ECS on Fargate: no cluster fee, no upgrades to run, native AWS integration. EKS when Kubernetes skills, a shared platform, portability or Kubernetes-only tools justify the fee and the upgrade work.' }
    ]
  },
  quick: [
    { id: 'm10-l4-q1', type: 'single', stem: 'A cluster runs on a Kubernetes version that left standard support yesterday, and nobody set an upgrade policy. What happens?', options: [
      { text: 'It enters extended support and is billed at the higher cluster rate until it is upgraded or extended support ends', correct: true, why: 'EXTENDED is the default upgrade policy, so the cluster keeps running on its version at the extended-support price.' },
      { text: 'EKS upgrades the control plane straight away at no extra charge', correct: false, why: 'That is what happens with the STANDARD upgrade policy, or at the end of extended support.' },
      { text: 'The cluster stops serving the Kubernetes API', correct: false, why: 'The cluster keeps working; only the price changes.' },
      { text: 'EKS upgrades the control plane and all managed node groups', correct: false, why: 'Automatic upgrades cover the control plane only; nodes and add-ons are yours to upgrade (Auto Mode nodes excepted).' }
    ] },
    { id: 'm10-l4-q2', type: 'multi', stem: 'Which statements about EKS Pod Identity are true? (Choose two.)', options: [
      { text: 'The IAM role trusts the service principal pods.eks.amazonaws.com', correct: true, why: 'One service principal works for every cluster; no OIDC provider per cluster is needed.' },
      { text: 'An association maps an IAM role to a Kubernetes service account in a namespace', correct: true, why: 'Pods that run as that service account get the role\'s credentials.' },
      { text: 'Pods on Fargate for EKS use Pod Identity by default', correct: false, why: 'Pod Identity is not available for Fargate pods; they use IRSA.' },
      { text: 'Every pod on a node receives the credentials of every association', correct: false, why: 'Credentials go only to pods whose service account has the association.' }
    ] },
    { id: 'm10-l4-q3', type: 'short', stem: 'For how many months does a Kubernetes minor version get **standard** support on EKS?', accept: ['14', '14 months', 'fourteen', 're:^14\\s*months?$'], explain: 'Fourteen months of standard support after release on EKS, then twelve months of extended support at the higher cluster fee: 26 months in total.' }
  ],
  refs: [
    { title: 'Understanding the Kubernetes version lifecycle on Amazon EKS (Amazon EKS User Guide)', url: 'https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html' },
    { title: 'Automate cluster infrastructure with EKS Auto Mode (Amazon EKS User Guide)', url: 'https://docs.aws.amazon.com/eks/latest/userguide/automode.html' },
    { title: 'Choosing an AWS container service (AWS Decision Guide)', url: 'https://docs.aws.amazon.com/decision-guides/latest/containers-on-aws-how-to-choose/choosing-aws-container-service.html' }
  ]
}]);
