/* Module 7 registration. Lessons in m07-l1.js … m07-l9.js; cheat sheets in m07-x-dbselect.js (db-select, the
   module's cheat sheet) and m07-x-dynamodb.js (dynamodb, an extra reference sheet); lab in m07-y-lab.js; quiz,
   summary, references and the Phase 3 checkpoint in m07-z-wrap.js. */
COURSE.addModule({
  id: 'm07',
  num: 7,
  phase: 3,
  title: 'Databases: RDS, Aurora, DynamoDB and caching',
  sessions: 10,
  intro: `You already know relational databases from Oracle at work: transactions, indexes, redo logs, backups and the pain of an upgrade weekend. On AWS those ideas arrive as managed services, and the job changes. You no longer install or patch the engine; you choose it, size it, decide how it survives the loss of an Availability Zone, how it is backed up and upgraded, and what it costs every hour that nobody is looking at it.

This module builds KiranaLoop's data layer. The first four lessons cover the relational side and caching: an RDS for PostgreSQL database for reporting in the isolated subnets of \`kl-vpc\`, Aurora and what its shared storage changes, RDS Proxy and IAM authentication for Lambda functions, blue/green upgrades, and a Valkey cache in front of the catalogue. Lessons 7.5 to 7.9 then teach DynamoDB the way it must be learned, from access patterns: keys, partitions and consistency, Query and indexes, single-table design for \`kl-orders\`, capacity, Streams and transactions, backups and global tables, and a decision table for choosing a database. The lab loads 10,000 items into one table and proves that a conditional write stops overselling; the Phase 3 checkpoint closes the module.`,
  objectives: [
    'Configure an RDS for PostgreSQL database for production: storage type, Multi-AZ deployment, backups and point-in-time recovery, parameter groups and maintenance windows, without falling into the Extended Support charge.',
    'Explain Aurora\'s shared cluster volume, endpoints, replicas and failover, and choose between provisioned Aurora, Aurora Serverless v2, Global Database and cloning for a given need.',
    'Connect Lambda functions and Java services to relational databases with RDS Proxy, IAM database authentication and Secrets Manager, and upgrade an engine with a blue/green deployment.',
    'Put a Valkey cache in front of a database with cache-aside or write-through, TTLs and stampede protection, and say when ElastiCache Serverless, a durable cache or MemoryDB fits better.',
    'Design DynamoDB tables from access patterns: partition and sort keys, consistency, conditional writes, Query versus Scan, GSIs and LSIs, and single-table design with sparse indexes.',
    'Calculate DynamoDB read and write units, choose on-demand or provisioned capacity, and use TTL, Streams, transactions and batch operations correctly.',
    'Protect and distribute DynamoDB data with point-in-time recovery, backups, exports and global tables, and choose the right database for a workload with a decision table.'
  ],
  lessons: []
});
