/* Lesson 10.3 (30 minutes): ECR and image hygiene. A short container image refresher (layers, manifests,
   digests, tags, multi-architecture images, the Dockerfile for the catalogue service) with a pointer to the Docker
   and Kubernetes course; private repositories and login; immutable tags; lifecycle policies and their preview;
   basic and enhanced scanning; pull through cache. The worked example runs against AWS Emulator; the sandbox has no
   Docker, so a small Python helper makes the registry API calls that docker push makes, and the Dockerfile and
   docker commands are illustrative. */
COURSE.addLessons('m10', [{
  id: 'm10-l3',
  num: '10.3',
  title: 'ECR and image hygiene',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m10-l1', 'm06-l2', 'm02-l2'],
  exam: ['1.2', '4.1'],
  simple: `A container image is a stack of file layers plus a short list, the manifest, that names them, and every piece is named by a fingerprint of its contents. Amazon ECR keeps your images in private repositories in your account. Good hygiene means version tags that nobody can overwrite, rules that delete old images, scans that flag known vulnerabilities, and a local cache of the public images you build on.`,
  analogy: {
    text: `An image is like a sealed consignment from a distributor. The packing list (the manifest) names each sealed carton (a layer) by its tamper-proof seal number (the digest), so anyone can check that nothing was swapped. A tag is the label on the godown shelf, "1.6.0". Immutable tags mean nobody can move that label to a different consignment, lifecycle rules clear out stock older than the last few deliveries, and scanning is the inspector who checks every carton against the latest recall list.`,
    limit: `A shelf label points at one consignment, but one consignment can carry many labels, and when its last label is removed the consignment stays in the godown, untagged and still paid for, until a lifecycle rule deletes it.`
  },
  how: [
    `### A short container refresher
An **image** has three kinds of parts. **Layers** are compressed archives of files: the Amazon Linux 2023 base, the Corretto JDK, your JAR. The **config** records how to start the container (environment, entrypoint, user, CPU architecture). The **manifest** lists the config and the layers. Each part is named by its **digest**, the SHA-256 hash of its bytes, so \`kl-catalogue@sha256:3f1c…\`, an {{term:image digest}}, always means exactly the same bits. A **tag** such as \`kl-catalogue:1.6.0\` is only a name that points at a manifest digest. A **multi-architecture image** is an index that points at one manifest per platform (\`linux/amd64\`, \`linux/arm64\`), and the runtime picks the one that matches; that is how one tag serves both x86 laptops and arm64 Fargate tasks.

Layers are shared: the Corretto base image is about 156 MB compressed for arm64 in two layers, and a new catalogue release adds only a small JAR layer on top. ECR stores a layer that several images in a repository share once. Building images (Dockerfiles, layer caching, multi-stage builds, running containers locally) is covered properly in the Docker and Kubernetes course; this lesson needs only the Dockerfile in the worked example.

### Repositories and login
Your account has one private registry per Region, \`<account>.dkr.ecr.ap-south-1.amazonaws.com\`, with one **repository** per image: \`kl-catalogue\`. Docker cannot sign AWS requests, so \`aws ecr get-login-password\` turns your IAM credentials into a registry password valid for 12 hours. A repository is encrypted with AES-256 by default, or with a KMS key you choose at creation (it cannot be changed later). A **repository policy** (a resource-based policy, {{lesson:m02-l2}}) lets another account pull. Pulls by ECS, EKS, EC2 or Lambda in the same Region carry no data transfer charge; storage costs {{price:ecr.storage.gbmonth}}.

### Tags you can trust
With **mutable** tags, pushing \`1.6.0\` twice silently replaces the first image, and a task that starts tomorrow may run different code from one that started today. Turn on **immutable** tags: a second push of an existing tag fails with \`ImageTagAlreadyExistsException\`. Tag each build with its version and its Git commit (\`1.6.0\`, \`git-4e1d2ab\`) and never deploy \`latest\`. If a workflow truly needs one moving tag, \`IMMUTABLE_WITH_EXCLUSION\` keeps every tag fixed except those matching a filter such as \`dev-*\`. ECS already pins each deployment to the digest ({{lesson:m10-l2}}); immutable tags make the tag itself mean one thing for ever.

### Lifecycle policies
Without a policy every build stays, and is billed, for ever. A **lifecycle policy** is a list of rules, each with a priority (lowest number first), a selection and an action. The selection picks images by \`tagStatus\` (\`tagged\` with a tag pattern, \`untagged\` or \`any\`) and a count: more than N images (\`imageCountMoreThan\`), or older than N days since push or since last pull (\`sinceImagePushed\`, \`sinceImagePulled\`). The action is \`expire\` (delete) or \`transition\` to the \`archive\` storage class ({{price:ecr.archive.gbmonth}}, plus {{price:ecr.archive.retrieval.gb}} to restore an image before it can be pulled again). ECR acts within 24 hours and logs each deletion in CloudTrail. Always run the **lifecycle policy preview** first: it lists exactly what the rules would delete, like the \`x-amz-expiration\` check for S3 lifecycle rules in {{lesson:m06-l2}}.

### Scanning
- **Basic scanning** uses AWS's own scanner on the image's operating system packages, on push or on request, once per image every 24 hours. The ECR pricing page lists no charge for it.
- **Enhanced scanning** hands the registry to **{{term:Amazon Inspector}}**, which also scans programming-language packages, so the JAR files that Maven pulled into the image, and rescans continuously as new CVEs are published, sending findings to EventBridge and Security Hub. It costs {{price:inspector.ecr.scan}} for each image scanned on push plus {{price:inspector.ecr.rescan}} for each rescan.

For a Java service the vulnerable code is usually in the JAR's dependencies, not in the operating system, which is why enhanced scanning matters for KiranaLoop.

### Pull through cache
A **{{term:pull through cache}} rule** maps a prefix in your registry to an upstream registry. The first pull of \`<account>.dkr.ecr.ap-south-1.amazonaws.com/ecr-public/amazoncorretto/amazoncorretto:25-al2023-headless\` fetches the image from ECR Public and keeps a copy in your registry; later pulls are served from it, and ECR checks upstream for a newer image under the tag at most once every 24 hours. Upstreams include ECR Public, Quay and the Kubernetes image registry without credentials, Docker Hub, GitHub, GitLab, Azure and Chainguard registries with a Secrets Manager secret named \`ecr-pullthroughcache/…\`, and another ECR registry. The cache avoids public rate limits, keeps builds working when the upstream is down, lets private subnets pull base images through the ECR endpoints after the first pull, and brings base images under your scanning.`
  ],
  examples: [
    {
      title: 'Make kl-catalogue safe to deploy from',
      intro: `The Dockerfile and the docker commands show what you run on your laptop; they are not run here, because the build sandbox has no Docker. The CLI tab runs against AWS Emulator: a small helper, \`push_image.py\`, makes the same registry API calls that \`docker push\` makes, with tiny stand-in images. Predict: what happens when someone tries to re-point tag \`1.5.0\` at an older image, and which images will a "keep the three newest releases" rule delete?`,
      tabs: [
        { label: 'Dockerfile', lang: 'dockerfile', illustrative: 'needs Docker, which the build sandbox does not have; the base image tag was checked in ECR Public on 26 Dec 2026', code: `# KiranaLoop catalogue service (labs/shared/catalogue-service) on Corretto 25, Amazon Linux 2023
FROM public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless
WORKDIR /opt/kl
COPY target/kl-catalogue.jar /opt/kl/kl-catalogue.jar
ENV PORT=8080
EXPOSE 8080
# Run as the unprivileged user "nobody" (uid 65534) that the base image provides, not as root
USER 65534
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/opt/kl/kl-catalogue.jar"]` },
        { label: 'Build and push (bash)', lang: 'bash', illustrative: 'needs Docker Engine with buildx in WSL 2 and a real ECR repository', code: `cd ~/aws-course/catalogue-service && mvn -q package
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY=$ACCOUNT.dkr.ecr.ap-south-1.amazonaws.com
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin "$REGISTRY"
docker buildx create --name kl-builder --use   # once: a builder that can produce multi-platform images
# One tag, two platforms: the Dockerfile only copies files, so building arm64 on an x86 laptop needs no emulation
docker buildx build --platform linux/arm64,linux/amd64 \\
  -t "$REGISTRY/kl-catalogue:1.6.0" -t "$REGISTRY/kl-catalogue:git-$(git rev-parse --short HEAD)" --push .
docker buildx imagetools inspect "$REGISTRY/kl-catalogue:1.6.0"` },
        { label: 'lifecycle.json', lang: 'json', file: 'lifecycle.json', code: `{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Untagged images (replaced builds, failed pushes) go after 7 days",
      "selection": { "tagStatus": "untagged", "countType": "sinceImagePushed", "countUnit": "days", "countNumber": 7 },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "description": "Keep the three newest release images (KiranaLoop keeps 20 in production)",
      "selection": { "tagStatus": "tagged", "tagPatternList": ["1.*"], "countType": "imageCountMoreThan", "countNumber": 3 },
      "action": { "type": "expire" }
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The repository: immutable tags and scan on push; encryption is AES-256 unless you pick a KMS key now
aws ecr create-repository --repository-name kl-catalogue --image-tag-mutability IMMUTABLE \\
  --image-scanning-configuration scanOnPush=true \\
  --tags Key=project,Value=kiranaloop Key=owner,Value=purvam \\
  --query 'repository.[repositoryName,imageTagMutability,imageScanningConfiguration.scanOnPush,encryptionConfiguration.encryptionType]' \\
  --output text

# 2. Six releases and one untagged build (push_image.py makes the registry calls docker push makes)
python3 push_image.py kl-catalogue 1.0.0 1.1.0 1.2.0 1.3.0 1.4.0 1.5.0
python3 push_image.py kl-catalogue --untagged ci-build-0412
aws ecr describe-images --repository-name kl-catalogue \\
  --query "sort_by(imageDetails, &imagePushedAt)[].[imageTags[0] || 'untagged', imageSizeInBytes, imageManifestMediaType]" \\
  --output text
aws ecr describe-images --repository-name kl-catalogue --image-ids imageTag=1.5.0 \\
  --query 'imageDetails[0].imageDigest' --output text

# 3. An immutable tag cannot be moved: try to point 1.5.0 at the 1.4.0 image
MANIFEST=$(aws ecr batch-get-image --repository-name kl-catalogue --image-ids imageTag=1.4.0 \\
  --query 'images[0].imageManifest' --output text)
aws ecr put-image --repository-name kl-catalogue --image-tag 1.5.0 --image-manifest "$MANIFEST"

# 4. What did basic scanning on push report? And can we scan the same image again now?
aws ecr describe-image-scan-findings --repository-name kl-catalogue --image-id imageTag=1.5.0 \\
  --no-paginate --query 'imageScanStatus.[status,description]' --output text
aws ecr start-image-scan --repository-name kl-catalogue --image-id imageTag=1.5.0

# 5. Preview the lifecycle policy, then apply it
aws ecr start-lifecycle-policy-preview --repository-name kl-catalogue \\
  --lifecycle-policy-text file://lifecycle.json --query status --output text
sleep 2
aws ecr get-lifecycle-policy-preview --repository-name kl-catalogue \\
  --query '{expiring: summary.expiringImageTotalCount, images: previewResults[].[imageTags[0], action.type, appliedRulePriority]}' \\
  --output json
aws ecr put-lifecycle-policy --repository-name kl-catalogue --lifecycle-policy-text file://lifecycle.json \\
  --query repositoryName --output text

# 6. A pull through cache rule for ECR Public, and the base image name to use in the Dockerfile
aws ecr create-pull-through-cache-rule --ecr-repository-prefix ecr-public --upstream-registry-url public.ecr.aws \\
  --query '[ecrRepositoryPrefix,upstreamRegistryUrl]' --output text
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
echo "FROM $ACCOUNT.dkr.ecr.ap-south-1.amazonaws.com/ecr-public/amazoncorretto/amazoncorretto:25.0.5-al2023-headless"`, run: { id: 'm10-l3-ecr', env: 'emulator', transcript: true, timeout: 300, setup: `cat > push_image.py <<'PYEOF'
"""Push tiny OCI images to ECR through the registry API: the calls docker push makes. The build sandbox has no Docker.
Usage: push_image.py REPOSITORY TAG [TAG ...]   or   push_image.py REPOSITORY --untagged LABEL"""
import gzip, hashlib, io, json, sys, tarfile
import boto3

ecr = boto3.client("ecr")
repo, args = sys.argv[1], sys.argv[2:]
untagged = args[:1] == ["--untagged"]
labels = args[1:] if untagged else args


def blob(data):
    digest = "sha256:" + hashlib.sha256(data).hexdigest()
    found = ecr.batch_check_layer_availability(repositoryName=repo, layerDigests=[digest]).get("layers", [])
    if found and found[0].get("layerAvailability") == "AVAILABLE":
        return digest
    upload = ecr.initiate_layer_upload(repositoryName=repo)["uploadId"]
    ecr.upload_layer_part(repositoryName=repo, uploadId=upload, partFirstByte=0, partLastByte=len(data) - 1, layerPartBlob=data)
    ecr.complete_layer_upload(repositoryName=repo, uploadId=upload, layerDigests=[digest])
    return digest


for label in labels:
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w") as tar:
        body = ("kl-catalogue " + label).encode()
        info = tarfile.TarInfo("opt/kl/VERSION")
        info.size, info.mtime = len(body), 0
        tar.addfile(info, io.BytesIO(body))
    layer = gzip.compress(raw.getvalue(), mtime=0)
    config = json.dumps({"architecture": "arm64", "os": "linux",
        "config": {"Env": ["APP_VERSION=" + label], "ExposedPorts": {"8080/tcp": {}}, "User": "65534",
                   "Entrypoint": ["java", "-XX:MaxRAMPercentage=75", "-jar", "/opt/kl/kl-catalogue.jar"]},
        "rootfs": {"type": "layers", "diff_ids": ["sha256:" + hashlib.sha256(raw.getvalue()).hexdigest()]}}).encode()
    manifest = json.dumps({"schemaVersion": 2, "mediaType": "application/vnd.oci.image.manifest.v1+json",
        "config": {"mediaType": "application/vnd.oci.image.config.v1+json", "digest": blob(config), "size": len(config)},
        "layers": [{"mediaType": "application/vnd.oci.image.layer.v1.tar+gzip", "digest": blob(layer), "size": len(layer)}]})
    if untagged:
        ecr.put_image(repositoryName=repo, imageManifest=manifest)
    else:
        ecr.put_image(repositoryName=repo, imageTag=label, imageManifest=manifest)
PYEOF` } }
      ],
      after: `What to notice:

- **Each image is a manifest named by its digest**, here a few hundred bytes because the stand-in images hold one small file. A real catalogue image is about 156 MB, nearly all of it base layers that every release shares.
- **The immutable tag held.** Re-pointing \`1.5.0\` failed with \`ImageTagAlreadyExistsException\`, so \`1.5.0\` will mean the same digest for as long as the image exists. To publish a fix, push \`1.5.1\`.
- **Basic scanning reported \`UnsupportedImageError\`**, because the stand-in images contain no operating system packages. A real image on Amazon Linux 2023 is scanned and its findings appear in \`describe-image-scan-findings\`; the JARs inside it are scanned only with enhanced scanning. The manual scan was refused with \`LimitExceededException\`: basic scanning allows one scan per image every 24 hours, and the scan on push already used it.
- **The preview** marks \`1.0.0\`, \`1.1.0\` and \`1.2.0\` for expiry by rule 2 and keeps the three newest releases. The untagged build is safe for now: rule 1 removes it only once it is seven days old.
- **The pull through cache rule** costs nothing until used; cached images are billed as normal storage. Point the Dockerfile's \`FROM\` at the cached name.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The repository \`kl-catalogue\` has **mutable** tags. A developer fixes a bug and pushes the fix as \`1.6.0\` again. The service runs four tasks of a task definition that says \`kl-catalogue:1.6.0\`. What runs after Fargate replaces one of the tasks at 2 a.m. during a platform update?`, options: [
      { text: 'The old 1.6.0, because ECS pinned the deployment to the digest it resolved when the deployment started', correct: true, why: 'ECS resolves the tag to a digest once per deployment and uses that digest for every task it starts, including replacements. The fixed image runs only after a new deployment, which is why mutable tags confuse people.' },
      { text: 'The new 1.6.0, because tasks always pull the tag again', correct: false, why: 'Since version consistency, ECS starts all tasks of a deployment from the digest it resolved at the start.' },
      { text: 'The task fails to start because the tag changed', correct: false, why: 'The original digest still exists in the repository (untagged), so the pull succeeds.' },
      { text: 'ECS starts a new deployment by itself', correct: false, why: 'ECS never deploys on its own when a tag moves; you must call update-service, for example with --force-new-deployment.' }
    ] },
    { type: 'fill', prompt: `A lifecycle rule with \`"tagStatus": "tagged"\`, \`"tagPatternList": ["1.*"]\`, \`"countType": "___"\` and \`"countNumber": 20\` keeps the twenty newest release images. A rule that deletes untagged images a week after they were pushed uses \`"countType": "___"\` with \`"countUnit": "days"\` and \`"countNumber": ___\`.`, answers: [['imageCountMoreThan'], ['sinceImagePushed'], ['7', 'seven']], explain: `imageCountMoreThan expires the images beyond the newest N; sinceImagePushed (or sinceImagePulled) expires images older than N days. Run start-lifecycle-policy-preview before put-lifecycle-policy.` },
    { type: 'command', prompt: `Suppose \`kl-catalogue\` had been created during an early experiment with mutable tags. Write the AWS CLI command that makes every tag in it immutable from now on.`, accept: ['re:^aws ecr put-image-tag-mutability --repository-name kl-catalogue --image-tag-mutability IMMUTABLE$', 're:^aws ecr put-image-tag-mutability --image-tag-mutability IMMUTABLE --repository-name kl-catalogue$'], model: 'aws ecr put-image-tag-mutability --repository-name kl-catalogue --image-tag-mutability IMMUTABLE', explain: `put-image-tag-mutability changes the setting of an existing repository; tags already pushed stay where they are, and from now on a push of an existing tag fails with ImageTagAlreadyExistsException. IMMUTABLE_WITH_EXCLUSION plus --image-tag-mutability-exclusion-filters would leave chosen tags movable.` }
  ],
  mistakes: [
    { mistake: `Deploying \`kl-catalogue:latest\`, or any mutable tag, so nobody can tell which code a task is running or roll back to "the previous one".`, fix: `Immutable repository; tags with the version and the Git commit; task definitions that name the version (or the digest). Rolling back means deploying the previous revision, whose image tag still exists.` },
    { mistake: `A lifecycle rule "keep the last 5 images" that deletes the image a running service still uses, after five quick builds; the next scale-out or Fargate task replacement fails with \`CannotPullContainerError … not found\`.`, fix: `Keep far more releases than you deploy between rollbacks (KiranaLoop keeps 20), consider \`sinceImagePulled\` so images still being pulled survive, and always run the preview before changing a policy.` },
    { mistake: `Relying on basic scanning for a Java service and missing a vulnerable library inside the JAR.`, fix: `Basic scanning sees operating system packages only. Turn on enhanced scanning with Amazon Inspector for production repositories, or scan dependencies in CI as well.` },
    { mistake: `Building every image from Docker Hub directly in CI and hitting the anonymous pull rate limit on a busy day.`, fix: `Pull base images through an ECR pull through cache rule (ECR Public needs no credentials; Docker Hub needs a secret named \`ecr-pullthroughcache/…\`), or use the same images from ECR Public.` }
  ],
  production: `**Security.** Scanning finds known problems; prevention keeps them out. Use small base images (a headless JRE rather than a full JDK), run as a non-root user, rebuild regularly so base layers pick up patches, and block deployment in the pipeline when Inspector reports a critical finding. Encrypt sensitive repositories with a customer managed KMS key and restrict pushes to the CI role (\`kl-github-deploy\` in Module 11) with an IAM policy, so a laptop can never overwrite production images.

**Cost.** Storage is {{price:ecr.storage.gbmonth}}: twenty releases that share a 156 MB base cost cents a month, but a repository with hundreds of untagged builds of a 1 GB image costs {{cost:ecr.storage.gbmonth * 300}} a month for 300 GB. Enhanced scanning is {{price:inspector.ecr.scan}} per pushed image plus rescans, so a pipeline that pushes 300 images a month spends {{cost:inspector.ecr.scan * 300}} before rescans; scan the repositories you deploy from, not every scratch build. Pulls through a NAT gateway are charged per GB ({{price:vpc.nat.zonal.gb}}) on every task start, while ECR endpoints charge {{price:vpc.endpoint.interface.gb}}.

**Reliability.** Replicate production repositories to ap-south-2 so the disaster recovery Region can start tasks when Mumbai cannot serve images (Module 13), and keep the Region's ECR endpoints in every VPC that runs tasks.`,
  deeper: `### What docker push actually does
The registry API is small. For each layer and the config, the client asks whether the registry already has the digest (\`BatchCheckLayerAvailability\`); if not, it uploads the bytes (\`InitiateLayerUpload\`, \`UploadLayerPart\`, \`CompleteLayerUpload\`). Last, it puts the manifest under a tag (\`PutImage\`). A pull is the reverse: the manifest, then each layer the client does not have, downloaded straight from S3 through a pre-signed link, which is why tasks in private subnets need the S3 gateway endpoint as well as \`ecr.dkr\`. The helper in the example makes exactly these calls.

### Multi-architecture images and lifecycle
An image index (manifest list) for two platforms appears in ECR as one tagged index plus two untagged platform manifests. Lifecycle rules for untagged images do not delete a manifest that an index still references; the child goes only after the index is deleted, so "untagged" rules are safe with multi-architecture builds.

### Signing
ECR integrates with AWS Signer: with **managed signing**, a registry setting, ECR signs each image as it is pushed; with manual signing, the pipeline signs it. The signature is stored in the repository next to the image, so a cluster can check who built an image before running it. KiranaLoop does not need this yet; regulated workloads often do.`,
  interview: {
    answer: `Each service has its own private ECR repository with immutable tags, so a version tag such as 1.6.0 always means one digest and rollbacks are trustworthy; images are tagged with the version and the Git commit, never latest. A lifecycle policy expires untagged images after a week and keeps the newest twenty releases, and I run its preview before every change so it cannot delete what production still uses. Enhanced scanning with Amazon Inspector covers both operating system packages and the Java libraries in the JAR, and rescans when new CVEs appear. Base images come through a pull through cache, which avoids public rate limits and keeps builds working when the upstream is down.`,
    followups: [
      { q: 'Why do Fargate tasks in a private subnet need the S3 gateway endpoint to pull from ECR?', a: 'ECR serves image layers from S3 through pre-signed links. ecr.api and ecr.dkr handle the authentication and the manifest; without a path to S3 the layer downloads time out.' },
      { q: 'Basic or enhanced scanning?', a: 'Basic scanning checks operating system packages on push or on demand at no extra charge. Enhanced scanning uses Inspector to add programming-language packages and continuous rescans, for a fee per scan; for Java services the risky code is usually in the dependencies, so production repositories get enhanced scanning.' }
    ]
  },
  recall: {
    line: 'Image = layers + config + manifest, each named by a SHA-256 digest; tag = movable name unless the repository is IMMUTABLE. Lifecycle: priority, tagStatus, imageCountMoreThan or sinceImagePushed/Pulled, expire or archive, preview first. Basic scan: OS packages. Enhanced: Inspector, OS and language packages, continuous. Pull through cache: upstream copy, refreshed at most every 24 h.',
    cards: [
      { front: 'Tag versus digest', back: 'A tag (1.6.0) is a name that points at a manifest and can move unless tags are immutable. A digest (sha256:…) is the hash of the manifest, so it always means the same bits.' },
      { front: 'What does ImageTagAlreadyExistsException tell you?', back: 'The repository has immutable tags and someone pushed or retagged an image with a tag that already exists. Publish a new version tag instead.' },
      { front: 'Basic versus enhanced ECR scanning', back: 'Basic: AWS scanner, operating system packages, on push or manual, once per 24 hours. Enhanced: Amazon Inspector, OS and programming-language packages, continuous rescans, charged per scan.' }
    ]
  },
  quick: [
    { id: 'm10-l3-q1', type: 'single', stem: 'Which ECR feature guarantees that `kl-catalogue:1.6.0` refers to the same image for as long as it exists?', options: [
      { text: 'Immutable image tags', correct: true, why: 'With IMMUTABLE, a push or retag of an existing tag fails, so the tag cannot be moved to other bits.' },
      { text: 'Scan on push', correct: false, why: 'Scanning reports vulnerabilities; it does not stop a tag from moving.' },
      { text: 'A lifecycle policy', correct: false, why: 'Lifecycle policies delete or archive images; they do not protect tags.' },
      { text: 'A pull through cache rule', correct: false, why: 'It copies upstream images; cached repositories are usually kept mutable so the cache can refresh.' }
    ] },
    { id: 'm10-l3-q2', type: 'multi', stem: 'Which statements about ECR scanning are true? (Choose two.)', options: [
      { text: 'Enhanced scanning uses Amazon Inspector and includes programming-language packages such as the libraries in a JAR', correct: true, why: 'That is the main reason to use it for Java services.' },
      { text: 'Basic scanning can scan an image on push or when you ask, at most once per image every 24 hours', correct: true, why: 'Those are the two basic scanning frequencies and its limit.' },
      { text: 'Basic scanning rescans every image continuously when new CVEs are published', correct: false, why: 'Continuous rescanning is an enhanced scanning feature.' },
      { text: 'Scanning blocks a vulnerable image from being pulled', correct: false, why: 'Scans only report findings; blocking is up to your pipeline or admission controls.' }
    ] },
    { id: 'm10-l3-q3', type: 'short', stem: 'Which AWS CLI command gives you the password that `docker login` needs for your private ECR registry? (Give the command without options.)', accept: ['aws ecr get-login-password', 'ecr get-login-password', 'get-login-password'], explain: 'aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.ap-south-1.amazonaws.com. The password is valid for 12 hours.' }
  ],
  refs: [
    { title: 'Preventing image tags from being overwritten in Amazon ECR (Amazon ECR User Guide)', url: 'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-tag-mutability.html' },
    { title: 'Automate the cleanup of images by using lifecycle policies in Amazon ECR (Amazon ECR User Guide)', url: 'https://docs.aws.amazon.com/AmazonECR/latest/userguide/LifecyclePolicies.html' },
    { title: 'Scan images for software vulnerabilities in Amazon ECR (Amazon ECR User Guide)', url: 'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning.html' }
  ]
}]);
