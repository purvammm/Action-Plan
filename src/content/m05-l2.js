/* Lesson 5.2 (30 minutes): EBS volume types, IOPS and throughput, snapshots and fast snapshot restore,
   encryption by default, instance store, and a dated note on Adaptive Volumes (gp3a, io2a). */
COURSE.addLessons('m05', [{
  id: 'm05-l2',
  num: '5.2',
  title: 'EBS volumes, snapshots and instance store',
  minutes: 30,
  label: 'Core',
  prereqs: ['m05-l1', 'm02-l6'],
  exam: ['3.1', '4.1', '1.3'],
  simple: `An EBS volume is a disk that lives on the network in one Availability Zone and outlives the instance it is attached to. You pick its type for the job: gp3 for almost everything, io2 for databases that need very low latency, st1 and sc1 for large files read in sequence. Snapshots are incremental backups kept at Region level, and instance store is fast local disk that is wiped when the instance stops.`,
  analogy: {
    text: `An EBS volume is a locker in the same building as your desk: you can move to any desk in the building and keep using it. Instance store is the drawer of the desk itself, quick to reach and emptied whenever you give the desk up. A snapshot is a copy of the locker's contents kept at the head office for the whole city, from which you can fill a new locker in any building.`,
    limit: `A photocopy is complete on its own, but EBS snapshots after the first store only the blocks that changed, and a locker filled from one is unpacked lazily, box by box, the first time you open each box.`
  },
  how: [
    `### A network disk in one AZ
An {{term:Amazon EBS}} volume lives on storage servers in one Availability Zone and reaches the instance over the network through the Nitro card ({{lesson:m05-l1}}). It outlives the instance, can move to another instance in the same AZ, and can grow or change type while in use (Elastic Volumes: one change every six hours, never a shrink). Two numbers describe its speed. **IOPS**, operations per second, matter for small random reads and writes such as database pages. **Throughput**, MiB per second, matters for large sequential I/O such as log files; it is roughly IOPS times the I/O size. Each instance type also has its own EBS bandwidth ceiling.

Since November 2026 you can instead create a gp3 or io2 volume as a [Multi-AZ volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-multi-az-volumes.html): EBS writes every block synchronously to a standby replica in a second AZ of your choice, and you fail over with one \`FailoverVolumes\` call (EBS never fails over by itself), in exchange for slower writes, a higher price and no support in Auto Scaling groups or on Spot Instances.`,
    { type: 'table', caption: 'EBS volume types and instance store (ap-south-1)', head: ['Type', 'Use it for', 'Performance', 'Price'], rows: [
      ['{{term:gp3}} (SSD)', 'Boot volumes, application servers, most databases', '3,000 IOPS and 125 MiB/s included at any size; up to 80,000 IOPS (500 per GiB) and 2,000 MiB/s; 1 GiB to 64 TiB', '{{price:ebs.gp3.gbmonth}} per GB-month; extra IOPS {{price:ebs.gp3.iops.month}}, extra MiB/s {{price:ebs.gp3.throughput.month}}, each per month'],
      ['{{term:io2}} Block Express (SSD)', 'Databases that need steady sub-millisecond latency', 'Up to 256,000 IOPS (1,000 per GiB) and 4,000 MiB/s; 99.999% durability', '{{price:ebs.io2.gbmonth}} per GB-month plus {{price:ebs.io2.iops.month}} per IOPS-month'],
      ['st1 (HDD)', 'Large sequential jobs: log processing, exports', 'Up to 500 MiB/s; cannot be a boot volume', '{{price:ebs.st1.gbmonth}} per GB-month'],
      ['sc1 (HDD)', 'Cold data read a few times a year', 'Up to 250 MiB/s; cannot be a boot volume', '{{price:ebs.sc1.gbmonth}} per GB-month'],
      ['{{term:instance store}} (local NVMe)', 'Caches, scratch space, temporary files', 'Fast and local; lost on stop, hibernation, termination or host failure', 'Included with d types such as m8gd and c9gd']
    ] },
    `gp3 is the default answer: its baseline does not depend on size, and you pay for extra performance only when CloudWatch shows the need. Choose io2 when latency is the requirement: gp3 gives single-digit milliseconds, io2 averages under 500 microseconds.

### Snapshots
An {{term:EBS snapshot}} is a point-in-time, block-level backup stored at Region level (in S3 that EBS manages, not in your buckets), so it restores to any AZ. The first snapshot copies every written block; later ones copy only changed blocks. Copy snapshots to ap-south-2 for disaster recovery, and schedule them with Amazon Data Lifecycle Manager or AWS Backup. A restored volume is usable at once but fetches each block from S3 the first time it is read, so a database restored from a snapshot is slow at first. **Fast snapshot restore** removes that delay for chosen snapshots in chosen AZs, billed per snapshot and AZ for every hour it stays on ([EBS pricing](https://aws.amazon.com/ebs/pricing/)).

### Encryption by default
Encryption by default is an account setting per Region. Once on, every new volume, and every snapshot and volume made from it, is encrypted with the {{term:AWS managed key}} \`aws/ebs\` or a {{term:customer managed key}} you choose ({{lesson:m02-l6}}). The Nitro hardware does the work, so IOPS stay the same as unencrypted and latency barely changes. Existing unencrypted volumes stay unencrypted: copy a snapshot with encryption on and restore from the copy. Sharing an encrypted snapshot with another account needs a customer managed key, because the key policy of \`aws/ebs\` can never allow another account: encrypt with your own key, or, since November 2026, keep \`aws/ebs\` and [associate a customer managed key](https://docs.aws.amazon.com/ebs/latest/userguide/associated-kms-keys.html) with the snapshot (\`aws ec2 associate-kms-key-id\`), which the other account uses to copy it.

### Instance store
Instance store is NVMe storage on the host, encrypted by the hardware. It survives a reboot but not a stop, because the next start usually lands on another host. KiranaLoop keeps the catalogue service's resized-image cache there and nothing it cannot rebuild.`,
    { type: 'diagram', id: 'm05-l2-d1', title: 'Volumes stay in an AZ; snapshots belong to the Region', desc: 'In ap-south-1a the kl-catalogue instance, an m8gd.large, uses its local instance store for a cache and an encrypted gp3 volume in the same AZ. A snapshot of the gp3 volume is stored at Region level in ap-south-1. From the snapshot, a new volume is restored in ap-south-1b and attached to a replacement instance there, with fast snapshot restore avoiding slow first reads. The snapshot is also copied to ap-south-2 for disaster recovery.', w: 4, h: 2,
      groups: [
        { label: 'ap-south-1 (Mumbai)', from: [0, 0], to: [2, 1], kind: 'region' },
        { label: 'ap-south-1a', from: [0, 0], to: [0, 1], kind: 'az' },
        { label: 'ap-south-1b', from: [1, 0], to: [1, 1], kind: 'az' },
        { label: 'ap-south-2 (Hyderabad)', from: [3, 0], to: [3, 1], kind: 'region' }
      ],
      nodes: [
        { id: 'inst', label: 'kl-catalogue', sub: 'm8gd.large, cache on instance store', icon: 'instance', at: [0, 0], tone: 'accent' },
        { id: 'vol', label: 'gp3 volume', sub: 'encrypted, AZ-scoped', icon: 'disk', at: [0, 1] },
        { id: 'snap', label: 'EBS snapshot', sub: 'incremental, Region-wide', icon: 'backup', at: [2, 0] },
        { id: 'vol2', label: 'Restored volume', sub: 'fast snapshot restore', icon: 'disk', at: [1, 1] },
        { id: 'inst2', label: 'Replacement instance', icon: 'instance', at: [1, 0], tone: 'muted' },
        { id: 'copy', label: 'Snapshot copy', sub: 'for disaster recovery', icon: 'backup', at: [3, 0] }
      ],
      edges: [
        { from: 'inst', to: 'vol', label: 'attached', dir: '<->' },
        { from: 'vol', to: 'snap', label: 'snapshot' },
        { from: 'snap', to: 'vol2', label: 'restore' },
        { from: 'vol2', to: 'inst2', label: 'attach', dir: '<->' },
        { from: 'snap', to: 'copy', label: 'copy', style: 'dashed' }
      ] },
    { type: 'callout', kind: 'note', md: `**New since 30 November 2026: Adaptive Volumes.** gp3a and io2a bill for the data stored rather than the size provisioned, with a lower rate once a volume holds more than 500 GB. gp3a includes no baseline performance: you provision and pay for at least 1,000 IOPS and 125 MiB/s. AWS's guidance: gp3 below 250 GiB (boot volumes), gp3a when a volume usually has more than 250 GiB unused, io2a instead of io2. On 23 December 2026 the AWS price list shows ap-south-1 rates (gp3a stored data from {{price:ebs.gp3a.gbmonth}} per GB-month); check the EBS User Guide's Region list before relying on it.` }
  ],
  examples: [
    {
      title: 'Create, tune, snapshot and restore a catalogue data volume',
      intro: `This runs on AWS Emulator, which models the EBS control plane: volume states, limits, modifications and snapshots, but not real disks. Predict two things first: whether the new volume is encrypted, and whether EBS accepts a gp3 volume with 90,000 IOPS.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. Encryption by default: one switch per Region (repeat it in ap-south-2)
aws ec2 get-ebs-encryption-by-default --query EbsEncryptionByDefault
aws ec2 enable-ebs-encryption-by-default --query EbsEncryptionByDefault

# 2. A 100 GiB gp3 volume with more than the included 3,000 IOPS and 125 MiB/s
VOL=$(aws ec2 create-volume --availability-zone ap-south-1a --volume-type gp3 --size 100 --iops 6000 --throughput 250 --tag-specifications 'ResourceType=volume,Tags=[{Key=Name,Value=kl-catalogue-data}]' --query VolumeId --output text)
aws ec2 describe-volumes --volume-ids $VOL --query 'Volumes[0].{Type:VolumeType,GiB:Size,IOPS:Iops,MiBps:Throughput,Encrypted:Encrypted,AZ:AvailabilityZone}' --output table

# 3. Limits are enforced when you ask
aws ec2 create-volume --availability-zone ap-south-1a --volume-type gp3 --size 100 --iops 90000 || echo "rejected: gp3 stops at 80,000 IOPS"

# 4. Elastic Volumes: more performance while the volume stays in use
aws ec2 modify-volume --volume-id $VOL --iops 8000 --throughput 500 --query 'VolumeModification.[ModificationState,OriginalIops,TargetIops,OriginalThroughput,TargetThroughput]' --output text
aws ec2 describe-volumes-modifications --volume-ids $VOL --query 'VolumesModifications[0].[ModificationState,Progress]' --output text

# 5. Snapshot it, then restore into the other AZ with fast snapshot restore
SNAP=$(aws ec2 create-snapshot --volume-id $VOL --description "kl-catalogue-data before the 2026-12 upgrade" --query SnapshotId --output text)
aws ec2 wait snapshot-completed --snapshot-ids $SNAP
aws ec2 describe-snapshots --snapshot-ids $SNAP --query 'Snapshots[0].[State,Encrypted,VolumeSize]' --output text
aws ec2 enable-fast-snapshot-restores --availability-zones ap-south-1b --source-snapshot-ids $SNAP --query 'Successful[0].[AvailabilityZone,State]' --output text
aws ec2 create-volume --availability-zone ap-south-1b --snapshot-id $SNAP --volume-type gp3 --query '[VolumeId,AvailabilityZone,Size,Encrypted]' --output text
aws ec2 disable-fast-snapshot-restores --availability-zones ap-south-1b --source-snapshot-ids $SNAP --query 'Successful[0].State' --output text

# 6. Instance store comes with the type and cannot be added later
aws ec2 describe-instance-types --instance-types m8g.large m8gd.large --query 'InstanceTypes[].[InstanceType,InstanceStorageSupported,InstanceStorageInfo.TotalSizeInGB,InstanceStorageInfo.EncryptionSupport]' --output text`, run: { id: 'm05-l2-ebs', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:
- **Encryption by default was off** in this fresh account, and once enabled the new volume reported \`Encrypted: True\` without any \`--encrypted\` flag. Real accounts start with it off too, in every Region.
- **The 90,000 IOPS request was refused** with the documented range (3,000 to 80,000). On AWS a 100 GiB volume is also capped by the 500 IOPS per GiB ratio, so 50,000 is its real maximum.
- **The modification** moved from \`modifying\` towards \`optimizing\` while the volume stayed usable. Wait six hours before the next change to the same volume, and after growing a size, extend the partition and file system too (\`growpart\`, \`xfs_growfs\`).
- **The snapshot** is encrypted because its volume is, and the restored volume sits in **ap-south-1b**: snapshots belong to the Region, volumes to one AZ.
- **Fast snapshot restore** was switched off right after use, because it bills for every hour it stays on in each AZ.
- **Instance store** appears only on m8gd.large, with encryption marked as required: it is part of the type, not something you attach.`
    }
  ],
  tryIt: [
    { type: 'mcq', prompt: `KiranaLoop runs a self-managed PostgreSQL reporting replica on EC2. It needs 20,000 IOPS on a 500 GiB volume and steady sub-millisecond latency. Which volume type fits?`, options: [
      { text: 'io2 with 20,000 provisioned IOPS', correct: true, why: 'io2 Block Express averages under 500 microseconds for 16 KiB I/O on Nitro instances; latency, not IOPS, decides here.' },
      { text: 'gp3 with 20,000 provisioned IOPS', correct: false, why: 'gp3 can provision 20,000 IOPS at 500 GiB, but it delivers single-digit millisecond latency, not sub-millisecond.' },
      { text: 'st1, because it is the cheapest for 500 GiB', correct: false, why: 'st1 is a hard disk type built for sequential throughput; database pages are small random I/O.' },
      { text: 'Instance store on an m8gd type', correct: false, why: 'It is fast, but the data is lost when the instance stops; a database needs durable storage.' }
    ] },
    { type: 'predict', prompt: `An m8gd.large keeps \`/\` on its gp3 root volume and \`/scratch\` on its instance store. You **stop** it and start it again. What is on each after the start?`, options: [
      { text: '`/` is intact; `/scratch` is empty and must be formatted and mounted again', correct: true, why: 'EBS volumes persist across stop and start. Instance store data is lost on stop because the instance usually starts on a different host.' },
      { text: 'Both are intact, because it was a clean stop', correct: false, why: 'A clean stop still releases the host and its local disks.' },
      { text: 'Both are empty', correct: false, why: 'The root volume is EBS, which outlives stops and starts.' },
      { text: 'Both are intact, as after a reboot', correct: false, why: 'A reboot keeps instance store data because the instance stays on the same host; a stop does not.' }
    ] },
    { type: 'fill', prompt: `A 50 GiB gp3 volume includes ___ IOPS and ___ MiB/s of throughput at no extra charge. At this size the most IOPS you can provision is ___.`, answers: [['3000', '3,000'], ['125'], ['25000', '25,000']], explain: `Every gp3 volume includes 3,000 IOPS and 125 MiB/s. Extra IOPS are allowed up to 500 per GiB, so 50 GiB × 500 = 25,000 IOPS; 80,000 needs at least 160 GiB.` }
  ],
  mistakes: [
    { mistake: 'Snapshotting a database\'s data and log volumes one after another while it runs, then restoring a set that does not match.', fix: 'Take multi-volume, crash-consistent snapshots in one call (`create-snapshots` with the instance), or use application-consistent snapshots in AWS Backup or Data Lifecycle Manager. For managed databases, use RDS backups instead (Module 7).' },
    { mistake: 'Restoring a production volume from a snapshot during an incident and being surprised that the first hour of queries is slow.', fix: 'Enable fast snapshot restore on the snapshots you would restore in a hurry, in the AZs you would use, or read every block once after restoring. Turn it off afterwards.' },
    { mistake: 'Keeping the only copy of uploaded files on instance store because it benchmarks fastest.', fix: 'Instance store is for data you can rebuild. Keep uploads in S3 or on EBS with snapshots.' },
    { mistake: 'Terminating instances whose data volumes have `DeleteOnTermination` set to false, and paying for orphaned volumes and old snapshots for months.', fix: 'Tag every volume with an owner, set retention rules in Data Lifecycle Manager or AWS Backup, and review unattached volumes in Cost Explorer or Compute Optimizer.' }
  ],
  production: `**Cost.** A 100 GiB gp3 volume costs about {{cost:ebs.gp3.gbmonth * 100}} a month with its included 3,000 IOPS; provision more IOPS or throughput only when CloudWatch metrics such as \`VolumeQueueLength\` show you are at the limit. Migrating gp2 to gp3 is an online change that usually lowers the bill. Snapshots cost {{price:ebs.snapshot.gbmonth}} per GB-month of changed data stored, so retention rules matter more than snapshot frequency.

**Security.** Turn on encryption by default in every Region you use, including ap-south-2 before any disaster recovery copy lands there, and use a customer managed key when snapshots must be shared across accounts. Protect backups against deletion with Recycle Bin rules or AWS Backup Vault Lock.

**Design.** Keep Auto Scaling instances stateless: an 8 GiB gp3 root volume from the AMI and no data volumes, with state in RDS, DynamoDB or S3. Then a replaced instance loses nothing and you never restore an application server from a snapshot.`,
  deeper: `### Why deleting a snapshot rarely frees much
Snapshots share blocks. When you delete one, EBS removes only the blocks that no other snapshot needs, so deleting the oldest snapshot in a chain frees little and every remaining snapshot still restores a complete volume. The bill reflects the unique blocks stored, which is why a daily snapshot of a mostly unchanged volume is cheap.

### Multi-Attach
io2 volumes can attach to up to 16 Nitro instances in the same AZ at once. Each instance can write, so only cluster-aware file systems or applications that coordinate their writes can use it safely; an ordinary XFS or ext4 file system mounted on two instances corrupts itself.

### Lazy loading in numbers
A volume restored from a snapshot without fast snapshot restore reads each block from S3 on first access, with much higher latency than later reads. You can initialise it by reading every block once (for example with \`fio\` or \`dd\`), or pay for a fixed initialisation rate with Provisioned Rate for Volume Initialization when many volumes must be ready by a deadline.`,
  interview: {
    answer: `I default to gp3, because its 3,000 IOPS and 125 MiB/s baseline does not depend on size and I can add IOPS or throughput separately. I move to io2 when the requirement is steady sub-millisecond latency or more than gp3's 80,000 IOPS, and I use st1 or sc1 only for large sequential or cold data. Instance store is for caches and scratch data I can rebuild. A standard volume lives in one AZ, so for resilience I rely on incremental snapshots, which are Regional and can be copied to the disaster recovery Region, scheduled with Data Lifecycle Manager or AWS Backup. Encryption by default is on in every Region I use, with a customer managed key where snapshots are shared.`,
    followups: [
      { q: 'A database restored from a snapshot is slow for its first hour. Why, and what do you do?', a: 'The volume is usable immediately but loads each block from S3 on first read. For snapshots I may need in a hurry I enable fast snapshot restore in the target AZs, which removes the first-read penalty and bills per snapshot per AZ per hour, or I initialise the volume by reading every block before production traffic arrives.' },
      { q: 'How do you encrypt an existing unencrypted volume?', a: 'You cannot change it in place. Take a snapshot, copy the snapshot with encryption and the chosen KMS key, create a new volume from the copy and swap it in during a short maintenance window. With encryption by default on, the new volume is encrypted automatically.' }
    ]
  },
  recall: {
    line: 'gp3 by default (3,000 IOPS and 125 MiB/s included, up to 80,000 and 2,000); io2 for sub-millisecond latency (up to 256,000 IOPS); st1 and sc1 cannot boot; snapshots are incremental and Regional; FSR bills per snapshot per AZ-hour; encryption by default per Region; instance store dies on stop.',
    cards: [
      { front: 'What survives a stop: EBS or instance store?', back: 'EBS. Instance store survives a reboot but is lost on stop, hibernation, termination or host failure.' },
      { front: 'Where does an EBS snapshot live, and where can you restore it?', back: 'At Region level, in S3 managed by EBS. Restore it to any AZ in that Region, or copy it to another Region or account first.' },
      { front: 'What does encryption by default change, and what does it not?', back: 'Every new volume and snapshot copy in that Region is encrypted. Existing unencrypted volumes stay unencrypted until you copy a snapshot with encryption and restore from it.' }
    ]
  },
  quick: [
    { id: 'm05-l2-q1', type: 'single', stem: 'Which EBS volume type can be used as a boot volume?', options: [
      { text: 'gp3', correct: true, why: 'SSD types (gp3, gp2, io2, io1) can boot an instance; gp3 is the usual choice.' },
      { text: 'st1', correct: false, why: 'Throughput-optimised HDD volumes cannot be boot volumes.' },
      { text: 'sc1', correct: false, why: 'Cold HDD volumes cannot be boot volumes.' },
      { text: 'None: boot volumes must be instance store', correct: false, why: 'Current AMIs boot from EBS; instance-store-backed AMIs are a legacy option.' }
    ] },
    { id: 'm05-l2-q2', type: 'multi', stem: 'Which two statements about EBS snapshots are true? (Choose two.)', options: [
      { text: 'After the first snapshot, each new snapshot stores only the blocks that changed', correct: true, why: 'Snapshots are incremental and share unchanged blocks.' },
      { text: 'A snapshot taken in ap-south-1a can be restored to a volume in ap-south-1b', correct: true, why: 'Snapshots are stored at Region level, so any AZ in the Region can use them.' },
      { text: 'Snapshots appear as objects in one of your S3 buckets', correct: false, why: 'EBS stores them in S3 that it manages; you see them only through the EC2 and EBS APIs.' },
      { text: 'Fast snapshot restore is free once enabled', correct: false, why: 'It bills per snapshot per AZ for every hour it is enabled, with a one-hour minimum.' }
    ] },
    { id: 'm05-l2-q3', type: 'short', stem: 'How many IOPS does every gp3 volume include in its price, whatever its size?', accept: ['3000', '3,000', '3000 IOPS', '3,000 IOPS'], explain: '3,000 IOPS and 125 MiB/s are included. You can provision up to 80,000 IOPS (500 per GiB) and 2,000 MiB/s for an extra charge.' }
  ],
  refs: [
    { title: 'Amazon EBS General Purpose SSD volumes (Amazon EBS User Guide)', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html' },
    { title: 'Amazon EBS Provisioned IOPS SSD volumes (Amazon EBS User Guide)', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/provisioned-iops.html' },
    { title: 'Amazon EBS snapshots (Amazon EBS User Guide)', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html' }
  ]
}]);
