import { types } from '../../../public/lab/engine.mjs';

// Capacity and latency are editable lab presets, independent of cloud quotas.
const profile = (category, role, path, baseline, latency, description) => ({
  category, role, path, capacity: baseline ? types[baseline][4] : '', latency, description,
});

export const PROFILES = {
  custom: profile('Diagram', 'Custom', 'M12 3 21 8v8l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v8', null, 0, 'Define your own component, label and traffic assumptions.'),
  client: profile('Diagram', 'Traffic source', 'M3 4h18v12H3z M8 21h8 M12 16v5', null, 0, 'Represents a browser, mobile device or another request source.'),
  service: profile('Compute', 'API service', 'M4 5h16v14H4z M9 10l-2 2 2 2 M15 10l2 2-2 2', 'api', 14, 'Handles application requests and calls downstream dependencies.'),
  compute: profile('Compute', 'Compute', 'M6 6h12v12H6z M9 9h6v6H9z M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3', 'api', 14, 'Runs application code on configurable compute capacity.'),
  container: profile('Compute', 'Container runtime', 'M12 3l9 5v8l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v8 M8 6l9 5', 'api', 14, 'Hosts containerized services or orchestration workloads.'),
  function: profile('Compute', 'Function', 'M13 2 5 14h6l-1 8 9-12h-6z', 'worker', 14, 'Runs code in response to an HTTP request, event or schedule.'),
  worker: profile('Compute', 'Worker', 'M12 3v2m0 14v2M3 12h2m14 0h2M6 6l2 2m8 8 2 2M6 18l2-2m8-8 2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z', 'worker', 15, 'Consumes queued work and processes it in the background.'),
  gateway: profile('Networking', 'Gateway', 'M4 4h16v16H4z M7 12h10m-4-4 4 4-4 4', 'lb', 5, 'Provides an entry point for routing requests to backend services.'),
  balancer: profile('Networking', 'Load balancer', 'M3 12h7m0 0 4-6h7m-11 6 4 6h7m-3-15 3 3-3 3m0 6 3 3-3 3', 'lb', 5, 'Distributes incoming traffic across connected backends. Set connection weights to model the split.'),
  cdn: profile('Networking', 'Edge delivery', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c-5 5-5 13 0 18m0-18c5 5 5 13 0 18', 'cdn', 4, 'Represents edge delivery. Set routing weights to estimate which requests reach the origin.'),
  network: profile('Networking', 'Network', 'M8 17H6a4 4 0 0 1-1-8 6 6 0 0 1 11-2 5 5 0 0 1 2 10h-2m-4-6v10m-3-3 3 3 3-3', null, 0, 'Shows a network, subnet or connection boundary in an architecture.'),
  sql: profile('Data', 'Relational database', 'M4 6c0-4 16-4 16 0s-16 4-16 0zm0 0v12c0 4 16 4 16 0V6 M4 12c0 4 16 4 16 0', 'db', 12, 'Stores relational data and serves reads and durable writes.'),
  document: profile('Data', 'Document or key-value store', 'M6 3h9l4 4v14H6z M14 3v5h5 M10 12h5m-5 4h5', 'db', 10, 'Stores documents or items; model throughput for your access pattern.'),
  cache: profile('Data', 'Cache', 'M3 9h18v10H3z M6 5h12v4 M7 14h4m4 0h2', 'cache', 3, 'Models an in-memory cache. Use traffic weights to estimate the share routed to the cache.'),
  storage: profile('Data', 'Storage', 'M3 6h18l-2 14H5z M2 6h20 M8 6V3h8v3 M9 13h6', 'cdn', 20, 'Stores files or objects for retrieval by an application or data pipeline.'),
  analytics: profile('Data', 'Analytics', 'M3 3v18h18 M7 17v-5m5 5V8m5 9V5', 'db', 30, 'Represents a warehouse, search index or analytics pipeline.'),
  queue: profile('Integration', 'Queue', 'M3 7h18v10H3z M8 7v10m8-10v10 M11 12h2', 'queue', 5, 'Buffers work between producers and consumers.'),
  event: profile('Integration', 'Event stream', 'M3 12h18 M6 8l-3 4 3 4m12-8 3 4-3 4 M9 5h6m-6 14h6', 'queue', 5, 'Carries events between independently deployed producers and consumers.'),
  security: profile('Security', 'Protection', 'M12 3l8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z M8 12l3 3 5-6', 'ratelimit', 3, 'Represents a firewall, rate limiter or traffic inspection layer.'),
  identity: profile('Security', 'Identity & secrets', 'M15 3a5 5 0 0 0-4 8l-7 7v3h3l7-7a5 5 0 1 0 1-11z M17 7h.1', 'api', 8, 'Represents authentication, authorization or secret management.'),
  observe: profile('Operations', 'Observability', 'M3 4h18v16H3z M6 13h3l2-5 3 8 2-3h2', null, 0, 'Shows logs, metrics, tracing or monitoring when documenting the system.'),
  ai: profile('Operations', 'AI inference', 'M12 2l2 7 7 3-7 2-2 8-2-8-8-2 8-3z', 'api', 50, 'Represents inference or orchestration. Enter measured capacity and latency for your model.'),
};

export const GROUPS = {
  Generic: { color: '#70c9fa', items: [
    ['Custom component', 'custom'], ['Client', 'client'], ['Browser', 'client'], ['Mobile app', 'client'],
    ['API service', 'service'], ['Web server', 'compute'], ['Container', 'container'], ['Kubernetes cluster', 'container'],
    ['Serverless function', 'function'], ['Worker', 'worker'], ['Load balancer', 'balancer'], ['Gateway', 'gateway'],
    ['Reverse proxy', 'gateway'], ['DNS', 'network'], ['Subnet', 'network'], ['CDN', 'cdn'],
    ['Database', 'sql'], ['PostgreSQL', 'sql'], ['MySQL', 'sql'], ['Read replica', 'sql'], ['Document DB', 'document'],
    ['Cache', 'cache'], ['Redis', 'cache'], ['Object storage', 'storage'], ['File storage', 'storage'],
    ['Search index', 'analytics'], ['Data warehouse', 'analytics'], ['Queue', 'queue'], ['Kafka', 'event'],
    ['Event bus', 'event'], ['Firewall', 'security'], ['Rate limiter', 'security'], ['Identity provider', 'identity'],
    ['Secrets vault', 'identity'], ['Metrics', 'observe'], ['Logs', 'observe'], ['Tracing', 'observe'], ['Inference endpoint', 'ai'],
  ] },
  AWS: { color: '#ffb65d', items: [
    ['EC2', 'compute'], ['Lambda', 'function'], ['ECS', 'container'], ['EKS', 'container'], ['Fargate', 'container'], ['Batch', 'worker'],
    ['API Gateway', 'gateway'], ['Elastic Load Balancing', 'balancer'], ['CloudFront', 'cdn'], ['VPC', 'network'], ['Route 53', 'network'],
    ['Direct Connect', 'network'], ['Transit Gateway', 'network'], ['PrivateLink', 'network'], ['RDS', 'sql'], ['Aurora', 'sql'],
    ['DynamoDB', 'document'], ['DocumentDB', 'document'], ['ElastiCache', 'cache'], ['S3', 'storage'], ['EBS', 'storage'],
    ['EFS', 'storage'], ['Redshift', 'analytics'], ['OpenSearch Service', 'analytics'], ['SQS', 'queue'], ['SNS', 'event'],
    ['EventBridge', 'event'], ['Kinesis Data Streams', 'event'], ['MSK', 'event'], ['Step Functions', 'event'], ['AWS WAF', 'security'],
    ['Shield', 'security'], ['IAM', 'identity'], ['Cognito', 'identity'], ['Secrets Manager', 'identity'], ['KMS', 'identity'],
    ['CloudWatch', 'observe'], ['X-Ray', 'observe'], ['Bedrock', 'ai'],
  ] },
  Azure: { color: '#75c8ff', items: [
    ['Virtual Machines', 'compute'], ['VM Scale Sets', 'compute'], ['Azure Functions', 'function'], ['App Service', 'service'],
    ['Container Apps', 'container'], ['Container Instances', 'container'], ['AKS', 'container'], ['Azure Batch', 'worker'],
    ['API Management', 'gateway'], ['Application Gateway', 'gateway'], ['Load Balancer', 'balancer'], ['Traffic Manager', 'balancer'],
    ['Azure Front Door', 'cdn'], ['Virtual Network', 'network'], ['Azure DNS', 'network'], ['ExpressRoute', 'network'],
    ['Private Link', 'network'], ['Azure SQL', 'sql'], ['Azure Database for PostgreSQL', 'sql'], ['Cosmos DB', 'document'],
    ['Azure Managed Redis', 'cache'], ['Blob Storage', 'storage'], ['Azure Files', 'storage'], ['Managed Disks', 'storage'],
    ['Data Lake Storage', 'storage'], ['Azure Synapse Analytics', 'analytics'], ['Azure AI Search', 'analytics'], ['Service Bus', 'queue'],
    ['Queue Storage', 'queue'], ['Event Grid', 'event'], ['Event Hubs', 'event'], ['Azure Firewall', 'security'],
    ['Azure WAF', 'security'], ['Microsoft Entra ID', 'identity'], ['Key Vault', 'identity'], ['Azure Monitor', 'observe'],
    ['Application Insights', 'observe'], ['Azure OpenAI', 'ai'],
  ] },
  'Google Cloud': { color: '#93abff', items: [
    ['Compute Engine', 'compute'], ['Cloud Run', 'container'], ['Cloud Run functions', 'function'], ['GKE', 'container'],
    ['App Engine', 'service'], ['Batch', 'worker'], ['API Gateway', 'gateway'], ['Apigee', 'gateway'],
    ['Cloud Load Balancing', 'balancer'], ['Cloud CDN', 'cdn'], ['VPC', 'network'], ['Cloud DNS', 'network'],
    ['Cloud NAT', 'network'], ['Cloud Interconnect', 'network'], ['Private Service Connect', 'network'], ['Cloud SQL', 'sql'],
    ['AlloyDB', 'sql'], ['Spanner', 'sql'], ['Firestore', 'document'], ['Bigtable', 'document'], ['Memorystore', 'cache'],
    ['Cloud Storage', 'storage'], ['Filestore', 'storage'], ['Persistent Disk', 'storage'], ['BigQuery', 'analytics'],
    ['Dataflow', 'analytics'], ['Dataproc', 'analytics'], ['Cloud Tasks', 'queue'], ['Pub/Sub', 'event'], ['Eventarc', 'event'],
    ['Workflows', 'event'], ['Cloud Armor', 'security'], ['Cloud IAM', 'identity'], ['Identity Platform', 'identity'],
    ['Secret Manager', 'identity'], ['Cloud KMS', 'identity'], ['Cloud Monitoring', 'observe'], ['Cloud Logging', 'observe'],
    ['Cloud Trace', 'observe'], ['Vertex AI', 'ai'],
  ] },
};

export function getComponentProfile(provider, service) {
  const key = GROUPS[provider]?.items.find(([label]) => label === service)?.[1];
  return PROFILES[key] || PROFILES.custom;
}
