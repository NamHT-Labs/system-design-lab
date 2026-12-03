import { LESSONS, MODULES } from '@/data/curriculum';
import StudioApp from '@/components/StudioApp';

export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ slug: lesson.id }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const lesson = LESSONS.find((l) => l.id === slug);
  if (!lesson) return { title: 'Code to Scale — System Design Studio' };
  const mod = MODULES[lesson.moduleIndex];
  return {
    title: `${lesson.title} (${mod.code}. ${mod.title}) — Code to Scale`,
    description: lesson.subtitle,
    openGraph: {
      title: `${lesson.title} — Code to Scale`,
      description: lesson.subtitle,
      images: ['/logo.jpg'],
    },
  };
}

export default async function LessonSlugPage({ params }) {
  const { slug } = await params;
  return <StudioApp initialLessonId={slug} />;
}
