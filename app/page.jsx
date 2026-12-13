import HomeHub from '@/components/home/HomeHub';
import { LESSONS } from '@/data/curriculum';
import { CASE_STUDIES } from '@/data/caseStudies';
import { CHALLENGES } from '../public/lab/challenges.mjs';

export const metadata = {
  title: 'Code to Scale — Interactive Engineering Academy',
  description:
    'Master System Design, Ruby on Rails, ReactJS, Python, and AI Engineering visually with interactive diagrams, 2D/3D load-test labs, and production case studies.',
};

export default function HomePage() {
  return (
    <HomeHub
      lessonCount={LESSONS.length}
      caseStudyCount={CASE_STUDIES.length}
      challengeCount={CHALLENGES.length}
    />
  );
}
