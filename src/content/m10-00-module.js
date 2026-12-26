/* Module 10 registration. Lessons in m10-l1.js … m10-l4.js (10.3 and 10.4 are 30-minute lessons that share
   one session); lab in m10-y-lab.js; quiz, summary, inline cheat sheet and references in m10-z-wrap.js. */
COURSE.addModule({
  id: 'm10',
  num: 10,
  phase: 4,
  title: 'Containers on AWS',
  sessions: 4,
  intro: `In Module 5 the catalogue service ran on virtual machines: a launch template, a user data script that installed Java and copied the JAR, an Auto Scaling group and an instance refresh for every new version. It worked, but every instance spent minutes booting before it could serve a request, and the recipe for a working server was spread over an AMI, a script and a role. A container image packs the operating system libraries, the JDK and the JAR into one versioned artefact that starts in seconds and runs the same way on a laptop and in AWS.

This module runs that same Java service as a container. You learn Amazon ECS from its objects up (clusters, task definitions, tasks and services, the two IAM roles every task needs, and the \`awsvpc\` network mode that gives each task its own network interface), then where tasks run (Fargate, EC2 capacity or ECS Managed Instances), what they cost on Graviton compared with the Module 5 instances, and how a deployment that goes wrong rolls itself back. Amazon ECR stores the images, with immutable tags, lifecycle policies and vulnerability scanning. The last lesson places Amazon EKS on the map (what AWS manages, what it costs, when Kubernetes is worth it) and leaves Kubernetes itself to the Docker and Kubernetes course. The lab puts the catalogue service on Fargate behind the ALB and proves that a broken version rolls back on its own.`,
  objectives: [
    'Describe the ECS objects (cluster, task definition, task, service) and map each setting of the Module 5 launch template and user data to its place in a task definition.',
    'Give a task exactly the permissions it needs, using the task execution role for ECS and the task role for the application, and inject secrets without putting them in the task definition.',
    'Plan task networking with the awsvpc network mode (security groups per task, ip target groups, a private path to ECR) and choose between Service Connect, service discovery and an internal load balancer for service-to-service calls.',
    'Choose Fargate, Fargate Spot, EC2 capacity or ECS Managed Instances for a workload, size an arm64 Fargate task and compare its monthly cost with an EC2 instance.',
    'Deploy safely with rolling updates, the deployment circuit breaker and built-in blue/green deployments, scale with service auto scaling, and send logs to CloudWatch.',
    'Run an ECR repository with immutable tags, lifecycle policies, scanning and pull through cache, and decide between ECS and EKS for a team, including the EKS control-plane and extended-support charges.'
  ],
  lessons: []
});
