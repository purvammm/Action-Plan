/* Extra verified prices for lessons 10.2–10.4 (task m10a): the per-instance management fees of ECS Managed
   Instances and EKS Auto Mode for one instance type (m8g.large, the Graviton4 type priced in 02-facts.js), Fargate
   ephemeral storage above the 20 GB included with every task, ECR archive storage, and Amazon Inspector scans of
   ECR images. On-demand USD for Asia Pacific (Mumbai), ap-south-1, read on 26 Dec 2026 from the AWS Price List Bulk
   API offer files named in "src" (AmazonECS, AmazonECR and AmazonInspectorV2 published 10 Dec 2026, AmazonEKS
   15 Dec 2026), each with its human pricing page in "url". fargate.*, eks.cluster.* and ecr.storage.gbmonth are in
   02-facts.js. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function p(label, usd, unit, url, offer, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: url,
      src: API + offer + '/current/ap-south-1/index.json', notes: notes || '' };
  }

  COURSE.setFacts({
    prices: {
      'ecs.mi.m8g.large.hour': p('ECS Managed Instances management fee, m8g.large', 0.007704, 'per instance-hour', 'https://aws.amazon.com/ecs/managed-instances/pricing/', 'AmazonECS',
        'Charged on top of the EC2 price of the instance (ec2.m8g.large.hour), whatever the purchase option, per second with a one-minute minimum. Fees differ by instance type; for the types checked they were about 12% of the On-Demand price. Price List usage type APS3-ECS-Managed-Instances:m8g.large-management-hours.'),
      'eks.automode.m8g.large.hour': p('EKS Auto Mode management fee, m8g.large', 0.0077, 'per instance-hour', 'https://aws.amazon.com/eks/pricing/', 'AmazonEKS',
        'Charged on top of the EC2 price of each node EKS Auto Mode launches and of the cluster fee, per second with a one-minute minimum, independent of the purchase option. Price List usage type APS3-EKS-Auto:m8g.large-management-hours.'),
      'ecr.archive.gbmonth': p('ECR archive storage class', 0.04, 'per GB-month', 'https://aws.amazon.com/ecr/pricing/', 'AmazonECR',
        'For images that a lifecycle rule (action transition) or a person moved to the archive storage class; archived images must be restored before they can be pulled or scanned. Price List usage type APS3-TimedStorage-Archive-ByteHrs.'),
      'ecr.archive.retrieval.gb': p('ECR archive retrieval (restoring an archived image)', 0.03, 'per GB restored', 'https://aws.amazon.com/ecr/pricing/', 'AmazonECR',
        'Price List usage type APS3-Retrieval-Archive.'),
      'inspector.ecr.scan': p('Amazon Inspector container image scan (ECR enhanced scanning), first scan', 0.11, 'per image scanned', 'https://aws.amazon.com/inspector/pricing/', 'AmazonInspectorV2',
        'Charged once for each image pushed to a repository that enhanced scanning covers; ECR itself adds no charge. Price List usage type APS3-container-image-initial-scan.'),
      'inspector.ecr.rescan': p('Amazon Inspector container image rescan (ECR enhanced scanning, continuous)', 0.01, 'per rescan', 'https://aws.amazon.com/inspector/pricing/', 'AmazonInspectorV2',
        'Charged each time Inspector rescans an image because new vulnerability data arrived. Price List usage type APS3-container-image-re-scan.'),
      'fargate.storage.gb.hour': p('Fargate ephemeral storage above the included 20 GB', 0.000127, 'per GB-hour', 'https://aws.amazon.com/fargate/pricing/', 'AmazonECS',
        'Every task gets 20 GB of ephemeral storage at no charge and can be configured up to 200 GB; only the GB above 20 are billed. Price List usage type APS3-Fargate-EphemeralStorage-GB-Hours.')
    },
    sources: [
      { id: 'm10a-price-list-ecs', title: 'AWS Price List Bulk API, AmazonECS offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/ap-south-1/index.json', date: 'published 10 Dec 2026', checked: D, used: 'Fargate vCPU and memory prices for Linux x86 and ARM (they match 02-facts.js), ephemeral storage, and the ECS Managed Instances management fee by instance type (m8g.large used in lesson 10.2).' },
      { id: 'm10a-price-list-eks', title: 'AWS Price List Bulk API, AmazonEKS offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEKS/current/ap-south-1/index.json', date: 'published 15 Dec 2026', checked: D, used: 'Cluster fee 0.10 per hour and the extended-support surcharge 0.50 per hour (they match 02-facts.js), and the EKS Auto Mode management fee by instance type (m8g.large used in lesson 10.4).' },
      { id: 'm10a-price-list-ecr', title: 'AWS Price List Bulk API, AmazonECR offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECR/current/ap-south-1/index.json', date: 'published 10 Dec 2026', checked: D, used: 'Standard storage 0.10 per GB-month (matches ecr.storage.gbmonth), archive storage 0.04 per GB-month and archive retrieval 0.03 per GB (lesson 10.3); managed image signing 0.02 per signature (not taught).' },
      { id: 'm10a-price-list-inspector', title: 'AWS Price List Bulk API, AmazonInspectorV2 offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonInspectorV2/current/ap-south-1/index.json', date: 'published 10 Dec 2026', checked: D, used: 'Enhanced scanning prices for ECR images in Mumbai: 0.11 per image scanned on push, 0.01 per automatic rescan (lesson 10.3).' },
      { id: 'm10a-ecs-pricing', title: 'Amazon ECS pricing', url: 'https://aws.amazon.com/ecs/pricing/', date: 'n.d.', checked: D, used: 'Fargate billing per second from image pull to task stop with a one-minute minimum; Fargate Spot up to 70% off with a two-minute warning; the two charges of ECS Managed Instances.' },
      { id: 'm10a-eks-pricing', title: 'Amazon EKS pricing', url: 'https://aws.amazon.com/eks/pricing/', date: 'n.d.', checked: D, used: 'Cluster fee by support tier (standard, extended), EKS Auto Mode fee per instance on top of EC2, no fee for managed node groups.' }
    ]
  });
})();
