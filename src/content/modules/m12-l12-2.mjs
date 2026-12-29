// Lesson 12.2 · Container images
export default {
  id: 'l12-2',
  num: '12.2',
  title: 'Container images',
  minutes: 60,
  label: 'Core',
  prereqs: ['l1-8', 'l3-5'],
  simple:
    'A container image is a sealed bundle of your service, the Java runtime and a slice of an operating system, so it runs the same way on a laptop and in production. Spring Boot can split your jar into layers, so a new release ships only the few kilobytes of code that changed instead of every library again. A good image also runs as an ordinary user, is scanned for known vulnerabilities, and tells the platform when it is alive and when it is ready for traffic.',
  analogy: {
    text:
      'Think of a dabbawala\'s tiffin carrier with stacked compartments. The bottom ones hold the rice and dal that are the same every day: the operating system, the Java runtime and your 42 library jars. Only the top compartment, today\'s sabzi, changes: your own classes. A dabbawala who already carries yesterday\'s bottom compartments needs only the new top one. Image layers work the same way: a node that already holds the lower layers downloads only the layer that changed.',
    limit:
      'The analogy breaks at build order: in a Dockerfile a change to one step invalidates the build cache for every step after it, so the order of the `COPY` lines decides how much is rebuilt, while tiffin compartments are independent.',
  },
  how: `#### What is inside a Boot jar

\`./mvnw package\` produces an *uber jar*: one jar that contains its dependencies. The recorded catalogue-service jar is 22.5 MB, with 3 files under \`BOOT-INF/classes/\` (your classes and \`application.properties\`), 42 dependency jars under \`BOOT-INF/lib/\`, and 103 classes of Boot's *loader* at the root. The JVM cannot load classes from a jar inside a jar, so the manifest names \`org.springframework.boot.loader.launch.JarLauncher\` as \`Main-Class\`; the launcher builds a class loader over the nested jars and then calls your \`Start-Class\`. Boot 4.2 made that lookup faster: classes and resources are now read directly from the nested jars instead of opening a URL connection for every nested jar on every lookup. The manifest also points at \`BOOT-INF/layers.idx\`, the index that splits the jar into layers.

#### Layers and jarmode=tools

The default index has four layers, ordered from least to most likely to change: \`dependencies\` (released library versions), \`spring-boot-loader\`, \`snapshot-dependencies\` and \`application\` (your classes and resources). Boot packages \`spring-boot-jarmode-tools\` into the jar, so the jar can run its own tools:

| Command | What it does |
|---|---|
| \`java -Djarmode=tools -jar app.jar list-layers\` | prints the layer names in order |
| \`... extract --layers --launcher --destination extracted\` | one directory per layer, started through \`JarLauncher\`, for a layered Dockerfile |
| \`... extract --destination app\` | \`app/app.jar\` plus \`app/lib/\`: the efficient layout that CDS and the AOT cache need (lesson 12.6) |
| \`... sbom\` | prints the CycloneDX SBOM packaged in the jar (new in 4.2) |

In the recorded run, \`dependencies\` held 22 MB, \`spring-boot-loader\` 648 KB and \`application\` 160 KB, and after a one-line code change only \`application\` changed. That is the point of layering: the registry and every node keep the 22 MB layer, and a release pushes and pulls 160 KB. The SBOM listed 49 components, among them \`pkg:maven/org.apache.tomcat.embed/tomcat-embed-core@11.0.30\`; the starter parent configures the CycloneDX plugin to put it in the jar, and you scan it as in lesson 1.9.

{{diagram:l12-2-layers}}

#### Three ways to build the image

| | Dockerfile | Buildpacks (\`spring-boot:build-image\`) | Jib (\`jib:build\`, \`jib:buildTar\`) |
|---|---|---|---|
| Docker daemon | needed to build | needed: the builder runs in a container | not needed |
| Base image | you choose and patch it | Paketo builder and run image | you choose it, pinned by digest |
| User | whatever you write (\`USER 10001\`) | non-root \`cnb\` | whatever you set (\`10001:10001\` recorded) |
| Layers | one per \`COPY\` | from \`layers.idx\` | dependencies, resources, classes, JVM flags |
| Reproducible | only with care | yes | yes: the same digest twice in the run |
| JVM memory flags | yours | a memory calculator sets them | \`jvmFlags\` (\`-XX:MaxRAMPercentage=75\` recorded) |

A **Dockerfile** gives full control. Use two stages: the first extracts the layers with \`jarmode=tools\`; the second copies them, one \`COPY\` per layer from the most stable to the least, onto a JRE base such as \`eclipse-temurin:25-jre\`, switches to a numeric non-root user, and starts the JVM with an exec-form \`ENTRYPOINT\` so that \`java\` is PID 1 and receives \`SIGTERM\`.

**Buildpacks** turn your jar into an image without a Dockerfile. Boot 4.2 changed the default builder to \`paketobuildpacks/ubuntu-resolute-builder\` (Ubuntu 26.04; before, \`builder-noble-java-tiny\` on 24.04), and the default run image is \`paketobuildpacks/ubuntu-resolute-run-tiny\`, which has no shell. The builder no longer pins the run image, so set both \`builder\` and \`runImage\` to fixed versions for reproducible images. One known problem: releases of the Paketo Spring Boot buildpack before 5.41.0 add Spring Cloud Bindings, which is incompatible with Boot 4.2 and fails at start-up because \`org.springframework.boot.env.EnvironmentPostProcessor\` no longer exists. Buildpack 5.41.0 (20 November 2026) and later skip Bindings for Boot 4.2 applications; the Boot 4.2 release notes still recommend \`BP_SPRING_CLOUD_BINDINGS_DISABLED=true\`, which costs nothing and protects a build that resolves an older buildpack.

**Jib** (3.5.4) builds an OCI image directly from the compiled classes and the dependency jars, with no daemon, which suits CI runners that cannot run Docker. It does not use the Boot loader at all: the recorded entrypoint is \`java -XX:MaxRAMPercentage=75 -cp @/app/jib-classpath-file in.rasoirush.catalogue.CatalogueApplication\`. It sets the creation time to the epoch (1970-01-01), so the same input yields the same digest, which the run proved by building twice.

#### Hardening and scanning

Run as a numeric non-root user, so Kubernetes can enforce \`runAsNonRoot\` and a process that escapes the container does not start as root. Prefer a JRE base without a shell or package manager, pin it by digest, and rebuild deliberately when the base receives security fixes. Scan every image in CI with a scanner such as Trivy, Grype or OSV-Scanner, covering both operating-system packages and jars, and fail the build on fixable critical findings. Keep secrets out of layers: a file copied in stays in the image history even if a later step deletes it.

#### Probes and shutdown

Kubernetes asks three questions. A *startup probe* covers the slow JVM start; until it succeeds, the other two probes do not run. A *liveness probe* (\`/actuator/health/liveness\`) asks whether the process is broken beyond repair; failing it restarts the container. A *readiness probe* (\`/actuator/health/readiness\`) asks whether the pod should receive traffic now; failing it removes the pod from the Service without restarting it. Boot enables both health groups by default (\`management.endpoint.health.probes.enabled=true\`). Keep databases and downstream services out of liveness: if PostgreSQL slows down, restarting every order-service pod turns a slow database into an outage. Graceful shutdown is on by default: on \`SIGTERM\` the server stops accepting connections and lets running requests finish within \`spring.lifecycle.timeout-per-shutdown-phase\` (30 s by default), so set the pod's \`terminationGracePeriodSeconds\` above that.`,
  diagrams: [
    {
      id: 'l12-2-layers',
      type: 'layers',
      title: 'The layers of the catalogue-service image, top to bottom',
      desc:
        'A stack of image layers. At the top, the application layer of 160 KB with the service\'s own classes, which changes in every release. Below it the snapshot-dependencies layer, empty here, then the spring-boot-loader layer of 648 KB, then the dependencies layer of 22 MB holding 42 library jars, which changes only when a library version changes. At the bottom, the base image layers: the Temurin 25 JRE and Ubuntu 26.04. Nodes pull layers by digest, so a node that already has the lower layers downloads only the changed application layer.',
      layers: [
        { label: 'application', sub: '160 KB: your classes, changes every release', kind: 'accent' },
        { label: 'snapshot-dependencies', sub: 'empty in this service', kind: 'muted' },
        { label: 'spring-boot-loader', sub: '648 KB: JarLauncher and friends', kind: 'box' },
        { label: 'dependencies', sub: '22 MB: 42 jars, changes on upgrades', kind: 'box' },
        { label: 'JRE: Temurin 25', sub: 'base image', kind: 'muted' },
        { label: 'OS: Ubuntu 26.04', sub: 'base image', kind: 'muted' },
      ],
      caption: 'A one-line code change ships 160 KB, not 22 MB.',
    },
  ],
  example: {
    intro:
      'Two recorded runs on catalogue-service 1.6.0 (Boot 4.2.1). The first opens the uber jar, lists and extracts its layers with `jarmode=tools`, reads the SBOM, then changes one line of code and checks which layer changed. The second builds an OCI image with Jib into a tar file, without any Docker daemon, inspects its configuration and layers, builds again to compare digests, and repeats the one-line change. Three illustrative tabs show what needs Docker or Kubernetes: a layered non-root Dockerfile, Buildpacks with the 4.2 settings, and probes in a Deployment.',
    tabs: [
      { label: 'Inside the jar and its layers', example: 'm12/l12-2/jarmode-tools' },
      { label: 'An image with Jib, no daemon', example: 'm12/l12-2/jib-image' },
      {
        label: 'Dockerfile (layered, non-root)',
        illustrative: true,
        code: {
          lang: 'dockerfile',
          code: `# Stage 1: split the uber jar into its layers
FROM eclipse-temurin:25-jre AS extract
WORKDIR /build
COPY target/app.jar app.jar
RUN java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

# Stage 2: one COPY per layer, most stable first, then drop root
FROM eclipse-temurin:25-jre
RUN groupadd --system --gid 10001 rasoi && useradd --system --uid 10001 --gid rasoi rasoi
WORKDIR /app
COPY --from=extract /build/extracted/dependencies/ ./
COPY --from=extract /build/extracted/spring-boot-loader/ ./
COPY --from=extract /build/extracted/snapshot-dependencies/ ./
COPY --from=extract /build/extracted/application/ ./
USER 10001:10001
EXPOSE 8080
# Exec form: java is PID 1 and receives SIGTERM for graceful shutdown
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]`,
        },
        why: 'Needs a Docker daemon to build and run; no container runtime works in the build sandbox.',
      },
      {
        label: 'Buildpacks (Boot 4.2)',
        illustrative: true,
        code: {
          lang: 'xml',
          code: `<plugin>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-maven-plugin</artifactId>
  <configuration>
    <image>
      <name>rasoirush/catalogue-service:1.6.0</name>
      <!-- 4.2 defaults; replace latest with fixed versions for reproducible images -->
      <builder>paketobuildpacks/ubuntu-resolute-builder:latest</builder>
      <!-- set runImage too: an explicit builder otherwise selects ubuntu-resolute-run, which has a shell -->
      <runImage>paketobuildpacks/ubuntu-resolute-run-tiny:latest</runImage>
      <env>
        <BP_JVM_VERSION>25</BP_JVM_VERSION>
        <!-- Spring Cloud Bindings fails on Boot 4.2 with Spring Boot buildpack releases before 5.41.0 (4.2 release notes) -->
        <BP_SPRING_CLOUD_BINDINGS_DISABLED>true</BP_SPRING_CLOUD_BINDINGS_DISABLED>
      </env>
    </image>
  </configuration>
</plugin>

<!-- build it with: ./mvnw spring-boot:build-image -->`,
        },
        why: 'Buildpacks run the builder in a container, which this sandbox cannot start.',
      },
      {
        label: 'Probes in a Deployment',
        illustrative: true,
        code: {
          lang: 'yaml',
          code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalogue-service
spec:
  replicas: 3
  selector:
    matchLabels: { app: catalogue-service }
  template:
    metadata:
      labels: { app: catalogue-service }
    spec:
      terminationGracePeriodSeconds: 45          # above Boot's 30 s shutdown phase
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
      containers:
        - name: app
          image: rasoirush/catalogue-service@sha256:932900bab8a0ccd2b252de2ca79b1489fe075a4076885a0dae55ae79b0547c0b
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: "500m", memory: "768Mi" }
            limits: { memory: "768Mi" }
          startupProbe:                            # up to 2 s x 30 = 60 s to start
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 2
            failureThreshold: 30
          livenessProbe:                           # the process only, never the database
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 10
            failureThreshold: 3
          readinessProbe:                          # gates traffic, does not restart
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 5
            failureThreshold: 2
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: ["ALL"] }
          volumeMounts:
            - { name: tmp, mountPath: /tmp }       # Tomcat needs a writable temp directory
      volumes:
        - { name: tmp, emptyDir: {} }`,
        },
        why: 'Needs a Kubernetes cluster; the Docker and Kubernetes course runs one. The image digest is the one Jib recorded.',
      },
    ],
    after:
      'In the jar run, the manifest explains how a plain `java -jar` can start a jar of jars: `Main-Class` is Boot\'s `JarLauncher` and `Start-Class` is your application. The `du` output is the reason layering exists: 22 MB of dependencies against 160 KB of application, and the hash check after the one-line change confirms that only `application` moved. In the Jib run, three details matter in production. `User` is `10001:10001`, not root. `created` is `1970-01-01T00:00:00Z`, which is why the second build produced the identical digest `sha256:9329...`. And after the code change only the `classes` layer changed, while the 20 MB `dependencies` layer kept its digest. Notice also that the image starts the main class directly on a class path (`-cp @/app/jib-classpath-file`), not through `JarLauncher`.',
  },
  tryIt: [
    {
      id: 'l12-2-t1',
      type: 'design',
      prompt:
        'Rasoi Rush\'s shared CI runners cannot run a Docker daemon. Images must be reproducible, run as non-root and start from a base image the platform team patches. Which build do you choose for order-service?',
      options: [
        { text: 'Jib in the Maven build, from a digest-pinned base image, with `<user>10001:10001</user>`, pushing by digest', correct: true, why: 'Right. Jib needs no daemon, produces the same digest for the same input (the recorded run built twice), lets the platform team own the pinned base, and sets a non-root user.' },
        { text: 'Buildpacks with `spring-boot:build-image`, because they need no Dockerfile', correct: false, why: 'Buildpacks run the builder inside a container, so they need a Docker daemon on the runner, which the brief rules out.' },
        { text: 'A Dockerfile built with `docker build` in a privileged CI job', correct: false, why: 'It needs the daemon the runners do not have, and a privileged job is a security risk of its own.' },
        { text: 'Copy the uber jar onto a JRE image as one layer, built by a nightly job on a developer laptop', correct: false, why: 'Every release would ship 22 MB again, builds would depend on one laptop, and nothing would be reproducible.' },
      ],
    },
    {
      id: 'l12-2-t2',
      type: 'fixbug',
      prompt:
        'During every rollout, in-flight checkouts fail and old pods take the full 30-second grace period to disappear. Click the line that causes it.',
      code: `FROM eclipse-temurin:25-jre
WORKDIR /app
COPY target/app.jar app.jar
ENTRYPOINT java -XX:MaxRAMPercentage=75 -jar app.jar`,
      bugLines: [4],
      fix: 'Use the exec form, `ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]`, so the JVM is PID 1 and receives `SIGTERM`. While you are there, add a numeric `USER` and copy the extracted layers instead of the uber jar.',
      why: 'The shell form runs `/bin/sh -c "java ..."`, so the shell is PID 1 and does not pass `SIGTERM` on. The JVM never starts its graceful shutdown and is killed with `SIGKILL` when the grace period ends, taking in-flight requests with it.',
    },
    {
      id: 'l12-2-t3',
      type: 'self',
      prompt:
        'order-service needs PostgreSQL and Kafka, takes up to 40 seconds to start in a 1-CPU pod, and must not drop checkouts during rollouts. Write its probe and shutdown settings (Kubernetes and Boot), then compare with the model.',
      checklist: [
        'A startup probe allows comfortably more than 40 s before the other probes start.',
        'Liveness checks only the process (`/actuator/health/liveness`), never PostgreSQL or Kafka.',
        'Readiness gates traffic and may include dependencies the service cannot work without.',
        '`terminationGracePeriodSeconds` is longer than Boot\'s shutdown phase timeout.',
        'The container starts `java` in exec form, so `SIGTERM` reaches the JVM.',
      ],
      model: `\`\`\`yaml
startupProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 3
  failureThreshold: 30          # up to 90 s
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
  periodSeconds: 5
  failureThreshold: 2
terminationGracePeriodSeconds: 45
\`\`\`

\`\`\`properties
# readiness includes the database; liveness stays process-only
management.endpoint.health.group.readiness.include=readinessState,db
spring.lifecycle.timeout-per-shutdown-phase=30s
\`\`\`

When the pod is told to stop, Boot's graceful shutdown stops accepting new connections and finishes running checkouts within 30 s, inside the 45 s grace period. Kafka is left out of readiness on purpose: order-service can still take orders while the broker recovers, because events go through the outbox (lesson 11.5).`,
    },
  ],
  mistakes: [
    {
      mistake: 'Running the container as root because the base image does.',
      fix: 'Add a numeric `USER 10001:10001` (or Jib\'s `<user>`), and enforce `runAsNonRoot: true` in the pod security context.',
    },
    {
      mistake: 'A shell-form `ENTRYPOINT` or a wrapper script that starts `java` without `exec`.',
      fix: 'Use the exec form, or end the script with `exec java ...`, so the JVM receives `SIGTERM` and graceful shutdown runs.',
    },
    {
      mistake: 'Copying the uber jar as a single layer, so every release ships all 22 MB of dependencies again.',
      fix: 'Extract the layers with `jarmode=tools`, or let Buildpacks or Jib layer the image; keep the application layer last.',
    },
    {
      mistake: 'Checking the database in the liveness probe.',
      fix: 'Liveness covers the process only. Put critical dependencies in readiness, if anywhere, and use a startup probe for the slow start.',
    },
    {
      mistake: 'Building from `:latest` base and run images and trusting the result to be the same next week.',
      fix: 'Pin base images by digest (Boot 4.2\'s builder no longer pins the run image), rebuild when the base gets fixes, and scan every build.',
    },
    {
      mistake: 'Setting only `builder` in the Boot plugin and shipping an image that suddenly has a shell.',
      fix: 'An explicit builder makes Boot 4.2 use the builder\'s run image, `ubuntu-resolute-run`, which includes a shell. Set `runImage` as well, for example `ubuntu-resolute-run-tiny`.',
    },
  ],
  production:
    'Rasoi Rush builds every service image in CI with Jib, from a JRE base pinned by digest, as user 10001, and pushes it by digest; manifests reference the digest, never a tag, so a rollback runs exactly the bytes that ran before. A weekly job bumps the base digest after the platform team has tested it, and the scan gate (an image scanner plus OSV-Scanner on the jar SBOM, as in lesson 1.9) fails the build on fixable critical findings. Layering pays off in deploy time and registry storage: ten releases a day of a 160 KB application layer instead of 22 MB. New nodes added by the cluster autoscaler still pull everything, so keep base images small and shared across services. On the night of the IPL final, the first scale-out revealed that a startup probe with a 30-second budget was too tight for pods on freshly added, busy nodes; liveness then killed pods that were still starting, which slowed the scale-out further. The fix was a 60-second startup probe and faster starts (lesson 12.6). Run with `readOnlyRootFilesystem`, all capabilities dropped and no shell; debug with an ephemeral container (`kubectl debug`) rather than a shell baked into the image. Keep `/actuator` on a management port; if the probes must answer on the main port, `management.endpoint.health.probes.add-additional-paths=true` adds `/livez` and `/readyz` there.',
  deeper:
    'Why the exec form matters: the kernel delivers `SIGTERM` to PID 1 of the container, and PID 1 gets no default signal handlers, so a shell that does not forward signals leaves the JVM running until `SIGKILL`. The JVM turns `SIGTERM` into its shutdown hooks; Boot\'s hook closes the application context, and graceful shutdown is one `SmartLifecycle` phase inside it. Images are content-addressed: a manifest lists layer digests, and an image index can list one manifest per platform (amd64 and arm64), which Jib builds with `<platforms>` and Buildpacks with `imagePlatform`. You can define your own layers in the Boot plugin (a `layers.xml` file), for example to put company libraries that change weekly into a layer between `dependencies` and `application`. With `--launcher`, the extracted directories are started through `JarLauncher` from the working directory; without it, `java -jar app.jar` in the extracted layout reads `lib/` through the manifest\'s `Class-Path`, which is the layout the AOT cache requires. Boot 4.2 also lets Buildpacks keep the build cache in a registry image instead of a local volume, which helps ephemeral CI runners.',
  interview: {
    answer:
      'I build images in layers, so a release ships only what changed. A Boot jar carries an index with four layers, and `java -Djarmode=tools -jar app.jar extract --layers` splits it; in our run the dependencies were 22 MB and the application 160 KB, so a one-line change pushed 160 KB. On CI runners without a Docker daemon I use Jib, which also gives reproducible digests; otherwise Buildpacks or a two-stage Dockerfile. Either way the image runs as a numeric non-root user, the base is pinned by digest, and CI scans it. The JVM must be PID 1 with an exec-form entrypoint so SIGTERM triggers graceful shutdown. Liveness checks only the process, readiness gates traffic, and a startup probe covers the slow start.',
    followUps: [
      {
        q: 'Why should liveness not check the database?',
        a: 'A failed liveness probe restarts the container. If PostgreSQL slows down, every pod fails liveness and restarts at once, which turns a slow database into a full outage. Dependencies belong in readiness, if anywhere.',
      },
      {
        q: 'Buildpacks or Jib?',
        a: 'Buildpacks give a curated, patched base and a memory calculator without a Dockerfile, but need a Docker daemon. Jib needs no daemon and builds reproducible images from classes and jars on any base I pin, so on daemonless CI runners I choose Jib.',
      },
    ],
  },
  recall: {
    line: 'Boot jar = loader + BOOT-INF/classes + BOOT-INF/lib + layers.idx; jarmode=tools list-layers, extract, sbom; Dockerfile, Buildpacks (4.2: ubuntu-resolute) or Jib; non-root, pinned, scanned; exec-form entrypoint; liveness is not readiness.',
    cards: [
      { front: 'Which four layers does Boot\'s default `layers.idx` define, in order?', back: '`dependencies`, `spring-boot-loader`, `snapshot-dependencies`, `application`: from least to most likely to change, so a code change rebuilds only the last one.' },
      { front: 'What is the default Buildpacks builder in Boot 4.2?', back: '`paketobuildpacks/ubuntu-resolute-builder` (Ubuntu 26.04), replacing `builder-noble-java-tiny`; the default run image is `ubuntu-resolute-run-tiny`, which has no shell.' },
      { front: 'Why must a container start the JVM with an exec-form `ENTRYPOINT`?', back: 'So `java` is PID 1 and receives `SIGTERM`. With the shell form, `/bin/sh` receives it, the JVM is killed with `SIGKILL` at the end of the grace period, and graceful shutdown never runs.' },
      { front: 'What happens when a liveness probe fails, and when a readiness probe fails?', back: 'Liveness: the kubelet restarts the container. Readiness: the pod is removed from the Service endpoints but keeps running.' },
    ],
  },
  quick: [
    {
      id: 'l12-2-q1',
      type: 'single',
      prompt: 'You upgrade Jackson from 3.1.8 to 3.1.9 in catalogue-service and rebuild. Which Boot layer changes?',
      options: [
        { text: '`dependencies`', correct: true, why: 'Released library versions live there; your code did not change, so `application` keeps its digest.' },
        { text: '`application`', correct: false, why: 'It holds your classes and resources, which are unchanged.' },
        { text: '`spring-boot-loader`', correct: false, why: 'The loader changes only with the Boot version.' },
        { text: 'All four layers', correct: false, why: 'Layers are independent archives; only the one whose content changed gets a new digest.' },
      ],
    },
    {
      id: 'l12-2-q2',
      type: 'multi',
      prompt: 'Which statements about Jib are true? Select all that apply.',
      options: [
        { text: 'It builds an image without a Docker daemon.', correct: true, why: 'It writes layers and the manifest itself and pushes them to a registry or a tar file.' },
        { text: 'The same input produces the same image digest.', correct: true, why: 'It uses fixed timestamps (the epoch); the recorded run built twice and got identical digests.' },
        { text: 'It starts the application through Boot\'s `JarLauncher`.', correct: false, why: 'The recorded entrypoint runs the main class on a class path file: `-cp @/app/jib-classpath-file`.' },
        { text: 'It can set a non-root user for the container.', correct: true, why: 'The recorded image runs as `10001:10001`.' },
      ],
    },
    {
      id: 'l12-2-q3',
      type: 'short',
      prompt: 'Which build-time environment variable disables Spring Cloud Bindings in a Paketo Buildpacks build, as the Boot 4.2 release notes recommend?',
      accept: ['BP_SPRING_CLOUD_BINDINGS_DISABLED', 'BP_SPRING_CLOUD_BINDINGS_DISABLED=true', '/^BP_SPRING_CLOUD_BINDINGS_DISABLED(\\s*=\\s*true)?$/i'],
      answer: '`BP_SPRING_CLOUD_BINDINGS_DISABLED=true`.',
      why: 'Spring Boot buildpack releases before 5.41.0 add Spring Cloud Bindings, which fails on Boot 4.2 because a class it extends no longer exists; 5.41.0 and later skip it, and the 4.2 release notes recommend disabling it either way.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Dockerfiles and jarmode=tools', url: 'https://docs.spring.io/spring-boot/reference/packaging/container-images/dockerfiles.html' },
    { title: 'Spring Boot Maven plugin: packaging OCI images', url: 'https://docs.spring.io/spring-boot/maven-plugin/build-image.html' },
    { title: 'Kubernetes: configure liveness, readiness and startup probes', url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/' },
  ],
};
