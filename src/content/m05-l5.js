/* Lesson 5.5: purchase options, Spot, Savings Plans and Graviton (On-Demand, Compute and EC2 Instance
   Savings Plans, Reserved Instances, Spot interruptions and allocation strategies, mixed-instance groups,
   Graviton for Java and how to benchmark it, Compute Optimizer, what the Free plan blocks). */
COURSE.addLessons('m05', [{
  id: 'm05-l5',
  num: '5.5',
  title: 'Purchase options, Spot, Savings Plans and Graviton',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m05-l4', 'm01-l4'],
  exam: ['4.2', '3.2'],
  simple: `The same EC2 instance can be paid for in several ways. On-Demand charges by the second with no promise; a Savings Plan or a Reserved Instance gives a lower rate in return for a one- or three-year commitment; a Spot Instance uses spare capacity at a large discount, but AWS can take it back with two minutes' warning. Graviton instances, built on AWS's own Arm processors, often run the same Java code for less money, and a fair benchmark tells you how much less.`,
  analogy: {
    text: `Think of how the distribution centre DS-HYD-0007 hires transport. A tempo booked by the trip costs the most but needs no notice (On-Demand). A yearly contract for a fixed number of driver-hours every day is much cheaper per hour, and you pay for those hours even on a quiet Sunday (a Savings Plan). Empty seats on a tempo already heading your way are cheapest of all, but the owner can take them back at short notice when a full-fare customer turns up (Spot).`,
    limit: `A transporter quotes one fare per trip; Spot capacity and price differ for every instance type in every Availability Zone, so being flexible about which instance you get is what makes Spot dependable.`
  },
  how: [
    `### Four ways to pay for the same instance
Purchase options are billing arrangements: an m8g.large is the same machine however you pay for it.`,
    { type: 'table', caption: 'Purchase options for EC2, and when KiranaLoop uses each', head: ['Option', 'You commit to', 'Discount on On-Demand', 'Can AWS take it back?', 'Use it for'], rows: [
      ['{{term:On-Demand Instance}}', 'Nothing. Linux instances are billed per second, with a 60-second minimum', 'None', 'No', 'New or unmeasured workloads, short peaks, everything on day one'],
      ['Compute Savings Plan', 'A USD amount per hour for 1 or 3 years', 'Up to 66%', 'No', 'The always-on floor of EC2, Fargate and Lambda, across any family, size, Region and OS'],
      ['EC2 Instance Savings Plan', 'A USD amount per hour for one family in one Region, such as m8g in Mumbai', 'Up to 72%', 'No', 'A floor you are sure will stay on that family; size, OS and tenancy can still change'],
      ['{{term:Reserved Instance}}', 'One configuration (instance type, Region, tenancy, platform) for 1 or 3 years, Standard or Convertible', 'Up to 72%; Convertible less', 'No', 'Older estates; for EC2, AWS recommends Savings Plans instead. Only a zonal RI also reserves capacity'],
      ['{{term:Spot Instance}}', 'Nothing', 'Large, and different for each pool', 'Yes, with a two-minute warning', 'Stateless work that tolerates interruption and can use several instance types']
    ] },
    `Commitments apply automatically to matching usage, hour by hour; they are not attached to particular instances. You cannot cancel a Reserved Instance, and a Savings Plan's terms cannot be changed after purchase.

### Savings Plans: commit to the floor, not the peak
A {{term:Savings Plans}} commitment is an amount per hour of usage at the plan's discounted rates, billed for every hour of the term whether you use it or not. Usage above it is billed On-Demand. That gives a simple rule: if the plan rate is 0.7 × On-Demand, each instance's worth of commitment pays off only if that instance runs in more than 70% of the hours. KiranaLoop's catalogue fleet runs two instances all day and six in the evening rush, so the rush instances are On-Demand or Spot work, never commitment.

Choose the plan type by how sure you are. A Compute Savings Plan survives a move from m7i to m8g, a resize and even a move to Fargate. An EC2 Instance Savings Plan discounts more but only one family in one Region, so buy it after the Graviton decision. All Upfront saves the most and No Upfront the least, and three-year terms beat one-year terms. Buy in steps after rightsizing, because a plan bought for today's oversized fleet locks the waste in.`,
    { type: 'callout', kind: 'warn', md: `**What the Free plan blocks.** The {{term:Free plan}} excludes {{fact:values.freePlan.blocked}}. So you cannot buy a Savings Plan or a Reserved Instance until you upgrade to the Paid plan. EC2 launches are limited to {{fact:values.freePlan.eligibleInstanceTypes}}, so m8g.large, m7i.large and the mixed-instances group below need the Paid plan. AWS's plan pages say nothing about Spot; the only Spot Instances you could request are of those eligible types. You can still model every option and run the benchmark on t4g.small against t3.small for a first impression, remembering that burstable credits ({{lesson:m05-l1}}) distort long runs.` },
    `### Spot: spare capacity with a two-minute warning
A {{term:Spot Instance}} runs on capacity EC2 is not using. Each instance type in each AZ is a separate **Spot pool**: its price moves slowly with long-term supply and demand, while its spare capacity changes by the minute. When EC2 needs the capacity back, it sends an interruption notice two minutes before it stops or terminates the instance, as an EventBridge event (\`EC2 Spot Instance Interruption Warning\`) and as \`spot/instance-action\` in the instance metadata, which AWS suggests checking every 5 seconds. A **rebalance recommendation** can arrive earlier, and a group with **Capacity Rebalancing** turned on uses it to launch a replacement before the interruption.

An **allocation strategy** picks the pools. AWS recommends \`price-capacity-optimized\`: the pools least likely to be interrupted, and the cheapest of those. \`capacity-optimized\` ignores price, \`capacity-optimized-prioritized\` follows your order where it can, and \`lowest-price\` carries the highest interruption risk, so AWS advises against it.

A **mixed-instances group** combines both options in one Auto Scaling group: an On-Demand base, a percentage of On-Demand above the base, and a list of instance types. Every type must match the AMI's architecture unless its override names its own launch template, and a warm pool is not allowed. The run below builds the catalogue fleet that way: two On-Demand instances (the Savings Plan floor), then 25% On-Demand and 75% Spot across four Graviton types in two AZs, which makes eight Spot pools.`,
    { type: 'diagram', id: 'm05-l5-d1', title: 'How the catalogue fleet is paid for at the evening peak (six instances)', desc: 'The mixed-instances group kl-catalogue-mixed runs six instances at the evening peak. Its base capacity of two On-Demand instances, one per AZ, is covered by the Savings Plan commitment. Above the base, 25% is On-Demand (one instance, billed at the On-Demand rate per second) and 75% is Spot (three instances, billed at the Spot price of their pool). The Spot instances are drawn from eight Spot pools (four Graviton instance types in two AZs), and the price-capacity-optimized allocation strategy picks the pools least likely to be interrupted and then the cheapest. Capacity Rebalancing replaces Spot instances early when a rebalance recommendation arrives, and an interruption notice gives two minutes to drain an instance.', w: 4, h: 3,
      nodes: [
        { id: 'sp', label: 'Savings Plan', sub: 'hourly commitment', icon: 'cost', at: [0, 0] },
        { id: 'od', label: 'On-Demand rate', sub: 'billed per second', icon: 'cost', at: [0, 1] },
        { id: 'spot', label: 'Spot price', sub: 'per pool, changes slowly', icon: 'cost', at: [0, 2] },
        { id: 'base', label: 'Base: 2 On-Demand', sub: 'one per AZ, always on', icon: 'instance', at: [1, 0], tone: 'ok' },
        { id: 'odx', label: 'Above base: 25%', sub: '1 On-Demand', icon: 'instance', at: [1, 1] },
        { id: 'spx', label: 'Above base: 75%', sub: '3 Spot', icon: 'instance', at: [1, 2], tone: 'accent' },
        { id: 'reb', label: 'Capacity Rebalancing', sub: 'replaces at-risk Spot early', icon: 'asg', at: [2, 1] },
        { id: 'pools', label: 'Eight Spot pools', sub: '4 Graviton types × 2 AZs', icon: 'cluster', at: [2, 2] },
        { id: 'notice', label: 'Interruption notice', sub: '2 minutes: EventBridge, IMDS', icon: 'alarm', at: [3, 1], tone: 'bad' },
        { id: 'pco', label: 'price-capacity-optimized', sub: 'safest pools, then cheapest', icon: 'workflow', at: [3, 2] }
      ],
      edges: [
        { from: 'sp', to: 'base', label: 'covers' },
        { from: 'od', to: 'odx', label: 'billed' },
        { from: 'spot', to: 'spx', label: 'billed' },
        { from: 'spx', to: 'pools', label: 'drawn from' },
        { from: 'pco', to: 'pools', label: 'picks' },
        { from: 'reb', to: 'spx', label: 'replace early', style: 'dashed' },
        { from: 'notice', to: 'reb', label: 'or drain in 2 min', style: 'dotted' }
      ] },
    { type: 'code', lang: 'bash', caption: 'AWS Emulator: the catalogue fleet as a mixed-instances group (a hidden setup step creates two subnets and the arm64 template kl-catalogue-lt)', code: `# The candidates: four Graviton types with 2 vCPUs, and one x86 type for comparison
aws ec2 describe-instance-types --instance-types m8g.large m7g.large c8g.large r8g.large m7i.large \\
  --query 'InstanceTypes[].[InstanceType,ProcessorInfo.SupportedArchitectures[0],VCpuInfo.DefaultCores,VCpuInfo.DefaultThreadsPerCore,MemoryInfo.SizeInMiB]' --output text | sort
# Two On-Demand instances always; above that 25% On-Demand and 75% Spot, from four types in two AZs
cat > mixed.json <<'EOF'
{
  "LaunchTemplate": {
    "LaunchTemplateSpecification": { "LaunchTemplateName": "kl-catalogue-lt", "Version": "1" },
    "Overrides": [
      { "InstanceType": "m8g.large" }, { "InstanceType": "m7g.large" },
      { "InstanceType": "c8g.large" }, { "InstanceType": "r8g.large" }
    ]
  },
  "InstancesDistribution": {
    "OnDemandBaseCapacity": 2,
    "OnDemandPercentageAboveBaseCapacity": 25,
    "OnDemandAllocationStrategy": "prioritized",
    "SpotAllocationStrategy": "price-capacity-optimized"
  }
}
EOF
aws autoscaling create-auto-scaling-group --auto-scaling-group-name kl-catalogue-mixed --min-size 2 --max-size 10 --desired-capacity 6 \\
  --vpc-zone-identifier "$(cat subnets.txt)" --capacity-rebalance --mixed-instances-policy file://mixed.json
sleep 2
IDS=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-mixed --query 'AutoScalingGroups[0].Instances[].InstanceId' --output text)
aws ec2 describe-instances --instance-ids $IDS --query 'Reservations[].Instances[].[InstanceType,InstanceLifecycle || \`on-demand\`,Placement.AvailabilityZone]' --output text | sort
# An x86 type in the overrides of an arm64 template is rejected
aws autoscaling update-auto-scaling-group --auto-scaling-group-name kl-catalogue-mixed --mixed-instances-policy \\
  '{"LaunchTemplate":{"LaunchTemplateSpecification":{"LaunchTemplateName":"kl-catalogue-lt","Version":"1"},"Overrides":[{"InstanceType":"m8g.large"},{"InstanceType":"m7i.large"}]}}'
# So is a warm pool, because the group requests Spot
aws autoscaling put-warm-pool --auto-scaling-group-name kl-catalogue-mixed --pool-state Stopped --min-size 1
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-mixed \\
  --query 'AutoScalingGroups[0].[CapacityRebalance,MixedInstancesPolicy.InstancesDistribution.SpotAllocationStrategy,DesiredCapacity]' --output text`,
      run: { id: 'm05-l5-mixed', env: 'emulator', transcript: true, setup: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
B=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
echo "$A,$B" > subnets.txt
AMI_ID=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text)
aws ec2 create-launch-template --launch-template-name kl-catalogue-lt --version-description "kl-catalogue 1.4.0" --launch-template-data "{\\"ImageId\\":\\"$AMI_ID\\",\\"InstanceType\\":\\"m8g.large\\",\\"MetadataOptions\\":{\\"HttpTokens\\":\\"required\\"}}" > /dev/null` } },
    `The emulator fills every pool with m8g.large; in AWS, \`price-capacity-optimized\` spreads Spot across the pools with the most spare capacity.

### Graviton for Java
{{term:AWS Graviton}} processors are AWS's own Arm64 chips: Graviton2 in t4g, Graviton3 in m7g and c7g, Graviton4 in m8g and c8g, Graviton5 in m9g and c9g ({{lesson:m05-l1}}). Java bytecode runs unchanged; everything native must change:

- an arm64 AMI (\`al2023-ami-kernel-default-arm64\`) and an arm64 JDK; Corretto 25 has aarch64 packages, and AWS's Graviton guide recommends JDK 17 or newer;
- JARs with native code (JNI), such as Netty's native transports, compression codecs and embedded databases; AWS's Porting Advisor for Graviton finds them in a Maven project;
- container images, which must also be built for linux/arm64.

One hardware fact changes how you test. On Graviton each vCPU is a physical core (\`DefaultThreadsPerCore\` is 1, as the run shows); the two vCPUs of an m7i.large are two hyperthreads of one core. Graviton keeps scaling to higher CPU utilisation, so compare the two near the load where latency breaks, not at 20% CPU.

### Benchmark, rightsize, then commit
A fair benchmark runs the same JAR, JDK version and flags (a fixed heap, \`-Xms\` equal to \`-Xmx\`) on the same size (m8g.large and m7i.large both have 2 vCPUs and 8 GiB), warms up the JIT before measuring, repeats each measurement and reports the median with its spread. Divide throughput by the hourly price ({{price:ec2.m8g.large.hour}} for m8g.large, {{price:ec2.m7i.large.hour}} for m7i.large), then confirm with a load test of the real service at your latency target, as in the lab.

{{term:AWS Compute Optimizer}} makes this a habit. Once you opt in, it analyses 14 days of CloudWatch metrics for each instance and Auto Scaling group (at least 30 hours are needed), classifies each as \`Underprovisioned\`, \`Overprovisioned\` or \`Optimized\` (its finding names), and with the **Graviton (aws-arm64)** CPU architecture preference shows the price and performance risk of an Arm alternative. It sees memory only if the CloudWatch agent publishes it. The order that saves the most: rightsize, move to Graviton, commit to the remaining floor, then run the flexible part on Spot.`
  ],
  examples: [
    {
      title: 'Find the Savings Plan commitment that pays for itself',
      intro: `A planning model in Python. It counts the catalogue fleet's m8g.large instances in each hour of a typical day, then works out the monthly cost of every possible commitment in **On-Demand instance-hours** (1.0 is one instance for one hour at the On-Demand rate), so no price is typed into the code. The plan rate is the unknown: the script tries 0.60, 0.70 and 0.80 of On-Demand, and the text after it turns the answer into money.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `# The catalogue fleet on m8g.large: instances running in each hour of a typical day (IST)
profile = [2] * 7 + [3] * 10 + [6] * 5 + [3] * 2   # 00-07 night, 07-17 day, 17-22 evening rush, 22-24
assert len(profile) == 24
DAYS = 30
on_demand = sum(profile) * DAYS          # instance-hours a month if every hour is On-Demand


def month_cost(commit, rate):
    """Monthly cost in On-Demand instance-hours. The plan bills commit x rate every hour,
    used or not; usage above the commitment is billed at the On-Demand rate (1.0)."""
    return DAYS * sum(commit * rate + max(0, used - commit) for used in profile)


print(f"All On-Demand: {on_demand} instance-hours a month")
print("Share of the day in which at least N instances run:")
for n in range(1, max(profile) + 1):
    share = sum(used >= n for used in profile) / len(profile)
    print(f"  N = {n}: {share:4.0%}")

for rate in (0.60, 0.70, 0.80):   # plan rate as a fraction of On-Demand: read yours from the pricing page
    costs = {commit: month_cost(commit, rate) for commit in range(max(profile) + 1)}
    best = min(costs, key=costs.get)
    print()
    print(f"Plan rate {rate:.2f} x On-Demand: commitment (instances) -> monthly cost")
    for commit, cost in costs.items():
        note = "   <- cheapest" if commit == best else ""
        print(f"  {commit} -> {cost:6.0f} instance-hours ({cost / on_demand:6.1%} of On-Demand){note}")`, run: { id: 'm05-l5-commit', env: 'python' } }
      ],
      after: `Read the share table first: two instances run all day, a third runs 71% of the day and the rush instances 21%. A unit of commitment pays when its share is higher than the plan rate, and the cost tables agree: at 0.60 and 0.70 the cheapest commitment is three instances (at 0.70 by a small margin, within half a percent of two), at 0.80 it is two. At every rate, committing to the peak of six costs more than having no plan at all.

In money, at the m8g.large On-Demand price of {{price:ec2.m8g.large.hour}}: all On-Demand is {{cost:ec2.m8g.large.hour * 2400}} a month, a three-instance commitment at 0.70 brings it to about {{cost:ec2.m8g.large.hour * 1962}}, and committing to six raises it to {{cost:ec2.m8g.large.hour * 3024}}. The same month on m7i.large On-Demand would cost {{cost:ec2.m7i.large.hour * 2400}}, so if one m8g.large does the work of one m7i.large (the second example shows how to find out), the Graviton move saves more than the plan. Your real plan rate is on the Savings Plans pricing page for m8g.large in Asia Pacific (Mumbai), for your term and payment option.`
    },
    {
      title: 'Benchmark the same Java code on x86 and on Graviton',
      intro: `A single-file Java 25 harness that you can copy to any instance and run with \`java KlBench.java\`. Its unit of work is catalogue-style: price a 40-line order with GST in \`BigDecimal\`, render it as JSON and hash it with SHA-256. It runs warm-up rounds first so that the JIT has compiled the hot code, then five measured rounds of one second, on one thread and on every vCPU, and reports the median and the spread. The output below is from this course's build machine, not from an EC2 instance.`,
      tabs: [
        { label: 'Java', lang: 'java', code: `import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.LongAdder;

/** CPU benchmark of catalogue-style work: price a 40-line order with GST, render it as JSON, hash it. */
public class KlBench {
    record Line(String sku, int qty, BigDecimal unitPrice, BigDecimal gstRate) {}

    static final List<Line> ORDER = order(40);
    static volatile long sink;   // results land here so the JIT cannot skip the work

    static List<Line> order(int lines) {
        Random random = new Random(42);   // fixed seed: the same order on every machine
        BigDecimal[] gst = { new BigDecimal("0.05"), new BigDecimal("0.12"), new BigDecimal("0.18") };
        List<Line> list = new ArrayList<>();
        for (int i = 0; i < lines; i++) {
            list.add(new Line("PR-%05d".formatted(random.nextInt(100_000)), 1 + random.nextInt(24),
                BigDecimal.valueOf(1_000 + random.nextInt(90_000), 2), gst[random.nextInt(gst.length)]));
        }
        return list;
    }

    static String q(String s) { return '"' + s + '"'; }

    /** One operation: what the catalogue service does for one order. */
    static long priceOrder(MessageDigest sha256) {
        StringBuilder json = new StringBuilder(4096).append('{')
            .append(q("orderId")).append(':').append(q("ORD-2026-000187")).append(',')
            .append(q("storeId")).append(':').append(q("ST-PUN-0042")).append(',')
            .append(q("lines")).append(":[");
        BigDecimal total = BigDecimal.ZERO;
        for (Line line : ORDER) {
            BigDecimal net = line.unitPrice().multiply(BigDecimal.valueOf(line.qty()));
            BigDecimal tax = net.multiply(line.gstRate()).setScale(2, RoundingMode.HALF_UP);
            total = total.add(net).add(tax);
            json.append('{').append(q("sku")).append(':').append(q(line.sku()))
                .append(',').append(q("qty")).append(':').append(line.qty())
                .append(',').append(q("net")).append(':').append(net.toPlainString())
                .append(',').append(q("gst")).append(':').append(tax.toPlainString()).append("},");
        }
        json.setLength(json.length() - 1);
        json.append("],").append(q("totalInr")).append(':').append(total.toPlainString()).append('}');
        byte[] digest = sha256.digest(json.toString().getBytes(StandardCharsets.UTF_8));
        return digest[0] + json.length();
    }

    /** Runs priceOrder on the given number of threads for millis ms; returns orders per second. */
    static double round(ExecutorService pool, int threads, long millis) throws Exception {
        AtomicBoolean stop = new AtomicBoolean();
        LongAdder done = new LongAdder();
        List<Future<?>> workers = new ArrayList<>();
        for (int t = 0; t < threads; t++) {
            workers.add(pool.submit(() -> {
                MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
                long local = 0;
                long count = 0;
                while (!stop.get()) { local += priceOrder(sha256); count++; }
                done.add(count);
                sink += local;
                return null;
            }));
        }
        long start = System.nanoTime();
        Thread.sleep(millis);
        stop.set(true);
        for (Future<?> worker : workers) worker.get();
        return done.sum() / ((System.nanoTime() - start) / 1e9);
    }

    public static void main(String[] args) throws Exception {
        int cpus = Runtime.getRuntime().availableProcessors();
        System.out.printf("machine: os.arch=%s, %d vCPUs visible to the JVM%n", System.getProperty("os.arch"), cpus);
        System.out.printf("JVM: %s %s, max heap %d MiB, GC %s%n", System.getProperty("java.vm.vendor"), Runtime.version(),
            Runtime.getRuntime().maxMemory() >> 20,
            ManagementFactory.getGarbageCollectorMXBeans().stream().map(GarbageCollectorMXBean::getName).toList());
        ExecutorService pool = Executors.newFixedThreadPool(cpus);
        for (int threads : new int[] { 1, cpus }) {
            for (int i = 0; i < 3; i++) round(pool, threads, 1_000);   // warm-up rounds: the JIT compiles priceOrder
            double[] rounds = new double[5];
            for (int i = 0; i < rounds.length; i++) rounds[i] = round(pool, threads, 1_000);
            double[] sorted = rounds.clone();
            Arrays.sort(sorted);
            double median = sorted[sorted.length / 2];
            System.out.printf("%d thread(s): median %,.0f orders/s (%,.0f per thread), spread %.1f%% over %d rounds%n",
                threads, median, median / threads, 100 * (sorted[sorted.length - 1] - sorted[0]) / median, rounds.length);
        }
        pool.shutdown();
        System.out.println("work kept by the JIT (checksum is non-zero): " + (sink != 0));
    }
}`, run: { id: 'm05-l5-bench', env: 'java', timeout: 240 } }
      ],
      after: `These are this build machine's numbers: an x86_64 server (the JVM reports \`amd64\`) with the vCPU count shown, running Corretto 25. Treat them as a sample of the output, not as a result for any EC2 instance type. Notice that the all-thread line does not reach the 1-thread figure times the vCPU count: shared cores, caches and memory bandwidth cost something, which is exactly what you are measuring.

To compare for real, launch an m8g.large from the arm64 AL2023 AMI and an m7i.large from the x86_64 one, install the same Corretto 25 on both, and run \`java -Xms2g -Xmx2g KlBench.java\` three times on each. Compare the medians of the 2-thread line: on the m7i.large those two threads share one physical core, on the m8g.large they have a core each. Price-performance is orders per second divided by the hourly price: if the Graviton result per dollar is higher, it is cheaper per request. Then confirm with the real service under load, because a micro-benchmark leaves out the network, the garbage collector under pressure and the native libraries.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: 'A reporting fleet runs 4 instances from 09:00 to 21:00 (12 hours) and 1 instance for the other 12 hours, every day. The Savings Plan rate for its family is 0.65 × On-Demand. How many instances\' worth of commitment gives the lowest monthly cost?', options: [
      { text: '1', correct: true, why: 'The first instance runs 100% of the hours, more than 0.65, so it pays. The second, third and fourth run only 50% of the hours, less than 0.65, so committing to them costs more than paying On-Demand for those 12 hours.' },
      { text: '2', correct: false, why: 'The second instance runs in only half the hours. Its commitment costs 0.65 for all 24 hours but saves 1.0 for only 12: 15.6 against 12 instance-hours a day.' },
      { text: '4', correct: false, why: 'Committing to the peak pays 0.65 × 4 for 24 hours (62.4 instance-hours a day), more than the 60 instance-hours a day that pure On-Demand costs.' },
      { text: 'None, because the usage varies', correct: false, why: 'Variable usage still has a floor. The one always-on instance is a perfect commitment.' }
    ] },
    { type: 'mcq', multi: true, prompt: 'Which KiranaLoop workloads are good Spot candidates? Select all that apply.', options: [
      { text: 'Generating invoice PDFs from a queue, where each job checkpoints and a failed job is retried', correct: true, why: 'Small, retryable units of work lose at most one job per interruption.' },
      { text: 'The catalogue web tier above its On-Demand base, across four Graviton types and two AZs with Capacity Rebalancing', correct: true, why: 'Stateless instances behind an ALB, with many pools and an On-Demand base, absorb interruptions; the two-minute notice covers draining.' },
      { text: 'The single self-managed PostgreSQL instance that holds the orders', correct: false, why: 'An interruption would take the only copy of the data offline. Stateful single instances belong on On-Demand (or a managed database).' },
      { text: 'CI build agents for the kiranaloop-platform repository', correct: true, why: 'A build that is interrupted can be rerun; build agents are a classic Spot workload.' }
    ] },
    { type: 'open', prompt: 'Write a one-page plan to decide whether the catalogue service should move from m7i.large to m8g.large. Say what you will run, on what, how you make the comparison fair, and what number decides.', checklist: [
      'The arm64 AMI and an arm64 build of the same JDK (Corretto 25) on the Graviton side',
      'A check for native code in the JARs and for arm64 container images',
      'The same JAR, flags and fixed heap, on the same size (2 vCPUs, 8 GiB)',
      'Warm-up before measuring, several runs, median and spread',
      'A load test of the real service at the latency target, not only a micro-benchmark',
      'Price-performance (throughput divided by the hourly price) as the deciding number',
      'A rollout plan: a new template version and an instance refresh with checkpoints'
    ], model: `**Prepare.** Scan the build with Porting Advisor for Graviton and check every JAR for native libraries; confirm Netty and any compression or database driver ship aarch64 builds. Create a launch template version from \`al2023-ami-kernel-default-arm64\` with Corretto 25 installed the same way as on x86.

**Run.** On one m8g.large and one m7i.large in the same AZ, run KlBench three times with \`-Xms2g -Xmx2g\` to compare CPU-bound work. Then deploy the real JAR on both behind a test target group and drive it from a separate instance with a load generator, raising the rate until p99 latency crosses the 200 ms target; record the highest rate each sustains.

**Decide.** Divide each sustained rate by the instance's hourly price; the higher requests-per-dollar wins. Also check CPU at that rate: Graviton usually runs hotter before latency breaks, so its target tracking value may move up.

**Roll out.** Add the arm64 version to the template, run an instance refresh with a checkpoint at 50% and the 5xx alarm, and watch latency for one evening rush before completing.` }
  ],
  mistakes: [
    { mistake: 'Sizing a Savings Plan from the peak (six instances during the evening rush). The commitment bills every hour, so for 19 hours a day most of it pays for nothing, and the month costs more than having no plan.', fix: 'Commit only to the floor that runs in more of the hours than the plan rate, after rightsizing, and buy in steps. Cover the peak with On-Demand and Spot.' },
    { mistake: 'Buying an EC2 Instance Savings Plan for m7i in Mumbai, then moving the fleet to m8g a month later. The plan no longer matches, and its remaining months are paid for nothing.', fix: 'Make the Graviton and Region decisions first, or buy a Compute Savings Plan, which follows usage across families, sizes and Regions.' },
    { mistake: 'Running Spot on one instance type in one AZ, or with `lowest-price`. Every instance sits in the same pool, so one capacity squeeze interrupts them all at once.', fix: 'List at least four instance types (or use attribute-based selection) across two or more AZs, use `price-capacity-optimized` and turn on Capacity Rebalancing.' },
    { mistake: 'Adding m7i.large to the overrides of a group whose launch template has an arm64 AMI, to get more Spot pools. The update is rejected, as the run above shows.', fix: 'Keep overrides to one architecture, or give the x86 override its own launch template with an x86 AMI.' },
    { mistake: 'Benchmarking a cold JVM for ten seconds on a burstable instance with the default heap, then deciding the architecture from it.', fix: 'Warm up first, fix the heap, use non-burstable instances of the same size, repeat the runs and report the median and spread; then load-test the real service.' }
  ],
  production: `**Cost governance.** Purchases cannot be undone, so restrict \`savingsplans:CreateSavingsPlan\` and \`ec2:PurchaseReservedInstancesOffering\` to one FinOps role, with a short written review before each buy. In an AWS organisation, plans and Reserved Instances are shared across member accounts unless you turn sharing off, so buy centrally. After a purchase, watch Savings Plans utilisation and coverage in Cost Explorer and keep Budgets and Cost Anomaly Detection from M1: low utilisation means you over-committed, and low coverage means there is room for another step.

**Spot in a web tier.** The interruption notice gives two minutes, so set the target group's deregistration delay below that (60 to 90 seconds) and make the JVM handle \`SIGTERM\`: stop accepting work, finish in-flight requests, flush logs. Keep an On-Demand base big enough to serve the minimum traffic alone, and alarm on the share of Spot capacity lost per hour.

**Security.** Spot and Savings Plans change billing only: the same template, IMDSv2 setting, instance profile and security groups apply. Graviton changes the binaries, so build and scan images for both architectures in CI, and pin base images by digest for each.

**Performance.** After a move to Graviton, revisit the target tracking value: instances that stay responsive at higher CPU can run at a higher target, which is a further saving.`,
  deeper: `### On-Demand Capacity Reservations
A Savings Plan lowers the price but does not guarantee capacity. An On-Demand Capacity Reservation guarantees capacity for a chosen instance type in one AZ, billed at the On-Demand rate whether instances use it or not, with no term; a Savings Plan still discounts the usage. KiranaLoop could reserve capacity for the days before Diwali, when every store restocks at once, and release it afterwards. An Auto Scaling group can prefer reservations with the **reservations then balanced** AZ distribution.

### Choosing instance types by attributes
Instead of listing types, a mixed-instances group can state requirements (vCPUs from 2 to 4, at least 4 GiB, AWS-made CPUs) with \`InstanceRequirements\`. The group then picks every matching type, including generations released later, which keeps the Spot pool list wide without editing the group. \`aws ec2 get-spot-placement-scores\` rates from 1 to 10 how likely a Spot request of a given size is to succeed in each Region or AZ.

### JVM details on Graviton
AWS's Graviton guide notes that \`-XX:-TieredCompilation -XX:ReservedCodeCacheSize=64M -XX:InitialCodeCacheSize=64M\` sped some Java workloads up by about 1.5 times and slowed others, so test with and without. The default thread stack is 2 MB on aarch64 against 1 MB on x86_64, which matters for a service with thousands of platform threads (virtual threads avoid it). AES-GCM, used by TLS, has hardware support that recent Corretto releases use by default.`,
  interview: {
    answer: `To cut the EC2 bill of a Java service, I measure before I buy anything. Compute Optimizer and the CPU graphs show how many instances each hour really needs; usually the night needs far fewer, so an Auto Scaling group with a schedule and target tracking removes the idle hours. Next I benchmark the service on Graviton, say m8g.large against m7i.large, with the same JAR, JDK and heap, near the latency target; Graviton costs less per hour, so it usually wins on cost per request once the native dependencies have arm64 builds. Then I cover only the always-on floor with a Compute Savings Plan and run the rest as a mixed-instances group: an On-Demand base with Spot above it, price-capacity-optimized across several types. Cost Explorer and Budgets confirm the saving.`,
    followups: [
      { q: 'Compute Savings Plan or EC2 Instance Savings Plan?', a: 'Compute while anything might change: the instance family, the Region, or a move to Fargate or Lambda. EC2 Instance only once the family and Region are settled, for example after the Graviton migration, because its deeper discount is locked to one family in one Region for the whole term.' },
      { q: 'How does the web tier survive Spot interruptions?', a: 'With many pools (at least four instance types across two or more AZs) and price-capacity-optimized, an On-Demand base that can carry the minimum load, Capacity Rebalancing to replace instances on a rebalance recommendation, a deregistration delay shorter than two minutes, a JVM that shuts down cleanly on SIGTERM, and no session state on the instance.' }
    ]
  },
  recall: {
    line: 'Rightsize, move to Graviton, commit to the floor with a Savings Plan, run the flexible rest on Spot across many pools; the Free plan blocks Savings Plans and Reserved Instances.',
    cards: [
      { front: 'Compute Savings Plan versus EC2 Instance Savings Plan', back: 'Compute: up to 66% off, any family, size, Region and OS, and also Fargate and Lambda. EC2 Instance: up to 72% off, one instance family in one Region.' },
      { front: 'Spot interruption warning', back: 'Two minutes, as an EventBridge event and as spot/instance-action in the instance metadata. A rebalance recommendation may arrive earlier.' },
      { front: 'Recommended Spot allocation strategy for an Auto Scaling group', back: 'price-capacity-optimized: the pools least likely to be interrupted, then the lowest price. lowest-price is not recommended.' },
      { front: 'Graviton vCPU versus x86 vCPU', back: 'On Graviton each vCPU is a physical core; on Intel and AMD x86 types a vCPU is one hyperthread of a core. Compare near the load where latency breaks.' }
    ]
  },
  quick: [
    { id: 'm05-l5-q1', type: 'single', stem: 'KiranaLoop may move part of the catalogue service from EC2 to Fargate next year and is still testing Graviton. Which commitment best fits the always-on floor today?', options: [
      { text: 'A Compute Savings Plan', correct: true, why: 'It applies across instance families, sizes and Regions, and to Fargate and Lambda, so neither the Graviton move nor Fargate breaks it.' },
      { text: 'An EC2 Instance Savings Plan for m7i in Mumbai', correct: false, why: 'It covers only the m7i family in one Region; a move to m8g or Fargate leaves it unused.' },
      { text: 'Standard Reserved Instances for m7i.large', correct: false, why: 'Standard RIs are tied to one configuration and cannot be exchanged; AWS recommends Savings Plans for EC2.' },
      { text: 'Spot Instances, because they need no commitment', correct: false, why: 'Spot is for interruptible work, not for an always-on floor that must stay up.' }
    ] },
    { id: 'm05-l5-q2', type: 'multi', stem: 'Which statements about Spot Instances are true? Select all that apply.', options: [
      { text: 'EC2 gives a two-minute interruption notice through EventBridge and the instance metadata', correct: true, why: 'Both channels carry the notice; AWS suggests checking the metadata item every 5 seconds.' },
      { text: 'price-capacity-optimized is the allocation strategy AWS recommends', correct: true, why: 'It picks the pools least likely to be interrupted, and the cheapest of those.' },
      { text: 'A warm pool can hold Spot Instances so that they start faster', correct: false, why: 'Warm pools are not supported for groups that request Spot Instances.' },
      { text: 'Spot prices change every second through bidding', correct: false, why: 'There is no bidding; prices change gradually with long-term supply and demand. Capacity is what changes quickly.' }
    ] },
    { id: 'm05-l5-q3', type: 'match', stem: 'Match each KiranaLoop need to the purchase option that fits it best.', pairs: [
      { left: 'A new recommendation service whose load nobody has measured yet', right: 'On-Demand' },
      { left: 'The always-on floor of EC2 and Fargate usage, with a migration planned', right: 'Compute Savings Plan' },
      { left: 'An m8g fleet in Mumbai that will stay on m8g for three years', right: 'EC2 Instance Savings Plan' },
      { left: 'Invoice-PDF jobs from a queue that checkpoint and retry', right: 'Spot Instances' }
    ], explain: 'Unmeasured load stays On-Demand until you know the floor. A floor that may change family or move to Fargate needs the flexibility of a Compute Savings Plan; a floor fixed to one family and Region earns the deeper EC2 Instance Savings Plan discount. Retryable, checkpointed jobs are the best use of Spot.' }
  ],
  refs: [
    { title: 'Savings Plans types (Savings Plans User Guide)', url: 'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html' },
    { title: 'Allocation strategies for multiple instance types (Amazon EC2 Auto Scaling User Guide)', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/allocation-strategies.html' },
    { title: 'Viewing EC2 instance recommendations (AWS Compute Optimizer User Guide)', url: 'https://docs.aws.amazon.com/compute-optimizer/latest/ug/view-ec2-recommendations.html' }
  ]
}]);
