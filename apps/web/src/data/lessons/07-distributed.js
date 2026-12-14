import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makeLesson(base, step) {
  return defineLesson({ ...base, steps: Array.isArray(step) ? step : [step] });
}

export const distributedLessons = [
  // ======================== MODULE 13: DISTRIBUTED SYSTEMS ========================
  makeLesson(
    {
      id: 'challenges-of-distribution', moduleIndex: 13, title: 'Challenges of Distribution (Fallacies)',
      subtitle: 'Partial failures, unbounded network delays, clock skew, and why RPC is NOT a local function call.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['fallacies', 'partial failure', 'distributed'],
      learnGoals: ['Internalize the Fallacies of Distributed Computing (the network is NOT reliable, latency is NOT zero)', 'Distinguish crash-stop failures from ambiguous partial failures (timeout = unknown state)', 'Design every remote call with explicit timeouts, retries, and idempotency'],
      exercise: 'When an RPC to a remote service times out after 2 seconds, list the 3 completely different states the remote server might actually be in.',
      quiz: [{ question: 'What makes partial failure in a distributed system fundamentally harder than a local crash?', options: ['Local crashes never happen', 'A timeout leaves the caller uncertain whether the request failed, is still running, or succeeded with a lost response', 'Networks never drop packets', 'Local RAM is slower'], answer: 1, explain: 'Ambiguity forces distributed designs to rely on idempotency, consensus, and leases.' }],
    },
    {
      short: 'Ambiguous Timeout', stage: 'PROBLEM', title: 'A network timeout means "unknown", not "failed"',
      body: 'Calling a remote service over a network can fail in transit, stall during GC pause, or succeed right before the reply drops. Every distributed algorithm exists to handle this ambiguity safely.',
      callout: { type: 'warn', title: 'THREE POSSIBILITIES', text: 'Timeout = (1) Request never arrived, (2) Server still processing, or (3) Server committed and reply was lost.' },
      changes: [{ kind: 'mod', text: 'Local Call (Binary) → Network RPC (Ambiguous)' }],
      metrics: [{ label: 'NETWORK', value: 'Unreliable', level: 'warn' }, { label: 'TIMEOUT', value: 'State Unknown', level: 'bad' }],
      nodes: placeNodes('chain3', [
        { id: 'a', type: 'server', label: 'Caller Svc', badge: 'Timeout 2s', status: 'warn', role: 'Cannot tell if B committed.' },
        { id: 'n', type: 'gateway', label: 'Unreliable\nNetwork', alert: 'PACKET DROP', status: 'hot', role: 'Delays, drops, reorders packets.' },
        { id: 'b', type: 'db', label: 'Remote Node', badge: 'Committed?', role: 'May have already executed.' },
      ]),
      edges: [{ from: 'a', to: 'n', kind: 'heavy' }, { from: 'n', to: 'b', kind: 'fail', label: 'Reply Lost' }],
    }
  ),

  makeLesson(
    {
      id: 'network-partitions', moduleIndex: 13, title: 'Network Partitions',
      subtitle: 'When a switch or fiber cut splits a healthy cluster into two isolated islands.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['partition', 'cap', 'isolation'],
      learnGoals: ['Understand how both halves of a cluster stay alive during a partition yet cannot talk to each other', 'Recognize asymmetric partitions (A can reach B, B cannot reach C, A can reach C)', 'Use Quorum majority rules so only one side continues accepting writes'],
      exercise: 'During a network partition between US-East and EU-West, both regions stay online. What breaks if both accept writes to the same user balance?',
      quiz: [{ question: 'During a network partition, how does a node tell the difference between a dead peer and a severed cable?', options: ['It pings the router directly', 'It CANNOT reliably distinguish a slow/partitioned peer from a crashed one — it must rely on quorum or leases', 'TCP tells it immediately', 'DNS reports cable cuts'], answer: 1, explain: 'Indistinguishability of crash vs partition is a fundamental theorem of asynchronous networks (FLP impossibility).' }],
    },
    {
      short: 'Split Islands', stage: 'PROBLEM', title: 'Both sides are alive, neither knows the other’s state',
      body: 'A top-of-rack switch failure cuts communication between Zone A and Zone B. Without a Quorum rule, both islands might think the other died and accept conflicting writes.',
      callout: { type: 'insight', title: 'QUORUM RULE', text: 'Require ⌊N/2⌋ + 1 votes to commit so at most ONE island can ever make progress during a partition.' },
      changes: [{ kind: 'mod', text: 'Inter-zone link severed → 2 isolated islands' }],
      metrics: [{ label: 'ZONE A', value: '2/3 (Quorum)', level: 'good' }, { label: 'ZONE B', value: '1/3 (Read-Only)', level: 'bad' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'db', label: 'Node A (AZ1)', badge: 'Quorum OK', role: 'Majority side.' },
        { id: 'b', type: 'db', label: 'Node B (AZ1)', badge: 'Quorum OK', role: 'Majority side.' },
        { id: 'c', type: 'db', label: 'Node C (AZ2)', alert: 'ISOLATED', status: 'hot', role: 'Minority cannot commit.' },
      ]),
      edges: [{ from: 'a', to: 'b', kind: 'health', active: true }, { from: 'a', to: 'c', kind: 'fail', label: 'Cut' }],
    }
  ),

  makeLesson(
    {
      id: 'split-brain-problem', moduleIndex: 13, title: 'Split-Brain Problem',
      subtitle: 'When two nodes both believe they are the Leader — and how Quorums & Fencing Tokens stop corruption.',
      duration: '8 min', difficulty: 'Advanced', tags: ['split brain', 'fencing', 'quorum'],
      learnGoals: ['Trace how a GC pause or network split creates two concurrent Leaders', 'Prevent Split Brain with Majority Quorum elections (odd cluster sizes: 3, 5)', 'Stop zombie leaders from corrupting storage using Fencing Tokens (monotonic epoch numbers)'],
      exercise: 'Old Leader A pauses for 20s (JVM GC). Cluster elects New Leader B. Leader A wakes up and sends a stale write to Storage. How does a Fencing Token block it?',
      quiz: [{ question: 'How does a Fencing Token prevent a paused "zombie" leader from corrupting data after a new leader is elected?', options: ['By rebooting the server', 'Every leader receives a strictly increasing epoch/token number; storage rejects any write carrying a token lower than the highest seen', 'By slowing down writes', 'By disabling heartbeats'], answer: 1, explain: 'When Leader B writes with token=34, storage permanently rejects any late write from zombie Leader A carrying token=33.' }],
    },
    {
      short: 'Fence Zombie', stage: 'SOLUTION', title: 'Monotonic Fencing Tokens reject stale zombie-leader writes',
      body: 'Leader A (Token 33) freezes during GC; the cluster elects Leader B (Token 34). When A wakes up and sends a delayed write, Storage sees `33 < 34` and rejects it cleanly.',
      callout: { type: 'warn', title: 'STORAGE MUST CHECK', text: 'Fencing only works if the downstream Storage/DB actually validates the token number on every write.' },
      changes: [{ kind: 'add', text: 'Monotonic Fencing Token check on Storage' }],
      metrics: [{ label: 'ZOMBIE (33)', value: 'Rejected', level: 'good' }, { label: 'LEADER (34)', value: 'Accepted', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'server', label: 'Zombie A', badge: 'Token 33', status: 'hot', role: 'Woke up after GC pause.' },
        { id: 'b', type: 'server', label: 'Leader B', badge: 'Token 34', role: 'Current legitimate leader.' },
        { id: 'd', type: 'db', label: 'Storage', badge: 'Min Token: 34', role: 'Rejects token < 34.' },
      ]),
      edges: [{ from: 'a', to: 'd', kind: 'fail', label: '33 Rejected' }, { from: 'b', to: 'd', kind: 'health', active: true, label: '34 Accepted' }],
    }
  ),

  makeLesson(
    {
      id: 'heartbeats', moduleIndex: 13, title: 'Heartbeats & Failure Detection',
      subtitle: 'Periodic liveness signals, timeout tuning, and Phi Accrual adaptive failure detectors.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['heartbeats', 'phi accrual', 'liveness'],
      learnGoals: ['Tune heartbeat interval vs timeout to balance fast detection against false positives', 'Distinguish Push Heartbeats (nodes report in) from Pull Health Probes (coordinator polls)', 'Understand Phi Accrual Failure Detectors (used by Cassandra/Akka) outputting suspicion probability'],
      exercise: 'If your heartbeat timeout is too aggressive (500 ms), what happens during a brief 600 ms network hiccup?',
      quiz: [{ question: 'What happens if a cluster’s heartbeat timeout is set TOO short?', options: ['Failures are never detected', 'Healthy nodes experiencing brief GC or network jitter get falsely declared dead, triggering unnecessary failover storms', 'Disk usage drops', 'Throughput doubles'], answer: 1, explain: 'False positives cause thrashing and unnecessary leader elections; Phi Accrual adapts to real network jitter.' }],
    },
    {
      short: 'Heartbeat Loop', stage: 'CONCEPT', title: 'Periodic heartbeats detect silent node crashes',
      body: 'Workers send lightweight heartbeats every 2 seconds. If 3 consecutive beats miss (6s threshold), the coordinator marks the node suspect and reassigns its partitions.',
      callout: { type: 'insight', title: 'PHI ACCRUAL', text: 'Instead of a rigid binary timeout, Phi Accrual tracks recent inter-arrival jitter and outputs a continuous suspicion score.' },
      changes: [{ kind: 'add', text: '2s Heartbeat Interval · 3-Miss Suspect Threshold' }],
      metrics: [{ label: 'INTERVAL', value: '2 s', level: 'good' }, { label: 'DETECT', value: '6 s', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'c', type: 'monitor', label: 'Coordinator', badge: 'Watches Beats', role: 'Tracks last-seen timestamps.' },
        { id: 'w1', type: 'server', label: 'Node 1', badge: 'Beat OK', role: 'Alive.' },
        { id: 'w2', type: 'server', label: 'Node 2', badge: 'Beat OK', role: 'Alive.' },
        { id: 'w3', type: 'server', label: 'Node 3', alert: 'MISSED 3x', status: 'down', role: 'Marked failed & reassigned.' },
      ]),
      edges: [{ from: 'w1', to: 'c', kind: 'health' }, { from: 'w2', to: 'c', kind: 'health' }, { from: 'w3', to: 'c', kind: 'fail', dim: true }],
    }
  ),

  makeLesson(
    {
      id: 'handling-failures-in-distributed-systems', moduleIndex: 13, title: 'Handling Failures (Retries, Backoff & Jitter)',
      subtitle: 'Preventing retry storms with Exponential Backoff, Full Jitter, and Retry Budgets.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['retries', 'backoff', 'jitter', 'retry storm'],
      learnGoals: ['Understand why immediate fixed-interval retries amplify outages into Retry Storms', 'Apply Exponential Backoff + Full Jitter (`random(0, min(cap, base * 2^attempt))`)', 'Enforce Retry Budgets (cap retries at 10% of total traffic) and retry only transient errors (503, 429, timeout)'],
      exercise: 'Why should you NEVER retry an HTTP 400 Bad Request or 403 Forbidden error?',
      quiz: [{ question: 'Why do AWS and Google strongly recommend adding random Jitter to Exponential Backoff?', options: ['To increase latency randomly', 'To spread out synchronized client retries so thousands of clients do not slam a recovering server at the exact same millisecond', 'To bypass rate limits', 'To skip TLS'], answer: 1, explain: 'Without jitter, synchronized clients retry in lockstep waves, repeatedly knocking down the recovering backend.' }],
    },
    {
      short: 'Backoff + Jitter', stage: 'SOLUTION', title: 'Desynchronize retries with Exponential Backoff + Full Jitter',
      body: 'Instead of 10,000 clients retrying every 1s in lockstep, Full Jitter spreads attempts randomly across growing windows (100 ms → 200 ms → 400 ms → 800 ms) so the backend recovers smoothly.',
      callout: { type: 'warn', title: 'RETRY ONLY TRANSIENT ERRORS', text: 'Retry 503, 429, and network timeouts (with idempotency). Never retry 400/401/403/404!' },
      changes: [{ kind: 'add', text: 'Exponential Backoff + Full Jitter + 10% Retry Budget' }],
      metrics: [{ label: 'RETRY STORM', value: 'Eliminated', level: 'good' }, { label: 'RECOVERY', value: 'Smooth', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Clients', sub: 'Full Jitter', role: 'Spread retry timestamps randomly.' },
        { id: 'g', type: 'shield', label: 'Retry Budget', badge: 'Max 10%', role: 'Caps total retry amplification.' },
        { id: 's', type: 'server', label: 'Recovering\nBackend', badge: 'Stabilized', role: 'Heals without wave spikes.' },
      ]),
      edges: [{ from: 'u', to: 'g', label: 'Jittered' }, { from: 'g', to: 's', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'consistency-models', moduleIndex: 13, title: 'Consistency Models (Linearizable → Eventual)',
      subtitle: 'The spectrum from Linearizability and Sequential Consistency down to Causal and Eventual.',
      duration: '10 min', difficulty: 'Advanced', tags: ['consistency', 'linearizability', 'causal', 'eventual'],
      learnGoals: ['Rank consistency models: Linearizability (strongest) → Sequential → Causal → Eventual (fastest)', 'Understand Session Guarantees: Read-Your-Writes and Monotonic Reads', 'Pick the weakest consistency that still preserves business correctness to maximize speed & availability'],
      exercise: 'Why does a comment thread need Causal Consistency (replies never appear before the parent comment) even if it does not need strict Linearizability?',
      quiz: [{ question: 'What does Linearizability (Strong Consistency) guarantee?', options: ['Replicas sync within 5 minutes', 'Every read sees the latest completed write globally, behaving as if there were a single copy of the data', 'Zero network latency', 'Clients never time out'], answer: 1, explain: 'Linearizability creates the illusion of a single atomic copy, at the cost of higher cross-node coordination latency.' }],
    },
    {
      short: 'Consistency Ladder', stage: 'CONCEPT', title: 'Stronger consistency costs coordination latency',
      body: 'Linearizable stores (etcd, Spanner) coordinate globally for real-time freshness. Causal and Eventual stores (Cassandra, Dynamo) reply locally in milliseconds and converge asynchronously.',
      callout: { type: 'insight', title: 'READ-YOUR-WRITES', text: 'Users tolerate seeing someone else’s post 2 seconds late, but hate NOT seeing their own edit immediately!' },
      changes: [{ kind: 'add', text: 'Linearizable (CP) ↔ Causal ↔ Eventual (AP) Spectrum' }],
      metrics: [{ label: 'LINEARIZABLE', value: 'Slow / Exact', level: 'warn' }, { label: 'EVENTUAL', value: 'Fast / Converge', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'l', type: 'db', label: 'Linearizable', badge: 'Spanner / Raft', role: 'Global real-time order.' },
        { id: 'c', type: 'server', label: 'Causal', badge: 'Cause → Effect', role: 'Preserves parent-reply order.' },
        { id: 'e', type: 'cache', label: 'Eventual', badge: 'DNS / Feeds', role: 'Fastest; converges over time.' },
      ]),
      edges: [{ from: 'l', to: 'c', label: 'Lower Latency' }, { from: 'c', to: 'e', kind: 'health', label: 'Higher Avail.' }],
    }
  ),

  makeLesson(
    {
      id: 'clock-synchronization', moduleIndex: 13, title: 'Clock Sync (NTP vs TrueTime)',
      subtitle: 'Why physical wall clocks drift across servers — and why timestamps cannot safely order distributed events.',
      duration: '8 min', difficulty: 'Advanced', tags: ['ntp', 'truetime', 'clock skew'],
      learnGoals: ['Understand quartz crystal drift and why NTP only syncs clocks within ~10–100 ms (and can jump backward!)', 'See why Last-Write-Wins (LWW) using wall-clock timestamps silently drops writes under clock skew', 'Understand how Google Spanner’s TrueTime uses atomic clocks + GPS with bounded uncertainty intervals'],
      exercise: 'Node A’s clock is 40 ms fast. User edits a doc on Node A, then 10 ms later edits it on Node B. Under wall-clock LWW, which edit wins—and why is that wrong?',
      quiz: [{ question: 'Why is using `Date.now()` (wall-clock time) across multiple servers unsafe for ordering concurrent distributed writes?', options: ['JavaScript cannot read dates', 'Physical clocks drift and NTP jumps can make an earlier event appear to have a later timestamp, silently losing writes under LWW', 'Timestamps take too much RAM', 'SQL has no timestamp type'], answer: 1, explain: 'Use monotonic clocks for measuring durations and Logical/Vector Clocks or TrueTime for ordering distributed events.' }],
    },
    {
      short: 'Clock Drift', stage: 'PROBLEM', title: 'NTP drift breaks wall-clock Last-Write-Wins',
      body: 'Server A’s clock runs 40 ms ahead of Server B. A write on B that happened AFTER A carries an earlier timestamp — causing naive LWW to discard the newer write silently.',
      callout: { type: 'insight', title: 'SPANNER TRUETIME', text: 'Google Spanner bounds clock uncertainty to < 7 ms using GPS + atomic clocks, then deliberately waits out the uncertainty window ("commit wait") before releasing locks.' },
      changes: [{ kind: 'mod', text: '40 ms Clock Skew → Newer write silently dropped' }],
      metrics: [{ label: 'NTP SKEW', value: '10–100 ms', level: 'warn' }, { label: 'TRUETIME', value: '< 7 ms bound', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'server', label: 'Node A', badge: '+40ms Fast', status: 'warn', role: 'Clock ahead of real time.' },
        { id: 'b', type: 'server', label: 'Node B', badge: 'Real Time', role: 'Newer write looks older.' },
        { id: 'd', type: 'db', label: 'LWW Store', alert: 'WRITE LOST', status: 'hot', role: 'Keeps higher timestamp blindly.' },
      ]),
      edges: [{ from: 'a', to: 'd', label: 'ts=10:00.040' }, { from: 'b', to: 'd', kind: 'fail', label: 'ts=10:00.010' }],
    }
  ),

  makeLesson(
    {
      id: 'logical-clocks', moduleIndex: 13, title: 'Logical Clocks & Lamport Timestamps',
      subtitle: 'Track causal "happened-before" ordering across machines without relying on physical wall clocks.',
      duration: '8 min', difficulty: 'Advanced', tags: ['lamport', 'logical clocks', 'causality'],
      learnGoals: ['Understand the Happened-Before relation (`a → b`)', 'Apply Lamport’s rule: increment counter on local event; on receive, set `t = max(local, msg_t) + 1`', 'Recognize Lamport’s limit: `L(a) < L(b)` does NOT prove `a` caused `b` (they may be concurrent)'],
      exercise: 'Node A (t=2) sends a message to Node B (t=5). What is Node B’s Lamport timestamp right after receiving the message?',
      quiz: [{ question: 'If Node A sends a message with Lamport timestamp 8 to Node B whose local counter is 3, what does Node B update its counter to?', options: ['3', '4', 'max(3, 8) + 1 = 9', '11'], answer: 2, explain: 'Setting `max(local, received) + 1` guarantees every causally dependent event has a strictly larger timestamp.' }],
    },
    {
      short: 'Lamport Rule', stage: 'CONCEPT', title: 'Causal counters: `t = max(local, received) + 1`',
      body: 'Every node keeps a simple integer counter. Sending attaches the counter; receiving jumps to `max(local, msg) + 1`. If A caused B, `L(A) < L(B)` is mathematically guaranteed.',
      callout: { type: 'insight', title: 'TOTAL ORDER', text: 'Break ties between equal Lamport timestamps using `(timestamp, node_id)` to create a deterministic total order across the cluster.' },
      changes: [{ kind: 'add', text: 'Lamport Logical Counters across Nodes A & B' }],
      metrics: [{ label: 'WALL CLOCK', value: 'Not Needed', level: 'good' }, { label: 'CAUSAL ORDER', value: 'Guaranteed', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'a', type: 'server', label: 'Node A', badge: 't = 2 → 3', role: 'Sends msg(t=3).' },
        { id: 'b', type: 'server', label: 'Node B', badge: 'max(1,3)+1=4', role: 'Advances causal clock.' },
        { id: 'c', type: 'server', label: 'Node C', badge: 'max(4,4)+1=5', role: 'Preserves causal chain.' },
      ]),
      edges: [{ from: 'a', to: 'b', kind: 'health', label: 't=3' }, { from: 'b', to: 'c', kind: 'health', label: 't=4' }],
    }
  ),

  makeLesson(
    {
      id: 'vector-clocks', moduleIndex: 13, title: 'Vector Clocks & Conflict Detection',
      subtitle: 'Detect true concurrent conflicting writes (siblings) in Dynamo-style multi-leader stores.',
      duration: '8 min', difficulty: 'Advanced', tags: ['vector clocks', 'dynamo', 'conflicts'],
      learnGoals: ['Represent each node’s causal knowledge as a vector `[A:2, B:1, C:0]`', 'Distinguish causal ancestry (`V1 < V2` → overwrite safely) from true concurrency (`V1 ∥ V2` → conflict!)', 'Surface conflicting siblings to application logic (e.g., Amazon shopping cart union merge)'],
      exercise: 'Compare `[A:2, B:1]` and `[A:1, B:2]`. Is one an ancestor of the other, or are they concurrent conflicts?',
      quiz: [{ question: 'What can Vector Clocks detect that single-integer Lamport Timestamps cannot?', options: ['Exact wall-clock time in UTC', 'Whether two events are truly concurrent (conflicting siblings) versus causally ordered', 'Disk sector errors', 'Network bandwidth'], answer: 1, explain: 'If neither vector dominates the other element-wise (e.g., [2,1] vs [1,2]), the two writes happened concurrently and must be merged.' }],
    },
    {
      short: 'Detect Siblings', stage: 'SOLUTION', title: 'Compare per-node vectors to catch concurrent conflicts',
      body: 'Cart version `[A:2, B:1]` and `[A:1, B:2]` are neither greater nor lesser element-wise. The store flags them as concurrent siblings so the client merges both items without losing either.',
      callout: { type: 'tip', title: 'AMAZON CART MERGE', text: 'In Dynamo, merging conflicting shopping carts via set union ensures an added item never vanishes.' },
      changes: [{ kind: 'add', text: 'Vector Clock Conflict Detection → Sibling Merge' }],
      metrics: [{ label: 'CONFLICTS', value: 'Detected', level: 'good' }, { label: 'LOST WRITES', value: '0', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'server', label: 'Replica A', badge: '[A:2, B:1]', status: 'warn', role: 'Added Book.' },
        { id: 'b', type: 'server', label: 'Replica B', badge: '[A:1, B:2]', status: 'warn', role: 'Added Charger.' },
        { id: 'm', type: 'db', label: 'Merge View', badge: '[A:2, B:2]', role: 'Keeps Book + Charger.' },
      ]),
      edges: [{ from: 'a', to: 'm', label: 'Sibling 1' }, { from: 'b', to: 'm', label: 'Sibling 2' }],
    }
  ),

  makeLesson(
    {
      id: 'consensus-algorithms', moduleIndex: 13, title: 'Consensus & Paxos Overview',
      subtitle: 'Getting unreliable nodes to agree on a single value — the bedrock of ZooKeeper, etcd, and Spanner.',
      duration: '9 min', difficulty: 'Advanced', tags: ['consensus', 'paxos', 'quorum'],
      learnGoals: ['Understand the 3 consensus properties: Agreement, Validity, and Termination', 'Trace Paxos phases: Phase 1 (Prepare / Promise) and Phase 2 (Accept / Accepted)', 'Know why Multi-Paxos elects a stable Leader to skip Phase 1 on steady-state writes'],
      exercise: 'Why do production systems like Chubby and Spanner run Multi-Paxos instead of Basic Single-Decree Paxos on every write?',
      quiz: [{ question: 'What problem do Consensus Algorithms (Paxos, Raft) solve?', options: ['Compressing images', 'Getting a cluster of distributed nodes to agree on a single ordered log of values even when some nodes crash or messages drop', 'Sorting local arrays', 'Encrypting HTTP'], answer: 1, explain: 'Consensus underpins leader election, distributed locks, configuration stores (etcd), and strongly consistent databases.' }],
    },
    {
      short: 'Prepare → Accept', stage: 'CONCEPT', title: 'Two-phase Quorum agreement across Acceptors',
      body: 'In Paxos, a Proposer gets a majority Promise (Phase 1) with a higher proposal number, then gets a majority Accept (Phase 2). Because any two majorities overlap, once chosen, a value can never be overwritten.',
      callout: { type: 'insight', title: 'OVERLAPPING QUORUMS', text: 'Every majority of N nodes shares at least 1 overlapping node with every other majority — that overlap carries forward the already-chosen value.' },
      changes: [{ kind: 'add', text: 'Paxos Prepare/Promise → Accept/Accepted Quorum' }],
      metrics: [{ label: 'SAFETY', value: 'Proven', level: 'good' }, { label: 'QUORUM', value: '⌊N/2⌋ + 1', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'p', type: 'server', label: 'Proposer', badge: 'Proposal #5', role: 'Drives Prepare & Accept.' },
        { id: 'a1', type: 'db', label: 'Acceptor 1', badge: 'Promise ✓', role: 'Majority vote 1.' },
        { id: 'a2', type: 'db', label: 'Acceptor 2', badge: 'Promise ✓', role: 'Majority vote 2.' },
        { id: 'a3', type: 'db', label: 'Acceptor 3', badge: 'Slow', status: 'warn', role: 'Not needed for 2/3 quorum.' },
      ]),
      edges: [{ from: 'p', to: 'a1', kind: 'health' }, { from: 'p', to: 'a2', kind: 'health' }, { from: 'p', to: 'a3', dim: true }],
    }
  ),

  makeLesson(
    {
      id: 'raft-algorithm', moduleIndex: 13, title: 'Raft Consensus Algorithm',
      subtitle: 'Understandable consensus powering etcd (Kubernetes), CockroachDB, and TiKV.',
      duration: '11 min', difficulty: 'Advanced', tags: ['raft', 'etcd', 'leader election', 'quorum'],
      learnGoals: ['Trace Raft’s 3 node states: Leader, Follower, Candidate', 'Follow randomized election timeouts (preventing split-vote livelocks) and AppendEntries log replication', 'Understand why Raft clusters always use odd node counts (3 or 5)'],
      exercise: 'A 5-node Raft cluster loses 2 nodes. Can it still commit writes? What if a 3rd node fails?',
      quiz: [{ question: 'Why does Raft give each Follower a RANDOMIZED election timeout (e.g., 150–300 ms)?', options: ['To save CPU', 'So one Follower times out first and wins the election cleanly instead of all Followers becoming Candidates simultaneously and splitting votes', 'To randomize log order', 'To disable heartbeats'], answer: 1, explain: 'Randomized timeouts break symmetry and resolve elections in a single round almost every time.' }],
    },
    [
      {
        short: 'Quorum 2/3', stage: 'CONCEPT', title: 'Leader replicates log entries to a majority Quorum',
        body: 'In Raft, all writes go through the Leader, which appends to its log and sends `AppendEntries` to Followers. Once a majority (2/3) confirms, the entry commits and applies to the state machine.',
        callout: { type: 'insight', title: 'ODD CLUSTER SIZES', text: '3 nodes tolerate 1 failure; 5 nodes tolerate 2 failures. 4 nodes only tolerate 1 failure — strictly worse value than 3.' },
        changes: [{ kind: 'add', text: '3-node Raft Cluster (Term 4 · Quorum 2/3)' }],
        metrics: [{ label: 'QUORUM', value: '2 / 3', level: 'good' }, { label: 'LEADER', value: 'Node A', level: 'good' }],
        nodes: placeNodes('triangle3', [
          { id: 'a', type: 'db', label: 'Node A\n(Leader)', badge: 'Term 4', tag: 'heartbeat', role: 'Replicates log to followers.' },
          { id: 'b', type: 'db', label: 'Node B\n(Follower)', badge: 'Synced', role: 'Confirms AppendEntries.' },
          { id: 'c', type: 'db', label: 'Node C\n(Follower)', badge: 'Synced', role: 'Confirms AppendEntries.' },
        ]),
        edges: [{ from: 'a', to: 'b', kind: 'health', label: 'Append' }, { from: 'a', to: 'c', kind: 'health', label: 'Append' }],
      },
      {
        short: '2–1 Partition', stage: 'PROBLEM', title: 'Minority partition safely blocked from committing',
        body: 'Node C loses connectivity. Side {A, B} still holds 2/3 votes and commits normally. Node C has only 1/3 votes and cannot commit — zero Split Brain.',
        callout: { type: 'tip', title: 'KUBERNETES ETCD', text: 'Kubernetes stores all cluster state in a 3- or 5-node Raft etcd cluster.' },
        changes: [{ kind: 'mod', text: 'Node C isolated (1/3) · Majority {A, B} healthy' }],
        metrics: [{ label: 'MAJORITY', value: '2 / 3 OK', level: 'good' }, { label: 'ISOLATED', value: 'Node C', level: 'bad' }],
        nodes: placeNodes('triangle3', [
          { id: 'a', type: 'db', label: 'Node A\n(Leader)', badge: 'Quorum OK', role: 'Commits with B.' },
          { id: 'b', type: 'db', label: 'Node B\n(Follower)', badge: 'Synced', role: 'Majority partner.' },
          { id: 'c', type: 'db', label: 'Node C', alert: 'NO QUORUM', status: 'hot', role: 'Cannot commit alone.' },
        ]),
        edges: [{ from: 'a', to: 'b', kind: 'health', active: true }, { from: 'a', to: 'c', kind: 'fail', label: 'Partition' }],
      },
    ]
  ),

  makeLesson(
    {
      id: 'leader-election', moduleIndex: 13, title: 'Leader Election',
      subtitle: 'Coordinating a single active primary for cron schedulers, DB failover, and Kafka partitions.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['leader election', 'leases', 'zookeeper', 'etcd'],
      learnGoals: ['Elect a single active leader using consensus-backed Leases / Ephemeral Nodes (etcd, ZooKeeper)', 'Renew leases periodically before TTL expiry so a crashed leader relinquishes control automatically', 'Pair elected leaders with Fencing Tokens for safety'],
      exercise: 'You run 5 instances of a billing cron service for high availability, but only 1 instance must charge monthly subscriptions. How does Leader Election solve this?',
      quiz: [{ question: 'How do ZooKeeper ephemeral znodes or etcd leases ensure a crashed leader does not hold leadership forever?', options: ['An engineer deletes it manually', 'Leadership is tied to a time-bounded Lease/Session; if the leader dies and stops renewing heartbeats, the lease expires automatically and triggers a new election', 'It reboots all nodes', 'It uses DNS'], answer: 1, explain: 'Expiring leases guarantee automatic failover without human intervention.' }],
    },
    {
      short: 'Lease Election', stage: 'SOLUTION', title: 'Consensus-backed Lease elects exactly one active Leader',
      body: 'Five worker instances race to acquire the `billing-leader` lease in etcd. Node 1 wins and renews its 10s lease via heartbeats; if Node 1 crashes, the lease expires and Node 2 takes over.',
      callout: { type: 'tip', title: 'DONT ROLL YOUR OWN', text: 'Use etcd leases, ZooKeeper ephemeral nodes, or Kubernetes Lease objects rather than writing custom election protocols.' },
      changes: [{ kind: 'add', text: 'etcd 10s Leader Lease across 3 Standby Nodes' }],
      metrics: [{ label: 'LEADERS', value: 'Exactly 1', level: 'good' }, { label: 'LEASE TTL', value: '10 s', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'e', type: 'db', label: 'etcd /\nZooKeeper', badge: 'Lease Store', role: 'Atomic Compare-And-Swap.' },
        { id: 'n1', type: 'server', label: 'Node 1', badge: 'LEADER ★', role: 'Renews lease every 3s.' },
        { id: 'n2', type: 'server', label: 'Node 2', badge: 'Standby', role: 'Watches lease expiry.' },
        { id: 'n3', type: 'server', label: 'Node 3', badge: 'Standby', role: 'Watches lease expiry.' },
      ]),
      edges: [{ from: 'n1', to: 'e', kind: 'health', active: true, label: 'Renew' }, { from: 'n2', to: 'e', dim: true, label: 'Watch' }, { from: 'n3', to: 'e', dim: true, label: 'Watch' }],
    }
  ),

  makeLesson(
    {
      id: 'distributed-locks', moduleIndex: 13, title: 'Distributed Locks & Fencing Tokens',
      subtitle: 'Mutual exclusion across machines — Redis `SET NX PX` for efficiency vs etcd/ZooKeeper for strict safety.',
      duration: '9 min', difficulty: 'Advanced', tags: ['distributed locks', 'redlock', 'fencing token'],
      learnGoals: ['Implement basic locks with Redis `SET key owner NX PX 10000` + atomic Lua unlock checking owner', 'Distinguish Efficiency locks (avoiding duplicate work) from Correctness locks (preventing data corruption)', 'Always pair correctness locks with Fencing Tokens validated by storage'],
      exercise: 'Why must a Redis lock’s `DEL` command check that the stored value matches the caller’s unique token before deleting?',
      quiz: [{ question: 'What happens if Worker A’s Redis lock expires during a long GC pause, Worker B acquires it, and then Worker A blindly runs `DEL lock_key`?', options: ['Nothing bad happens', 'Worker A accidentally deletes Worker B’s active lock, allowing Worker C to enter the critical section simultaneously', 'Redis crashes', 'Worker B speeds up'], answer: 1, explain: 'Always unlock with a Lua script verifying `GET key == my_token` before calling `DEL`.' }],
    },
    {
      short: 'Safe Lock', stage: 'SOLUTION', title: 'Atomic Lock + Owner Token + Storage Fencing',
      body: 'Acquire a lock with TTL and a unique owner ID + monotonic Fencing Token. Release via Lua checking ownership, and validate the Fencing Token at the Database to guarantee correctness.',
      callout: { type: 'warn', title: 'REDIS VS ETCD', text: 'Use Redis locks for efficiency (skipping duplicate cron work). Use Raft-backed etcd/ZooKeeper + Fencing Tokens when correctness is mission-critical.' },
      changes: [{ kind: 'add', text: 'Atomic Lock Lease + Lua Owner Release + Fencing' }],
      metrics: [{ label: 'MUTUAL EXCL.', value: 'Safe', level: 'good' }, { label: 'FENCING', value: 'Enforced', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'w', type: 'server', label: 'Worker A', badge: 'Owner + #42', role: 'Holds time-bounded lease.' },
        { id: 'l', type: 'cache', label: 'Lock Manager\n(etcd/Redis)', badge: 'NX + TTL', role: 'Grants monotonic token #42.' },
        { id: 'd', type: 'db', label: 'Protected DB', badge: 'Verify #42', role: 'Rejects stale token < #42.' },
      ]),
      edges: [{ from: 'w', to: 'l', label: 'Acquire' }, { from: 'w', to: 'd', kind: 'health', active: true, label: 'Write (#42)' }],
    }
  ),

  makeLesson(
    {
      id: 'gossip-protocol', moduleIndex: 13, title: 'Gossip Protocol',
      subtitle: 'Decentralized epidemic state dissemination scaling to thousands of nodes in O(log N) rounds.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['gossip', 'swim', 'cassandra', 'consul'],
      learnGoals: ['Understand how each node periodically picks 1–3 random peers to exchange membership/health state', 'Appreciate O(log N) convergence speed with zero central coordinator bottleneck', 'Recognize real-world users: Cassandra, Consul (SWIM), Redis Cluster, and Dynamo'],
      exercise: 'In a 1,000-node cluster where every node gossips with 2 random peers per second, roughly how many seconds does it take for a node failure to reach everyone?',
      quiz: [{ question: 'How fast does information spread across N nodes using a Gossip Protocol?', options: ['O(N²) rounds', 'O(N) rounds', 'O(log N) rounds (exponential epidemic spread)', 'O(1) single packet'], answer: 2, explain: 'Doubling informed nodes each round reaches 1,000 nodes in ~10 rounds and 1,000,000 nodes in ~20 rounds with zero SPOF.' }],
    },
    {
      short: 'Epidemic Spread', stage: 'CONCEPT', title: 'Random peer-to-peer gossip converges in O(log N) rounds',
      body: 'Every second, each node shares its membership table with random peers. Updates spread exponentially like rumors — tolerating massive churn with no central master.',
      callout: { type: 'insight', title: 'EVENTUAL MEMBERSHIP', text: 'Gossip trades strict instant consistency for boundless scalability and fault tolerance.' },
      changes: [{ kind: 'add', text: 'Decentralized O(log N) Gossip Mesh' }],
      metrics: [{ label: 'CONVERGENCE', value: 'O(log N)', level: 'good' }, { label: 'MASTER SPOF', value: 'None', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'server', label: 'Node A', badge: 'State v5', role: 'Picks random peer.' },
        { id: 'b', type: 'server', label: 'Node B', badge: 'Synced v5', role: 'Spreads v5 onward.' },
        { id: 'c', type: 'server', label: 'Node C', badge: 'Synced v5', role: 'Converges in log N.' },
      ]),
      edges: [{ from: 'a', to: 'b', kind: 'health' }, { from: 'b', to: 'c', kind: 'health' }, { from: 'c', to: 'a', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'crdts', moduleIndex: 13, title: 'CRDTs (Conflict-Free Replicated Data Types)',
      subtitle: 'Mathematically guaranteed convergence for offline-first apps, Figma, and collaborative editors.',
      duration: '8 min', difficulty: 'Advanced', tags: ['crdt', 'offline-first', 'figma', 'convergence'],
      learnGoals: ['Understand the 3 algebraic properties that guarantee conflict-free merge: Commutative, Associative, Idempotent', 'See concrete examples: G-Counter (per-node increment map), PN-Counter, LWW-Element-Set, RGA text', 'Enable instant 0 ms local edits offline that merge automatically upon reconnect'],
      exercise: 'Why does a G-Counter (storing `{A: 5, B: 3}` and merging with `max()` per key) converge cleanly even if network packets arrive twice or out of order?',
      quiz: [{ question: 'What mathematical properties of a CRDT merge function guarantee all replicas converge to the exact same state regardless of message order or duplicates?', options: ['Linear and quadratic', 'Commutative (a⊔b = b⊔a), Associative, and Idempotent (a⊔a = a)', 'Encrypted and compressed', 'Synchronous and locked'], answer: 1, explain: 'Because merge is order-independent and duplicate-safe, replicas always converge without central coordination.' }],
    },
    {
      short: 'CRDT Merge', stage: 'SOLUTION', title: 'Edit locally offline → Automatic conflict-free convergence',
      body: 'User A and User B edit offline simultaneously. When connectivity returns, both replicas apply the CRDT merge function and mathematically converge to the identical state with zero central lock.',
      callout: { type: 'insight', title: 'POWERING MODERN COLLAB', text: 'Figma, Linear, Apple Notes, and Redis Enterprise Active-Active all rely on CRDTs for lag-free multi-user editing.' },
      changes: [{ kind: 'add', text: 'Commutative/Idempotent CRDT Replica Merge' }],
      metrics: [{ label: 'LOCAL EDIT', value: '0 ms', level: 'good' }, { label: 'CONFLICTS', value: 'Auto-Merged', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'users', label: 'Client A', sub: '{A:5, B:2}', role: 'Offline edits locally.' },
        { id: 'b', type: 'users', label: 'Client B', sub: '{A:3, B:7}', role: 'Offline edits locally.' },
        { id: 'm', type: 'server', label: 'Merged State', badge: '{A:5, B:7}', role: 'max() per key converges.' },
      ]),
      edges: [{ from: 'a', to: 'm', kind: 'health', label: 'Sync' }, { from: 'b', to: 'm', kind: 'health', label: 'Sync' }],
    }
  ),

  makeLesson(
    {
      id: 'operational-transformation', moduleIndex: 13, title: 'Operational Transformation (OT)',
      subtitle: 'How Google Docs transforms concurrent character indices in real time via a central server.',
      duration: '7 min', difficulty: 'Advanced', tags: ['ot', 'google docs', 'collaborative editing'],
      learnGoals: ['See why naive index-based edits (`insert("X", pos=2)`) diverge when two users type concurrently', 'Understand how OT transforms incoming operation indices against earlier server-ordered ops', 'Compare OT (central server, tiny memory) vs CRDTs (decentralized/offline-first, slightly more metadata)'],
      exercise: 'Doc is `"ABC"`. User 1 inserts `"X"` at index 0 (`"XABC"`). Concurrently, User 2 deletes index 2 (`"C"`). How must OT transform User 2’s delete index?',
      quiz: [{ question: 'How does Operational Transformation (OT) differ architecturally from CRDTs?', options: ['OT does not work for text', 'OT typically relies on a central server to establish a canonical order and transform conflicting operation indices, whereas CRDTs can merge peer-to-peer without a central coordinator', 'CRDTs cannot work offline', 'OT uses SQL locks on every keystroke'], answer: 1, explain: 'Google Docs uses OT with a central server; Figma and local-first apps favor CRDTs.' }],
    },
    {
      short: 'Transform Index', stage: 'CONCEPT', title: 'Central server transforms concurrent edit positions',
      body: 'User 1 inserts at index 0 while User 2 deletes at index 2. The OT Server orders User 1 first and transforms User 2’s operation to index 3 so both browsers display the exact same document.',
      callout: { type: 'tip', title: 'OT VS CRDT', text: 'For new collaborative apps today, CRDT libraries (Yjs, Automerge) are far simpler to implement correctly than custom OT.' },
      changes: [{ kind: 'add', text: 'OT Server transforming concurrent index shifts' }],
      metrics: [{ label: 'CONVERGENCE', value: 'Exact Text', level: 'good' }, { label: 'COORDINATION', value: 'Central OT', level: 'warn' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'users', label: 'Editor A', sub: 'ins(0,"X")', role: 'Types at start.' },
        { id: 'b', type: 'users', label: 'Editor B', sub: 'del(2)', role: 'Deletes concurrently.' },
        { id: 's', type: 'server', label: 'OT Server', badge: 'del(2)→del(3)', role: 'Transforms & broadcasts.' },
      ]),
      edges: [{ from: 'a', to: 's' }, { from: 'b', to: 's', kind: 'health', label: 'Transform' }],
    }
  ),

  // ======================== MODULE 14: DISTRIBUTED TRANSACTIONS ========================
  makeLesson(
    {
      id: 'distributed-transactions-problems', moduleIndex: 14, title: 'The Problem with Distributed Transactions',
      subtitle: 'Why cross-microservice ACID breaks down when each service owns a separate database.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['distributed transactions', 'partial failure'],
      learnGoals: ['See why a single SQL `BEGIN...COMMIT` cannot span Order DB, Inventory DB, and Payment DB', 'Recognize partial-commit corruption when Service 1 commits and Service 2 crashes', 'Preview the two paths: Strong Coordination (2PC) vs Eventual SAGA + Outbox'],
      exercise: 'Order Service commits an order, Inventory reserves stock, then Payment Service times out. What inconsistent state is the system now stuck in?',
      quiz: [{ question: 'Why can’t you simply wrap calls to three separate microservices inside one standard PostgreSQL transaction?', options: ['PostgreSQL has no transactions', 'Each microservice owns an independent database over an unreliable network with no shared lock manager or WAL', 'HTTP forbids JSON', 'Microservices cannot use SQL'], answer: 1, explain: 'Cross-service atomicity requires either a distributed commit protocol (2PC) or compensating workflows (SAGA).' }],
    },
    {
      short: 'Partial Commit', stage: 'PROBLEM', title: 'Inventory commits, Payment fails — state is corrupted',
      body: 'Without distributed transaction coordination, Inventory permanently deducts stock even though Payment declined the card — leaving phantom lost inventory.',
      callout: { type: 'warn', title: 'DESIGN CHOICE', text: 'Either keep tightly coupled transactional domains in ONE database, or adopt SAGA + Outbox.' },
      changes: [{ kind: 'mod', text: 'Inventory Committed + Payment Failed = Inconsistent' }],
      metrics: [{ label: 'INVENTORY', value: 'Committed', level: 'warn' }, { label: 'PAYMENT', value: 'Failed', level: 'bad' }],
      nodes: placeNodes('fan4', [
        { id: 'o', type: 'server', label: 'Order Svc', badge: 'Checkout', role: 'Calls 2 separate services.' },
        { id: 'g', type: 'gateway', label: 'Network', badge: 'No Shared TX', role: 'No global rollback.' },
        { id: 'i', type: 'db', label: 'Inventory DB', badge: 'Committed!', status: 'warn', role: 'Stock deducted.' },
        { id: 'p', type: 'db', label: 'Payment DB', alert: 'FAILED', status: 'hot', role: 'Card declined.' },
      ]),
      edges: [{ from: 'o', to: 'g' }, { from: 'g', to: 'i', kind: 'health' }, { from: 'g', to: 'p', kind: 'fail' }],
    }
  ),

  makeLesson(
    {
      id: 'two-phase-commit-protocol', moduleIndex: 14, title: 'Two-Phase Commit (2PC)',
      subtitle: 'Prepare → Commit atomic protocol — and why its blocking locks hurt microservice availability.',
      duration: '8 min', difficulty: 'Advanced', tags: ['2pc', 'coordinator', 'blocking'],
      learnGoals: ['Trace Phase 1 (Prepare: participants lock rows & vote YES/NO) and Phase 2 (Commit or Abort)', 'Understand the fatal Coordinator Crash flaw: participants stay locked in-doubt until the coordinator recovers', 'Know where 2PC fits (inside sharded DBs like Spanner) vs where it hurts (high-scale microservices)'],
      exercise: 'Both Inventory and Payment vote YES in Phase 1 and hold row locks. Then the Coordinator crashes before sending Phase 2 Commit. What happens to other shoppers buying that item?',
      quiz: [{ question: 'Why is Two-Phase Commit (2PC) generally avoided across high-throughput microservices?', options: ['It is not atomic', 'It is a blocking protocol: participants hold database locks across network round-trips and stall indefinitely if the coordinator crashes mid-protocol', 'It only works with NoSQL', 'It skips logging'], answer: 1, explain: 'Holding DB row locks across network calls kills throughput and turns coordinator crashes into cluster-wide lockups.' }],
    },
    {
      short: '2PC Blocking', stage: 'PROBLEM', title: 'Prepare locks held across network; coordinator crash blocks all',
      body: 'In Phase 1, all participants acquire locks and vote YES. If the Coordinator crashes before Phase 2 Commit, participants remain stuck holding locks indefinitely.',
      callout: { type: 'warn', title: 'BLOCKING PROTOCOL', text: '2PC prioritizes strict atomicity over availability and latency — prefer SAGA for cross-service business workflows.' },
      changes: [{ kind: 'add', text: 'Phase 1 Prepare (Locks) → Phase 2 Commit/Abort' }],
      metrics: [{ label: 'ATOMICITY', value: 'Strict', level: 'good' }, { label: 'LOCKING', value: 'Blocking!', level: 'bad' }],
      nodes: placeNodes('fan4', [
        { id: 'c', type: 'server', label: 'Coordinator', alert: 'CRASHED', status: 'down', role: 'Failed between Phase 1 & 2.' },
        { id: 'n', type: 'gateway', label: '2PC Bus', badge: 'Stalled', status: 'warn', role: 'Awaiting Phase 2 decision.' },
        { id: 'd1', type: 'db', label: 'DB 1', badge: 'LOCKED', status: 'hot', role: 'In-doubt; holding row locks.' },
        { id: 'd2', type: 'db', label: 'DB 2', badge: 'LOCKED', status: 'hot', role: 'In-doubt; holding row locks.' },
      ]),
      edges: [{ from: 'c', to: 'n', kind: 'fail' }, { from: 'n', to: 'd1', kind: 'fail' }, { from: 'n', to: 'd2', kind: 'fail' }],
    }
  ),

  makeLesson(
    {
      id: 'three-phase-commit-3pc', moduleIndex: 14, title: 'Three-Phase Commit (3PC)',
      subtitle: 'Adding a Pre-Commit phase and timeouts to reduce blocking — and why partitions still break it.',
      duration: '7 min', difficulty: 'Advanced', tags: ['3pc', 'non-blocking', 'distributed tx'],
      learnGoals: ['Trace the 3 phases: CanCommit → PreCommit → DoCommit', 'Understand how timeouts let participants abort or commit without waiting forever for a crashed coordinator', 'Recognize why 3PC is rarely used in practice: a network partition can still cause split-decision inconsistency (use Paxos/Raft or SAGA instead)'],
      exercise: 'Why did industry largely skip 3PC and jump straight to Raft/Paxos (for storage) and SAGA (for microservices)?',
      quiz: [{ question: 'What weakness still affects Three-Phase Commit (3PC) on real networks?', options: ['It has only 1 phase', 'During a network partition, one side may timeout and commit while the other aborts, violating atomicity', 'It requires no messages', 'It cannot abort'], answer: 1, explain: '3PC assumes bounded network delays (synchronous network); real asynchronous networks can partition and break 3PC safety.' }],
    },
    {
      short: '3PC Phases', stage: 'CONCEPT', title: 'CanCommit → PreCommit → DoCommit adds 1 extra RTT',
      body: '3PC splits 2PC’s commit phase by inserting `PreCommit` so participants know everyone voted YES before committing. However, extra latency + vulnerability to network partitions make Raft or SAGA superior in practice.',
      callout: { type: 'insight', title: 'PRACTICAL TAKEAWAY', text: 'For real production systems, use Raft/Paxos for replicated consensus and SAGA for cross-service business transactions.' },
      changes: [{ kind: 'add', text: 'CanCommit → PreCommit → DoCommit (3 RTTs)' }],
      metrics: [{ label: 'LATENCY', value: '3 RTTs', level: 'warn' }, { label: 'PARTITION SAFE', value: 'No', level: 'bad' }],
      nodes: placeNodes('chain4', [
        { id: 'c', type: 'server', label: 'Coordinator', badge: '3 Phases', role: 'Drives 3PC.' },
        { id: 'p1', type: 'gateway', label: '1. CanCommit', badge: 'Vote', role: 'Checks readiness.' },
        { id: 'p2', type: 'gateway', label: '2. PreCommit', badge: 'Prepare', role: 'Signals unanimous YES.' },
        { id: 'p3', type: 'db', label: '3. DoCommit', badge: 'Finalize', role: 'Commits locally.' },
      ]),
      edges: [{ from: 'c', to: 'p1' }, { from: 'p1', to: 'p2' }, { from: 'p2', to: 'p3', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'saga-pattern', moduleIndex: 14, title: 'SAGA Pattern (Choreography vs Orchestration)',
      subtitle: 'Chain local ACID transactions with idempotent Compensating Transactions to roll back cleanly.',
      duration: '10 min', difficulty: 'Advanced', tags: ['saga', 'orchestration', 'choreography', 'compensation'],
      learnGoals: ['Break cross-service workflows into local transactions + semantic Compensating Actions on failure', 'Compare Choreography (event-driven, simple for 2–3 steps) vs Orchestration (central state machine like Temporal)', 'Make every step and every compensating action strictly idempotent'],
      exercise: 'In a travel booking SAGA (Book Flight → Book Hotel → Charge Card), Charge Card fails. List the exact compensating transactions in reverse order.',
      quiz: [{ question: 'Why is there no Isolation ("I" in ACID) by default in a SAGA?', options: ['SAGAs do not use databases', 'Each local transaction commits immediately, making intermediate states (e.g. "Order PENDING") visible before the full SAGA finishes', 'SAGAs lock the whole cluster', 'SAGAs cannot compensate'], answer: 1, explain: 'Use semantic locks (like `status = PENDING`) to handle intermediate visibility cleanly.' }],
    },
    {
      short: 'SAGA Compensate', stage: 'SOLUTION', title: 'Orchestrator runs compensating rollback when Payment fails',
      body: 'Order SAGA creates Order (`PENDING`) → Inventory reserves stock → Payment declines. The Orchestrator immediately runs the idempotent compensation: Release Stock → Cancel Order.',
      callout: { type: 'tip', title: 'ORCHESTRATION AT SCALE', text: 'Workflow engines like Temporal or AWS Step Functions make Orchestrated SAGAs durable, observable, and easy to retry.' },
      changes: [{ kind: 'add', text: 'SAGA Orchestrator + Idempotent Compensations' }],
      metrics: [{ label: 'LOCKING', value: 'Non-Blocking', level: 'good' }, { label: 'ROLLBACK', value: 'Compensate', level: 'warn' }],
      nodes: placeNodes('triangle3', [
        { id: 'o', type: 'server', label: 'Order SAGA', badge: 'Orchestrator', role: 'Drives steps & rollbacks.' },
        { id: 'i', type: 'db', label: 'Inventory', badge: 'Compensate', status: 'warn', role: 'Releases reserved stock.' },
        { id: 'p', type: 'server', label: 'Payment', alert: 'DECLINED', status: 'hot', role: 'Triggers SAGA rollback.' },
      ]),
      edges: [{ from: 'o', to: 'p', kind: 'fail', label: 'Declined' }, { from: 'o', to: 'i', kind: 'heavy', active: true, label: 'Release Stock' }],
    }
  ),

  makeLesson(
    {
      id: 'outbox-pattern', moduleIndex: 14, title: 'Transactional Outbox Pattern',
      subtitle: 'Solve the Dual-Write bug so database commits and Kafka/SQS events never fall out of sync.',
      duration: '9 min', difficulty: 'Advanced', tags: ['outbox', 'dual write', 'cdc', 'atomicity'],
      learnGoals: ['Recognize the Dual-Write hazard: DB commits, then app crashes right before publishing to Kafka', 'Write the domain row and an `outbox` event row inside the SAME local ACID transaction', 'Publish events reliably via a Polling Relay or Debezium CDC tailing the WAL'],
      exercise: 'Open the 3D Design Lab, turn off the Message Queue, and place an order. Watch the Outbox hold the event safely until the Queue recovers!',
      quiz: [{ question: 'How does the Transactional Outbox Pattern guarantee an event is never lost even if the app crashes right after DB commit?', options: ['It sends the event twice before DB commit', 'It inserts the event into an `outbox` table inside the SAME local ACID transaction as the business row, then an async Relay/CDC publishes it reliably', 'It disables crashes', 'It stores events in browser memory'], answer: 1, explain: 'Either both the order and outbox row commit together, or neither does — completely eliminating the dual-write gap.' }],
    },
    {
      short: 'Atomic Outbox', stage: 'SOLUTION', title: 'Commit `orders` + `outbox` together → Relay/CDC → Kafka',
      body: 'Order Service commits the order and `OrderCreated` outbox row in one SQL transaction. Debezium CDC (or a poller) reads the outbox and guarantees At-Least-Once delivery to Kafka.',
      callout: { type: 'insight', title: 'ZERO LOST EVENTS', text: 'Combine Transactional Outbox (producer side) + Idempotent Consumer (consumer side) for rock-solid event pipelines.' },
      changes: [{ kind: 'add', text: 'Atomic DB + Outbox Commit → CDC Relay → Kafka' }],
      metrics: [{ label: 'EVENT LOSS', value: '0%', level: 'good' }, { label: 'DUAL-WRITE', value: 'Eliminated', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Order Svc', badge: '1 ACID TX', role: 'Inserts order + outbox row.' },
        { id: 'd', type: 'db', label: 'Orders DB\n+ Outbox', badge: 'Atomic', role: 'Persists both durably.' },
        { id: 'q', type: 'queue', label: 'Kafka / SQS', badge: 'Guaranteed', role: 'Fed by CDC / Outbox Relay.' },
      ]),
      edges: [{ from: 's', to: 'd', label: 'COMMIT' }, { from: 'd', to: 'q', kind: 'health', active: true, label: 'CDC Relay' }],
    }
  ),
];
