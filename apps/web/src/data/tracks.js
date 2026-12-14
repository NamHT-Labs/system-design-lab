/**
 * Curated Study Tracks to guide learners through the 159-lesson curriculum
 * without feeling overwhelmed.
 */
export const STUDY_TRACKS = [
  {
    id: 'all',
    label: 'All (159)',
    description: 'Complete 20-module Code to Scale curriculum',
    lessonIds: null, // null means all lessons
  },
  {
    id: 'interview-7d',
    label: '7-Day Interview (25)',
    description: 'The 25 highest-yield lessons asked in 90% of System Design interviews',
    lessonIds: [
      'course-introduction',
      'what-is-system-design',
      'scalability',
      'availability',
      'latency-vs-throughput',
      'consistent-hashing',
      'cap-theorem',
      'domain-name-system-dns',
      'http-https',
      'load-balancing',
      'idempotency',
      'rate-limiting',
      'jwt',
      'websockets',
      'message-brokers',
      'caching-strategies',
      'content-delivery-network-cdn',
      'cache-stampede',
      'sql-vs-nosql',
      'database-replication',
      'sharding',
      'object-storage',
      'circuit-breaker-pattern',
      'raft-algorithm',
      'saga-pattern',
    ],
  },
  {
    id: 'backend-core',
    label: 'Backend Core',
    description: 'Networking, APIs, Databases, Caching & Storage essentials',
    moduleIndices: [2, 3, 4, 5, 7, 8, 9, 10],
  },
  {
    id: 'distributed-ops',
    label: 'Distributed & Scale',
    description: 'Microservices, Consensus, SAGA, Big Data, Deployments & Observability',
    moduleIndices: [6, 11, 12, 13, 14, 15, 16, 17, 18, 19],
  },
];

export function filterLessonsByTrack(lessons, trackId) {
  const track = STUDY_TRACKS.find((t) => t.id === trackId);
  if (!track || track.id === 'all') return lessons;
  if (track.lessonIds) {
    const allowed = new Set(track.lessonIds);
    return lessons.filter((l) => allowed.has(l.id));
  }
  if (track.moduleIndices) {
    const allowedMods = new Set(track.moduleIndices);
    return lessons.filter((l) => allowedMods.has(l.moduleIndex));
  }
  return lessons;
}
