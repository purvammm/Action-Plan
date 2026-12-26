/* Module 8 registration. Lessons in m08-l1.js … m08-l7.js; the lambda-apigw cheat sheet in m08-x-lambda-apigw.js;
   lab in m08-y-lab.js; quiz, summary and references in m08-z-wrap.js. */
COURSE.addModule({
  id: 'm08',
  num: 8,
  phase: 4,
  title: 'Serverless compute and APIs',
  sessions: 7,
  intro: `So far KiranaLoop runs on servers you choose and pay for by the hour: EC2 instances behind a load balancer, and databases that never sleep. Store owners place orders in bursts, though: a rush before the morning delivery slot, a quiet afternoon, and a festival sale at twenty times normal traffic. Serverless compute fits that shape. AWS Lambda runs your Java code only when a request or event arrives, creates more copies when traffic grows and bills by the millisecond, while API Gateway gives the code an HTTPS front door with sign-in through Cognito.

Serverless does not mean "no operations". You still decide memory, timeouts and concurrency limits, you meet cold starts (Java's in particular), and you design for failure: events retried twice, messages delivered more than once, an API that gives up after 30 seconds while the function carries on. This module builds the KiranaLoop "place order" path the way production teams do: a Java 25 function with SnapStart, an HTTP API with a JWT authorizer, idempotency keys so that a retried request never creates a second order, cost arithmetic that shows when Lambda is cheaper than containers and when it is not, and a Step Functions saga that reserves stock, takes a mock UPI payment and compensates when the payment fails.`,
  objectives: [
    'Explain how Lambda runs an Event Function: synchronous, asynchronous and poll-based invocation, the execution environment lifecycle, cold starts, memory and CPU, timeouts, ephemeral storage, and reserved and provisioned concurrency.',
    'Build a Java 25 Lambda handler with the AWS SDK for Java 2.x, package it as a zip or a container image for x86_64 or arm64, and cut its cold start with SnapStart, priming and Powertools for AWS Lambda.',
    'Design failure handling: asynchronous retries and destinations, dead-letter queues, partial batch responses for SQS, poison messages, idempotency keys and a timeout budget from API Gateway through Lambda to its dependencies.',
    'Choose between HTTP APIs, REST APIs and Lambda function URLs, and secure an API with IAM authorisation, JWT authorizers or Lambda authorizers, throttling, request validation and CORS.',
    'Sign store users in with an Amazon Cognito user pool and verify their ID and access tokens in an API.',
    'Estimate Lambda cost from requests and GB-seconds, work within account concurrency quotas, and decide when containers or Lambda Web Functions are the better fit.',
    'Orchestrate an order with Step Functions (Standard or Express, Task, Choice, Parallel, Map and Wait states, Retry and Catch) and compensate failed steps with the saga pattern.'
  ],
  lessons: []
});
