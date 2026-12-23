/* Module 2 registration. Lessons in m02-l1.js … m02-l7.js; the lab in m02-y-lab.js; review,
   checkpoint, quiz, summary, cheat sheet and references in m02-z-*.js. */
COURSE.addModule({
  id: 'm02',
  num: 2,
  phase: 1,
  title: 'IAM, encryption keys and secrets',
  sessions: 10,
  intro: `Every AWS request is decided by one question: is this principal allowed to do this action on this resource, in this context? Security is 30% of the Solutions Architect exam and the first area interviewers probe, because almost every incident (a public bucket, a leaked key, a pipeline that can delete production) is an identity and policy problem.

This module teaches you to read and write IAM policies like a reviewer: the policy language, the six policy types and the order AWS evaluates them, roles and temporary credentials, federation for people and workloads, and a calm, repeatable way to debug \`AccessDenied\`. Then you protect KiranaLoop's data with KMS envelope encryption and keep its database password in Secrets Manager. The lab turns all of it into a permission model whose ten predicted outcomes you test for real.`,
  objectives: [
    'Read and write identity-based and resource-based policies with actions, resources, conditions and policy variables.',
    'Predict the outcome of a request using the documented evaluation order for identity policies, resource policies, permissions boundaries, SCPs, RCPs and session policies, in the same account and across accounts.',
    'Design roles with tight trust policies, including cross-account access with external IDs and GitHub Actions OIDC restricted to one repository and branch.',
    'Diagnose an AccessDenied error in under ten minutes using the error message, CloudTrail, the policy simulator and IAM Access Analyzer.',
    'Encrypt data with KMS customer managed keys and envelope encryption, and write key policies that work across accounts.',
    'Store, rotate and read secrets safely with Secrets Manager and Parameter Store from Java.'
  ],
  lessons: []
});
