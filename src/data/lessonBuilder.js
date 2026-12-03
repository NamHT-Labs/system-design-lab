/**
 * Reusable isometric layout templates ensuring clean, non-overlapping 2.5D coordinates
 * on the 820x460 stage across all 159 Code to Scale System Design lessons.
 */

export const SLOTS = {
  // 3-node diagonal pipeline
  chain3: [
    { x: 175, y: 275 },
    { x: 430, y: 225 },
    { x: 665, y: 175 },
  ],
  // 4-node horizontal/isometric pipeline
  chain4: [
    { x: 140, y: 270 },
    { x: 340, y: 235 },
    { x: 530, y: 205 },
    { x: 705, y: 175 },
  ],
  // 1 -> 1 -> 2 branches (e.g., Client -> API -> Cache / DB)
  fan4: [
    { x: 145, y: 265 },
    { x: 375, y: 235 },
    { x: 625, y: 140 },
    { x: 625, y: 320 },
  ],
  // 1 -> 1 -> 3 nodes (e.g., Users -> LB -> Server A/B/C)
  cluster5: [
    { x: 150, y: 290 },
    { x: 350, y: 245 },
    { x: 560, y: 120 },
    { x: 635, y: 245 },
    { x: 685, y: 355 },
  ],
  // 3-node triangle / consensus cluster
  triangle3: [
    { x: 235, y: 235 },
    { x: 555, y: 140 },
    { x: 555, y: 335 },
  ],
  // 1 -> 3 fan-out (e.g., Router -> 3 Shards or App -> 3 DBs)
  split4: [
    { x: 185, y: 245 },
    { x: 540, y: 120 },
    { x: 585, y: 245 },
    { x: 540, y: 365 },
  ],
};

/**
 * Place node descriptors onto a named isometric layout slot.
 */
export function placeNodes(layoutName, nodeDefs) {
  const coords = SLOTS[layoutName] || SLOTS.fan4;
  return nodeDefs.map((def, i) => ({
    ...coords[i % coords.length],
    ...def,
  }));
}

/**
 * Helper to create a concise, well-structured Code to Scale lesson object.
 */
export function defineLesson({
  id,
  moduleIndex,
  title,
  subtitle,
  duration = '8 min',
  difficulty = 'Intermediate',
  tags = [],
  learnGoals,
  exercise,
  quiz,
  steps,
}) {
  return {
    id,
    moduleIndex,
    title,
    subtitle,
    duration,
    difficulty,
    tags,
    learnGoals,
    exercise,
    quiz,
    steps,
  };
}
