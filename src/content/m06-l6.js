/* Lesson 6.6: choosing block and file storage (EBS, instance store, EFS modes and access points, the four FSx
   file systems, S3 Files and Mountpoint for Amazon S3) with a decision table. */
COURSE.addLessons('m06', [{
  id: 'm06-l6',
  num: '6.6',
  title: 'Choosing block and file storage: EBS, EFS, FSx, S3 Files and Mountpoint',
  minutes: 60,
  label: 'Core',
  prereqs: ['m05-l2', 'm06-l1'],
  exam: ['3.1', '4.1', '2.2'],
  simple: `Software expects storage in one of three shapes: objects (S3, whole files over HTTPS), blocks (EBS and instance store, a disk for one server) or files (EFS, FSx and S3 Files, a shared folder that many servers mount). Pick the shape first, then the service by protocol, how many servers share the data, latency and cost per GB. Data that already lives in S3 can now be mounted as files in two ways: Mountpoint for read-heavy jobs, and S3 Files for full shared file access.`,
  analogy: {
    text: `Think of how a kirana wholesaler in Hyderabad stores stock. The godown on the outskirts (S3) is huge and cheap, and you fetch whole sacks from it. The shelf behind the counter (EBS) is fast, but only the person at that counter reaches it. The tray on the counter (instance store) is the quickest of all and is cleared every night. The shared cold room in the market (EFS or FSx) is used by many shops at once, each with its own key and shelf.`,
    limit: `A godown is slow for everyone at once; S3 serves thousands of readers in parallel at very high total throughput. Its only "slowness" is the latency of each request, not its bandwidth.`
  },
  how: [
    `### Three shapes of storage
Software expects storage in one of three shapes, and that is the first question to ask:
- **Object** (S3): whole files written and read over HTTPS with an API. Any amount of data and any number of readers, but no "open the file and change byte 512".
- **Block** (EBS, instance store): a raw disk that one server formats with its own file system. The lowest latency, but one server owns it.
- **File** (EFS, FSx, S3 Files): a shared directory tree that many servers mount over a network protocol (NFS, SMB or Lustre), with permissions, locks and in-place edits.

Then ask which protocol and operating system, how many clients in how many AZs, what latency and throughput, and how much of the data is actually active.

### Block storage, briefly
{{lesson:m05-l2}} covered EBS and instance store. Two facts drive the choice here. An EBS volume lives in one AZ and attaches to one instance; Multi-Attach (io1 and io2 only) exists for clustered software that coordinates its own writes, not as a shared drive. A gp3 or io2 [Multi-AZ volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-multi-az-volumes.html) (since November 2026) keeps a synchronous standby copy in a second AZ that you fail over to, but only one instance in the active AZ reads and writes it at a time. {{term:Instance store}} vanishes when the instance stops, so it holds only caches, scratch files or data copied elsewhere.`,
    { type: 'diagram', id: 'm06-l6-d1', title: 'Who can share each kind of storage', desc: 'Five compute clients in kl-vpc, spread over ap-south-1a and ap-south-1b, and the storage each one uses. The database server has an EBS gp3 volume that belongs to that one instance in one AZ. Two catalogue servers in different AZs mount the same Regional EFS file system over NFS, through a mount target in each AZ; the first also uses its instance store for scratch files. An analytics notebook mounts an S3 Files file system over NFS, and S3 Files synchronises in both directions with the kl-analytics bucket, which holds the authoritative copy. A training job reads the same bucket through Mountpoint for Amazon S3, which turns file reads into S3 API requests. Amazon FSx sits alongside for workloads that need Windows SMB, Lustre, NetApp ONTAP or OpenZFS.', w: 5, h: 2,
      groups: [
        { label: 'kl-vpc · instances in ap-south-1a and ap-south-1b', from: [0, 0], to: [4, 0], kind: 'vpc' },
        { label: 'Storage', from: [0, 1], to: [4, 1], kind: 'plain' }
      ],
      nodes: [
        { id: 'db', label: 'Database server', sub: 'ap-south-1a', icon: 'db', at: [0, 0] },
        { id: 'cat1', label: 'Catalogue server', sub: '1a · instance store for scratch', icon: 'server', at: [1, 0] },
        { id: 'cat2', label: 'Catalogue server', sub: '1b', icon: 'server', at: [2, 0] },
        { id: 'nb', label: 'Analytics notebook', sub: 'mount -t s3files', icon: 'laptop', at: [3, 0] },
        { id: 'train', label: 'Training job', sub: 'Mountpoint for Amazon S3', icon: 'cluster', at: [4, 0] },
        { id: 'ebs', label: 'EBS gp3 volume', sub: 'one instance, one AZ', icon: 'disk', at: [0, 1] },
        { id: 'efs', label: 'Amazon EFS (Regional)', sub: 'mount target per AZ · NFS 2049', icon: 'file', at: [1, 1], tone: 'accent' },
        { id: 'fsx', label: 'Amazon FSx', sub: 'Windows · Lustre · ONTAP · OpenZFS', icon: 'file', at: [2, 1], tone: 'muted' },
        { id: 's3f', label: 'S3 Files file system', sub: 'active data only', icon: 'file', at: [3, 1] },
        { id: 'bucket', label: 'kl-analytics-7f3a', sub: 'authoritative copy', icon: 'bucket', at: [4, 1], tone: 'accent' }
      ],
      edges: [
        { from: 'db', to: 'ebs', label: 'attached' },
        { from: 'cat1', to: 'efs', label: 'NFS' }, { from: 'cat2', to: 'efs', label: 'NFS' },
        { from: 'nb', to: 's3f', label: 'NFS' },
        { from: 's3f', to: 'bucket', label: 'sync', dir: '<->' },
        { from: 'train', to: 'bucket', label: 'S3 API reads', style: 'dashed' }
      ] },
    `### EFS: managed NFS for Linux
{{term:EFS}} is an NFS file system that grows and shrinks with what you store; there is no size to provision. A **Regional** file system keeps data in several AZs, and you create one *mount target* (a network interface whose security group allows TCP 2049) in each AZ where clients run. **One Zone** costs less and lives in one AZ. Thousands of instances, containers and Lambda functions can mount it at once. Lifecycle rules move cold files to Infrequent Access ({{price:efs.ia.gbmonth}}, against {{price:efs.standard.gbmonth}} for Standard) or Archive, and back on first access. Two settings decide performance:`,
    { type: 'table', caption: 'EFS performance settings', head: ['Setting', 'Choices', 'What to pick'], rows: [
      ['Performance mode', 'General Purpose (default) or Max I/O (previous generation)', 'General Purpose: about 1 ms reads and 2.7 ms writes. Max I/O has higher latency and works with neither Elastic throughput nor One Zone.'],
      ['Throughput mode', 'Elastic (recommended), Provisioned or Bursting', 'Elastic scales by itself and bills per GB transferred, ideal for spiky use. Provisioned suits steady, known throughput. Bursting ties throughput to the stored size, with credits.']
    ] },
    `With Elastic throughput a Regional file system reads at tens of GiB/s, and one client reaches 1,500 MiB/s with the EFS client 2.0 or later. **EFS access points** give each application its own entry: a fixed POSIX user and group (for example uid 1001) and a root directory such as /catalogue that the client cannot climb out of. Add IAM authorisation in the file system policy, and a Lambda function or ECS task gets one directory and one identity.

### FSx: a specific file system, managed
{{term:FSx}} runs four well-known file systems for you. You provision storage and throughput capacity, so you pay while the file system exists, busy or idle (see [Amazon FSx pricing](https://aws.amazon.com/fsx/pricing/)).`,
    { type: 'table', caption: 'The four FSx file systems', head: ['FSx for…', 'Speaks', 'Choose it for'], rows: [
      ['Windows File Server', 'SMB, joined to Active Directory, with Windows ACLs', 'Windows applications and shared drives, such as a distributor\'s accounting software'],
      ['Lustre', 'The Lustre client; can link to an S3 bucket', 'HPC and ML training that need hundreds of GB/s at sub-millisecond latency'],
      ['NetApp ONTAP', 'NFS, SMB, iSCSI and NVMe/TCP', 'Moving NetApp storage as it is: snapshots, SnapMirror, clones, tiering to a cheaper capacity pool'],
      ['OpenZFS', 'NFS', 'Moving Linux or ZFS file servers: very low latency, snapshots and instant clones']
    ] },
    `### Mounting S3: Mountpoint or S3 Files
**{{term:Mountpoint for Amazon S3}}** is an open-source Linux client that turns file operations into S3 requests. It suits large read-heavy jobs such as ML training, rendering and data-lake scans: it reads files up to 50 TB and can create new files, but cannot modify existing files or delete directories, has no symbolic links or locks, and cannot read Glacier Flexible Retrieval or Deep Archive objects. It costs nothing beyond normal S3 requests.

**{{term:S3 Files}}**, generally available since April 2026 in all commercial Regions including ap-south-1, is a shared file system built on EFS and linked to a bucket or prefix. EC2, Lambda, ECS and EKS mount it over NFS through mount targets, with full file semantics: edits, renames, locks and POSIX permissions stored as object metadata. It keeps only the active working set on fast storage (by default files under 128 KiB, dropped after 30 days unread), streams large reads straight from S3, exports changes to the bucket within minutes and shows bucket changes within seconds. The bucket needs versioning and SSE-S3 or SSE-KMS. You pay {{price:s3.files.gbmonth}} for data on the fast storage, {{price:s3.files.read.gb}} for small-file reads and {{price:s3.files.write.gb}} for writes, plus the S3 requests that synchronisation makes.

### The decision table`,
    { type: 'table', caption: 'Choosing storage by access pattern, latency, sharing and cost', head: ['Access pattern', 'Latency', 'Sharing', 'Cost model', 'Choose'], rows: [
      ['Whole objects over HTTPS: photos, invoices, backups, data lake', 'Tens of ms to first byte', 'Unlimited readers, any network', 'Per GB-month stored, plus requests', '**S3**'],
      ['A disk for one server: boot volume, database on EC2', 'Sub-millisecond', 'One instance, one AZ (a gp3 or io2 Multi-AZ volume adds a synchronous standby in a second AZ)', 'Per provisioned GB (and IOPS)', '**EBS** gp3; io2 for demanding databases'],
      ['Scratch, cache and shuffle data', 'Lowest (local NVMe)', 'One instance; lost on stop', 'Included in the instance price', '**Instance store**'],
      ['Linux servers sharing files across AZs', 'About 1–3 ms', 'Thousands of NFS clients', 'Per GB stored, plus Elastic transfer', '**EFS**'],
      ['Windows shares with Active Directory', 'Sub-millisecond to low ms', 'Many SMB clients', 'Provisioned capacity', '**FSx for Windows File Server**'],
      ['HPC or ML at hundreds of GB/s', 'Sub-millisecond', 'Many compute nodes', 'Provisioned capacity', '**FSx for Lustre**'],
      ['Moving a NetApp or ZFS file server as it is', 'Sub-millisecond', 'Many NFS, SMB or iSCSI clients', 'Provisioned capacity', '**FSx for NetApp ONTAP** or **OpenZFS**'],
      ['Read-heavy jobs over data already in S3', 'S3 latency, high parallel throughput', 'Many readers', 'S3 requests only', '**Mountpoint for Amazon S3**'],
      ['File tools that edit and rename bucket data', 'Sub-millisecond for small active files', 'Many NFS clients', 'Active data plus reads and writes, on top of S3', '**S3 Files**']
    ] },
    { type: 'callout', kind: 'cost', md: `For 500 GB of catalogue data a month: S3 Standard {{cost:s3.standard.gbmonth * 500}}, EFS Standard {{cost:efs.standard.gbmonth * 500}}, and a 500 GB gp3 volume {{cost:ebs.gp3.gbmonth * 500}} that only one instance can use. S3 Files over the same bucket with 50 GB active adds {{cost:s3.files.gbmonth * 50}} to the bucket's own storage, before read and write charges.` }
  ],
  examples: [
    {
      title: 'Shared storage for the catalogue fleet and the analysts',
      intro: `Runs against AWS Emulator, which implements the EFS and S3 Files control planes (creating file systems, mount targets and access points) but not the NFS data path. It builds an EFS file system for the catalogue servers in two AZs, with an access point, and an S3 Files file system over the analytics bucket. The last tab shows the mount commands you would run on real instances.`,
      tabs: [
        { label: 's3files-trust.json', lang: 'json', file: 's3files-trust.json', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowS3FilesAssumeRole",
    "Effect": "Allow",
    "Principal": { "Service": "elasticfilesystem.amazonaws.com" },
    "Action": "sts:AssumeRole",
    "Condition": {
      "StringEquals": { "aws:SourceAccount": "ACCOUNT_ID" },
      "ArnLike": { "aws:SourceArn": "arn:aws:s3files:ap-south-1:ACCOUNT_ID:file-system/*" }
    }
  }]
}` },
        { label: 's3files-role-policy.json', lang: 'json', file: 's3files-role-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "S3BucketPermissions", "Effect": "Allow",
      "Action": ["s3:ListBucket", "s3:ListBucketVersions"],
      "Resource": "arn:aws:s3:::kl-analytics-7f3a",
      "Condition": { "StringEquals": { "aws:ResourceAccount": "ACCOUNT_ID" } } },
    { "Sid": "S3ObjectPermissions", "Effect": "Allow",
      "Action": ["s3:AbortMultipartUpload", "s3:DeleteObject*", "s3:GetObject*", "s3:List*", "s3:PutObject*"],
      "Resource": "arn:aws:s3:::kl-analytics-7f3a/*",
      "Condition": { "StringEquals": { "aws:ResourceAccount": "ACCOUNT_ID" } } },
    { "Sid": "EventBridgeManage", "Effect": "Allow",
      "Action": ["events:DeleteRule", "events:DisableRule", "events:EnableRule", "events:PutRule", "events:PutTargets", "events:RemoveTargets"],
      "Resource": "arn:aws:events:*:*:rule/DO-NOT-DELETE-S3-Files*",
      "Condition": { "StringEquals": { "events:ManagedBy": "elasticfilesystem.amazonaws.com" } } },
    { "Sid": "EventBridgeRead", "Effect": "Allow",
      "Action": ["events:DescribeRule", "events:ListRuleNamesByTarget", "events:ListRules", "events:ListTargetsByRule"],
      "Resource": "arn:aws:events:*:*:rule/*" }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
SUBNET_A=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
SUBNET_B=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
APP_SG=$(aws ec2 create-security-group --group-name kl-catalogue-app --description "Catalogue servers" --vpc-id $VPC --query GroupId --output text)
NFS_SG=$(aws ec2 create-security-group --group-name kl-nfs --description "NFS mount targets" --vpc-id $VPC --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id $NFS_SG --protocol tcp --port 2049 --source-group $APP_SG --query 'SecurityGroupRules[0].[IpProtocol,FromPort]' --output text

# 1. EFS. Max I/O cannot use Elastic throughput, so take the defaults, which are also the best choice
aws efs create-file-system --performance-mode maxIO --throughput-mode elastic
FS=$(aws efs create-file-system --performance-mode generalPurpose --throughput-mode elastic --encrypted --tags Key=Name,Value=kl-catalogue-shared --query FileSystemId --output text)
aws efs put-lifecycle-configuration --file-system-id $FS --lifecycle-policies TransitionToIA=AFTER_30_DAYS TransitionToPrimaryStorageClass=AFTER_1_ACCESS --output text
for SUBNET in $SUBNET_A $SUBNET_B; do
  aws efs create-mount-target --file-system-id $FS --subnet-id $SUBNET --security-groups $NFS_SG --query '[AvailabilityZoneName,IpAddress]' --output text
done

# 2. An access point: the catalogue app always acts as uid 1001, inside /catalogue
aws efs create-access-point --file-system-id $FS --posix-user Uid=1001,Gid=1001 --root-directory 'Path=/catalogue,CreationInfo={OwnerUid=1001,OwnerGid=1001,Permissions=750}' --tags Key=Name,Value=kl-catalogue-ap --query '[AccessPointId,RootDirectory.Path,PosixUser.Uid]' --output text
aws efs describe-file-systems --file-system-id $FS --query 'FileSystems[0].[PerformanceMode,ThroughputMode,Encrypted,NumberOfMountTargets]' --output text

# 3. S3 Files over the analytics bucket: versioning on, and a role that S3 Files assumes
BUCKET=kl-analytics-7f3a
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws s3api create-bucket --bucket $BUCKET --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-versioning --bucket $BUCKET --versioning-configuration Status=Enabled
sed "s/ACCOUNT_ID/$ACCOUNT/g" s3files-trust.json > trust.json
sed "s/ACCOUNT_ID/$ACCOUNT/g" s3files-role-policy.json > role-policy.json
ROLE_ARN=$(aws iam create-role --role-name kl-s3files-analytics --assume-role-policy-document file://trust.json --query Role.Arn --output text)
aws iam put-role-policy --role-name kl-s3files-analytics --policy-name s3files-sync --policy-document file://role-policy.json
S3FS=$(aws s3files create-file-system --bucket arn:aws:s3:::$BUCKET --role-arn $ROLE_ARN --tags key=Name,value=kl-analytics-files --query fileSystemId --output text)
aws s3files create-mount-target --file-system-id $S3FS --subnet-id $SUBNET_A --security-groups $NFS_SG --query '[availabilityZoneId,status]' --output text
aws s3files get-file-system --file-system-id $S3FS --query '[name,bucket,status]' --output text`, run: { id: 'm06-l6-efs-s3files', env: 'emulator', transcript: true } },
        { label: 'On the instances', lang: 'bash', code: `# Catalogue server (Amazon Linux 2023, amazon-efs-utils installed): EFS through the access point, TLS and IAM on
sudo mkdir -p /mnt/catalogue
sudo mount -t efs -o tls,iam,accesspoint=fsap-0a1b2c3d4e5f60718 fs-0123456789abcdef0:/ /mnt/catalogue

# Analytics instance (amazon-efs-utils 3.0.0 or later): the S3 Files file system over kl-analytics-7f3a
sudo mkdir -p /mnt/analytics
sudo mount -t s3files fs-0aa860d05df9afdfe:/ /mnt/analytics
mv /mnt/analytics/daily/orders-2026-12-22.csv /mnt/analytics/archive/   # a rename: needs S3 Files, not Mountpoint

# Training instance: read-only access to the product images with Mountpoint for Amazon S3
mkdir -p ~/images
mount-s3 --read-only kl-product-images-7f3a ~/images
df -h -t nfs4 && ls ~/images/stores | head`, illustrative: 'needs real EC2 instances with the NFS and Mountpoint clients; AWS Emulator implements the control plane only, not the file system data path' }
      ],
      after: `What to notice:
- **The bad combination is refused.** \`maxIO\` with \`elastic\` fails with a clear error; General Purpose with Elastic is both the default and the right choice for almost every workload.
- **One mount target per AZ**, each with an address in its own subnet. A client mounts the target in its own AZ, which avoids cross-AZ data charges, and the security group admits NFS only from the catalogue servers' group.
- **The access point fixes identity and place.** Whatever user the application runs as, it acts as uid 1001 inside /catalogue, and cannot see the rest of the file system.
- **S3 Files needs a versioned bucket and a role**, which it assumes to read and write the bucket and to manage its own EventBridge rules for synchronisation. The file system is linked to the bucket ARN; the mount target works like an EFS one.`
    },
    {
      title: 'Apply the decision table to KiranaLoop workloads',
      intro: `The decision table as code: the questions asked in the right order (shape, protocol, migration, where the data lives, throughput) for ten real KiranaLoop workloads. Runs locally with Python.`,
      tabs: [
        { label: 'choose_storage.py', lang: 'python', code: `"""Apply the storage decision table to KiranaLoop workloads, asking the questions in order."""
from dataclasses import dataclass


@dataclass
class Workload:
    name: str
    shape: str                    # what the software expects: 'object', 'block' or 'file'
    clients: int = 1              # servers using the same data at the same time
    protocol: str = 'nfs'         # file workloads: 'nfs', 'smb' or 'lustre'
    moving_from: str = ''         # an existing file server being migrated: 'netapp' or 'zfs'
    data_in_s3: bool = False      # the data already lives in a bucket
    edits_in_place: bool = False  # modifies, renames or locks existing files
    survives_stop: bool = True    # must the data outlive an instance stop?
    gib_per_s: float = 0          # sustained throughput the job needs


def choose(w: Workload) -> tuple[str, str]:
    if w.shape == 'object':
        return 'Amazon S3', 'whole objects over HTTPS, any number of readers'
    if w.shape == 'block':
        if w.clients > 1:
            return 'Redesign', 'a block volume belongs to one instance; share files or objects instead'
        if not w.survives_stop:
            return 'Instance store', 'the fastest local disk, and the data may vanish'
        return 'Amazon EBS (gp3; io2 for demanding databases)', 'a durable disk for one instance in one AZ'
    # File workloads: protocol first, then migration, then where the data lives, then throughput.
    if w.protocol == 'smb':
        return 'FSx for Windows File Server', 'SMB shares joined to Active Directory'
    if w.moving_from == 'netapp':
        return 'FSx for NetApp ONTAP', 'the same features after the move: snapshots, SnapMirror, multi-protocol'
    if w.moving_from == 'zfs':
        return 'FSx for OpenZFS', 'ZFS snapshots and clones at very low latency'
    if w.protocol == 'lustre' or w.gib_per_s > 20:
        return 'FSx for Lustre', 'parallel throughput beyond one EFS file system'
    if w.data_in_s3:
        if w.edits_in_place:
            return 'Amazon S3 Files', 'full file semantics on bucket data, without a copy'
        return 'Mountpoint for Amazon S3', 'read-heavy access at S3 throughput, no extra storage'
    return 'Amazon EFS (General Purpose, Elastic)', 'shared NFS across AZs, pay for what you store'


workloads = [
    Workload('Product photos and GST invoices', 'object'),
    Workload('Self-managed PostgreSQL on EC2', 'block'),
    Workload('Image-resize scratch files', 'block', survives_stop=False),
    Workload('Two web servers "sharing" one EBS volume', 'block', clients=2),
    Workload('Price-list PDFs shared by 12 catalogue servers in 2 AZs', 'file', clients=12),
    Workload("Distributor's Windows accounting share", 'file', clients=30, protocol='smb'),
    Workload('NetApp share moving from the Pune data centre', 'file', clients=40, moving_from='netapp'),
    Workload('Demand-forecast training over 4 TB of product images', 'file', clients=16, data_in_s3=True),
    Workload('Analysts editing and renaming CSVs in kl-analytics', 'file', clients=5, data_in_s3=True, edits_in_place=True),
    Workload('Nightly risk simulation reading at 40 GiB/s', 'file', clients=200, gib_per_s=40),
]

for w in workloads:
    service, reason = choose(w)
    print(f'{w.name}\\n  -> {service}: {reason}')`, run: { id: 'm06-l6-chooser', env: 'python' } }
      ],
      after: `What to notice:
- **The order of the questions is the method.** Shape first, because no performance setting turns a block volume into a shared drive. Then protocol, because SMB or Lustre settles the answer at once. Then migration, where the data lives, and only then throughput and cost.
- **"Redesign" is a real answer.** Two web servers sharing one EBS volume is a design error, not a storage choice; the fix is EFS for files or S3 for objects.
- **Two workloads over S3 data get different answers.** Training only reads, so Mountpoint is enough and adds no storage charge; the analysts rename and edit, which needs the full file semantics of S3 Files.
- Extend \`choose\` with your own rules, such as One Zone EFS for data you can rebuild, and keep it next to the decision table in your design notes.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `Twelve catalogue servers in two AZs must read and write the same price-list PDFs through normal file paths on Linux. Which choice works?`, options: [
      { text: 'A Regional EFS file system with a mount target in each AZ', correct: true, why: 'EFS is shared NFS for Linux across AZs, sized by what you store, with one mount target per AZ.' },
      { text: 'One gp3 volume attached to all twelve servers', correct: false, why: 'An EBS volume attaches to one instance. Multi-Attach is only for io1 and io2 volumes in one AZ, and needs cluster-aware software; ext4 or XFS would be corrupted.' },
      { text: 'Instance store on each server, kept in step with rsync', correct: false, why: 'Instance store is lost when an instance stops, and twelve copies kept in step by hand will drift.' },
      { text: 'FSx for Windows File Server', correct: false, why: 'It speaks SMB for Windows clients; Linux servers that expect NFS belong on EFS.' }
    ] },
    { type: 'order', prompt: `Put the storage decision questions in the order you should ask them.`, items: [
      'What shape does the software expect: object, block or file?',
      'Which protocol and operating system: NFS, SMB, Lustre or iSCSI?',
      'How many clients share the data, and in how many AZs?',
      'What latency and throughput does it need?',
      'How much of the data is active, and what does each GB cost in each model?'
    ], explain: `Shape and protocol rule options out completely; sharing and AZs narrow them further; latency and throughput pick the mode or service tier; cost decides between the options left. Asking about cost first tempts you into designs that cannot work, such as a shared gp3 volume.` },
    { type: 'open', prompt: `KiranaLoop's analysts run pandas scripts and shell tools over 2 TB of CSV files in kl-analytics-7f3a. They write results back and often rename files from \`daily/\` to \`archive/\`. Choose between Mountpoint for Amazon S3, S3 Files and copying the data to EFS, and justify the choice in four or five sentences, including cost.`, checklist: [
      'Notices that renaming and editing existing files rule out Mountpoint',
      'Chooses S3 Files and says why: full file semantics on the bucket, no second copy to keep in step',
      'Explains the cost: S3 Files charges for the active data on its fast storage plus reads and writes, on top of the bucket',
      'Explains why copying to EFS is worse: two copies, a sync job, and EFS Standard storage for all 2 TB',
      'Mentions the prerequisites: versioning on the bucket, SSE-S3 or SSE-KMS, a role for S3 Files, mount targets with TCP 2049'
    ], model: `S3 Files. The scripts rename and modify existing files, which Mountpoint cannot do, and they expect normal file semantics such as locks and permissions. S3 Files gives that over the bucket itself, so the CSVs stay in S3 as the single authoritative copy, and other tools (Athena, the data pipeline) keep reading the bucket directly. It charges {{price:s3.files.gbmonth}} only for the active working set on its fast storage, plus small-file reads and all writes, while the 2 TB stays at S3 prices. Copying everything to EFS would mean paying {{price:efs.standard.gbmonth}} for all 2 TB, plus a sync job and the risk of the two copies drifting. Before starting, turn on versioning, confirm SSE-S3 or SSE-KMS, create the S3 Files role, and add a mount target per AZ with TCP 2049 open from the analysts' instances.` }
  ],
  mistakes: [
    { mistake: `Sharing one EBS volume between web servers with Multi-Attach.`, fix: `Multi-Attach (io1 and io2 only, one AZ) gives several instances the same raw blocks, and an ordinary file system such as ext4 or XFS corrupts itself. Use EFS for shared files, or S3 for shared objects.` },
    { mistake: `Choosing Max I/O or Provisioned throughput "for performance" on a new EFS file system.`, fix: `General Purpose has the lowest latency, and Max I/O cannot use Elastic throughput. Start with General Purpose and Elastic; move to Provisioned only when a month of metrics shows steady high throughput where it is cheaper.` },
    { mistake: `Pointing a tool that edits files in place, such as SQLite or a log appender, at a Mountpoint directory.`, fix: `Mountpoint cannot modify existing files, so those writes fail. Use S3 Files for file semantics on bucket data, or EFS.` },
    { mistake: `A mount that hangs for a minute and then times out.`, fix: `The mount target's security group does not allow TCP 2049 from the client's security group, or there is no mount target in the client's AZ. Add the rule, and one mount target per AZ.` },
    { mistake: `Leaving an FSx file system running after a test.`, fix: `FSx bills provisioned storage and throughput every hour, used or not. Back it up if needed, delete it, and add FSx to the lab cleanup script.` }
  ],
  production: `### Storage choices in production
- **Compare cost models, not just GB prices.** S3 Standard is {{price:s3.standard.gbmonth}} plus requests; EFS Standard is {{price:efs.standard.gbmonth}}, charged only for what you store, with lifecycle to IA; EBS gp3 is {{price:ebs.gp3.gbmonth}} for every provisioned GB, used or not; FSx charges for provisioned capacity and throughput; S3 Files charges for active data only, on top of the bucket.
- **Elastic is not free.** EFS Elastic throughput bills per GB read and written. A file system that moves data all day can be cheaper on Provisioned throughput; look at the metered throughput in CloudWatch after a month and decide.
- **Security.** Encrypt EFS, FSx and S3 Files at rest with KMS and in transit (the mount helper's \`tls\` option; S3 Files always uses TLS). Allow TCP 2049 only from client security groups, give each application an EFS access point with IAM authorisation, and scope the S3 Files role to its bucket or prefix.
- **Protection.** AWS Backup covers EBS, EFS and FSx. EFS replication keeps a read-only copy in another Region such as ap-south-2, and S3 data replicates with CRR ({{lesson:m06-l3}}).
- **Performance.** EFS limits each client (1,500 MiB/s with the current client), so spread heavy jobs across clients. Mountpoint and S3 Files read large files straight from S3, so throughput grows with parallel requests ({{lesson:m06-l1}}).
- **Clean-up.** FSx file systems and provisioned EFS throughput bill by the hour even when idle; put them in the cleanup script.`,
  deeper: `### How S3 Files keeps two views in step
When you browse, S3 Files imports directory metadata. When you read, it copies small files (under 128 KiB by default) onto its fast storage for the next read, while reads of 1 MiB or more stream from the bucket even if a copy exists. Writes land on the fast storage and are exported as new objects, or new versions, within minutes; changes made straight to the bucket appear in the file system within seconds, occasionally a minute or more. Data not read within the expiration window (1 to 365 days, default 30) leaves the fast storage, never the bucket. Plan for the gap: an application that reads the bucket directly sees a file-system write only after export.

### FSx for Lustre and S3
A Lustre file system can link to a bucket through a data repository association: file names appear at once, contents load on first read, and changes can be exported back. Scratch file systems (no replication, lowest cost) suit short jobs; persistent ones keep data replicated within the AZ for long-running work.

### Storage for on-premises servers
Amazon S3 File Gateway, part of AWS Storage Gateway, presents S3 buckets to on-premises servers over NFS or SMB with a local cache, and AWS DataSync copies file data into S3, EFS or FSx. Both appear in migration designs and exam questions.

### Exam angle
"Shared file storage for Linux instances in several AZs" points to EFS. "Windows, SMB, Active Directory" points to FSx for Windows File Server. "HPC, sub-millisecond latency, data in S3" points to FSx for Lustre. "Temporary data, highest IOPS, loss acceptable" points to instance store. "Read-heavy ML training straight from a bucket" points to Mountpoint for Amazon S3.`,
  interview: {
    answer: `I start from what the software expects. If it reads and writes whole objects through an API, it goes to S3, which is the cheapest and serves any number of readers. If it needs a disk for one server, such as a database on EC2, I use EBS gp3, or io2 for demanding databases, and instance store only for scratch data. If many servers need the same files, I choose by protocol: EFS for Linux NFS across AZs, FSx for Windows for SMB, FSx for Lustre for HPC throughput, and ONTAP or OpenZFS when migrating those file servers. If the data already lives in S3, Mountpoint serves read-heavy jobs, and S3 Files gives full file semantics without copying the data.`,
    followups: [
      { q: 'Why not put every shared file on EFS?', a: 'EFS Standard costs far more per GB than S3 ({{price:efs.standard.gbmonth}} against {{price:s3.standard.gbmonth}}), each client has a throughput limit, and many tools such as CDNs, analytics engines and browsers speak S3, not NFS. I keep bulk data in S3 and use EFS for the working files that truly need a POSIX file system.' },
      { q: 'When would you choose S3 Files over Mountpoint for Amazon S3?', a: 'When the software needs full file semantics on bucket data: modifying, appending to or renaming files, locks, POSIX permissions, many writers. Mountpoint is the cheaper choice for read-heavy or write-once jobs, because it adds no storage charge, only S3 requests.' }
    ]
  },
  recall: {
    line: 'Shape first (object, block, file), then protocol, sharing, latency and cost: S3 for objects, EBS for one server\'s disk, instance store for scratch, EFS for Linux NFS across AZs, FSx for SMB, Lustre, ONTAP or OpenZFS, Mountpoint or S3 Files for file access to bucket data.',
    cards: [
      { front: 'Which EFS settings should you start with?', back: 'A Regional file system with General Purpose performance mode, Elastic throughput, encryption on, one mount target per AZ and a lifecycle rule to Infrequent Access.' },
      { front: 'What can Mountpoint for Amazon S3 not do?', back: 'Modify existing files, delete directories, follow symbolic links or lock files. It runs only on Linux and cannot read Glacier Flexible Retrieval or Deep Archive objects.' },
      { front: 'What does S3 Files charge for?', back: 'Data on its fast storage, small-file reads and all writes, plus the S3 requests that synchronisation makes. The bucket itself is billed as normal S3.' }
    ]
  },
  quick: [
    { id: 'm06-l6-q1', type: 'single', stem: 'A Windows accounting application used at 30 distributor desks needs a shared drive joined to Active Directory. Which service fits?', options: [
      { text: 'FSx for Windows File Server', correct: true, why: 'Managed SMB shares joined to Active Directory, with Windows ACLs.' },
      { text: 'Amazon EFS', correct: false, why: 'EFS speaks NFS for Linux clients, not SMB.' },
      { text: 'FSx for Lustre', correct: false, why: 'Lustre is a high-performance file system for HPC and ML on Linux, not Windows shares.' },
      { text: 'Amazon S3 Files', correct: false, why: 'S3 Files is mounted over NFS from AWS compute; it is not an SMB share for Windows desktops.' }
    ] },
    { id: 'm06-l6-q2', type: 'match', stem: 'Match each workload to the storage it needs.', pairs: [
      { left: 'Read-heavy ML training over images already in S3', right: 'Mountpoint for Amazon S3' },
      { left: 'Scratch space for image resizing that may vanish', right: 'Instance store' },
      { left: 'Linux servers in two AZs sharing files', right: 'Amazon EFS' },
      { left: 'An HPC job reading at hundreds of GB/s', right: 'FSx for Lustre' }
    ], explain: 'Mountpoint reads S3 data at high throughput with no extra storage; instance store is the fastest disk but ephemeral; EFS is shared NFS across AZs; Lustre provides parallel throughput far beyond a single NFS file system.' },
    { id: 'm06-l6-q3', type: 'multi', stem: 'Which statements about Amazon EFS are true? Select all that apply.', options: [
      { text: 'Elastic throughput is the recommended default for spiky or unpredictable workloads.', correct: true, why: 'It scales automatically and bills for the data transferred.' },
      { text: 'Max I/O performance mode cannot be combined with Elastic throughput.', correct: true, why: 'Max I/O is a previous-generation mode and is not supported with Elastic throughput or One Zone file systems.' },
      { text: 'A Regional file system needs a mount target in each AZ where clients run.', correct: true, why: 'Clients connect to the mount target in their own AZ over NFS on TCP 2049.' },
      { text: 'You must provision the size of the file system in advance.', correct: false, why: 'EFS grows and shrinks with what you store, and you pay for what is stored.' },
      { text: 'EFS can be mounted over SMB by Windows clients.', correct: false, why: 'EFS speaks NFS. For SMB use FSx for Windows File Server.' }
    ] }
  ],
  refs: [
    { title: 'Amazon EFS performance specifications (Amazon EFS User Guide)', url: 'https://docs.aws.amazon.com/efs/latest/ug/performance.html' },
    { title: 'Working with Amazon S3 Files (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-files.html' },
    { title: 'Mount an Amazon S3 bucket as a local file system (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/mountpoint.html' }
  ]
}]);
