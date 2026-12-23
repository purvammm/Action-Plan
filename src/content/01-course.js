/* Course metadata, phases and paces. The plan (90 sessions) is derived from the modules:
   lessons in order (two consecutive 30-minute lessons share one session), then the lab,
   then the weekly review, then the checkpoint. tools/validate.mjs checks the totals. */
COURSE.setMeta({
  id: 'aws-cloud-course',
  storageKey: 'aws-cloud-course:v1',
  title: 'Cloud Computing on AWS: Solutions Architecture',
  shortTitle: 'AWS Solutions Architecture',
  subtitle: 'From Java developer to job-ready cloud engineer and SAA-C03 pass, one KiranaLoop service at a time',
  learner: { name: 'Purvam', fullName: 'Purvam Prajapati' },
  factsDated: '2026-12-23',
  builtOn: '2026-12-23',
  totalSessions: 90,
  sessionMinutes: 60,
  counts: { lessons: 76, lessonSessions: 67, labs: 13, reviews: 5, checkpoints: 5 },
  homeRegion: 'ap-south-1',
  drRegion: 'ap-south-2',
  scenario: {
    name: 'KiranaLoop',
    blurb: 'A fictional B2B ordering and delivery platform that connects about 20,000 neighbourhood kirana stores in Pune, Hyderabad and Bengaluru with regional distributors.',
    entities: ['store', 'distributor', 'product', 'order', 'payment', 'invoice', 'delivery_slot'],
    ids: { store: 'ST-PUN-0042', order: 'ORD-2026-000187', distributor: 'DS-HYD-0007', product: 'PR-ATTA-5KG' }
  },
  paces: {
    light:     { label: 'Light',     perWeek: 6,  days: { mon: 1, tue: 0, wed: 1, thu: 0, fri: 1, sat: 2, sun: 1 }, weeks: '≈15' },
    standard:  { label: 'Standard',  perWeek: 9,  days: { mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 2, sun: 2 }, weeks: '≈10' },
    intensive: { label: 'Intensive', perWeek: 14, days: { mon: 2, tue: 2, wed: 2, thu: 2, fri: 2, sat: 2, sun: 2 }, weeks: '≈6.5' }
  },
  defaultPace: 'standard'
});

COURSE.addPhase({ id: 'ph1', num: 1, title: 'Foundations and secure access', modules: ['m01', 'm02'], sessions: 16,
  focus: 'Cloud concepts, safe account, cost guardrails, IAM, KMS, secrets',
  checkpoint: 'A mixed test, then a practical: a permission model whose 10 predicted allow or deny outcomes all match reality' });
COURSE.addPhase({ id: 'ph2', num: 2, title: 'Networking, edge and compute', modules: ['m03', 'm04', 'm05'], sessions: 20,
  focus: 'VPC, DNS, load balancing, CDN, WAF, EC2 and Auto Scaling',
  checkpoint: 'A mixed test, then deploy the storefront tier and fix two injected connectivity faults' });
COURSE.addPhase({ id: 'ph3', num: 3, title: 'Storage and data', modules: ['m06', 'm07'], sessions: 17,
  focus: 'S3, file and block storage, RDS, Aurora, DynamoDB, caching',
  checkpoint: 'A mixed test, then extend the DynamoDB design for two new access patterns and defend the data-layer choices' });
COURSE.addPhase({ id: 'ph4', num: 4, title: 'Application services and infrastructure as code', modules: ['m08', 'm09', 'm10', 'm11'], sessions: 24,
  focus: 'Lambda, APIs, Step Functions, messaging, containers, CloudFormation, CDK, pipelines',
  checkpoint: 'A mixed test, then add a new event consumer to the CDK app with tests, deploy it from the pipeline and destroy it' });
COURSE.addPhase({ id: 'ph5', num: 5, title: 'Operate, govern and architect', modules: ['m12', 'm13'], sessions: 13,
  focus: 'Observability, threat detection, multi-account, DR, cost, migration, exam readiness',
  checkpoint: 'A full SAA-style practice exam plus a 45-minute design review mock interview' });
