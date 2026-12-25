/* Module 5 registration. Lessons in m05-l1.js … m05-l5.js (5.2 and 5.3 are 30-minute lessons that share one
   session); lab in m05-y-lab.js; review, Phase 2 checkpoint, quiz, ec2 cheat sheet and wrap in m05-z-wrap.js. */
COURSE.addModule({
  id: 'm05',
  num: 5,
  phase: 2,
  title: 'EC2, Auto Scaling and purchase options',
  sessions: 7,
  intro: `Most KiranaLoop code could run on servers you never log in to. This module shows how production teams run a Java service on virtual machines: an instance type chosen on purpose, an image built once and launched many times, configuration at boot through user data, no SSH (Systems Manager instead), and an Auto Scaling group that replaces unhealthy instances, adds capacity when the evening order rush arrives and removes it when the rush ends.

Then the money. On-Demand, Savings Plans, Reserved Instances and Spot are different contracts for the same hardware, and Graviton (Arm) instances often run Java for less. You will learn how to compare them with numbers, which ones the Free plan blocks, and how to roll out a new version across a fleet with instance refresh while the load balancer keeps answering with zero errors. The lab does exactly that, and the Phase 2 checkpoint at the end asks you to find two faults in a broken storefront tier with evidence.`,
  objectives: [
    'Choose an EC2 instance type from its name (family, generation, processor, size) and explain burstable credits and the unlimited-mode cost trap.',
    'Launch instances from Amazon Linux 2023 AMIs with user data and IMDSv2 required, and choose EBS volume types, snapshots and instance store for a workload.',
    'Operate instances without SSH using Systems Manager Session Manager, Run Command, Patch Manager and Parameter Store.',
    'Design an Auto Scaling group with launch templates, ELB health checks, target tracking and scheduled scaling, warm pools, lifecycle hooks and instance refresh.',
    'Compare On-Demand, Savings Plans, Reserved Instances and Spot for a workload, and build a mixed-instance group with a sensible allocation strategy.',
    'Benchmark a Java service on Graviton and x86 and use Compute Optimizer to rightsize.'
  ],
  lessons: []
});
