import { COURSES, getCourseById } from '@/data/courses';
import StudioApp from '@/components/StudioApp';
import CourseTrackView from '@/components/courses/CourseTrackView';

export function generateStaticParams() {
  return COURSES.map((c) => ({ courseId: c.id }));
}

export async function generateMetadata({ params }) {
  const { courseId } = await params;
  const course = getCourseById(courseId);
  if (!course) {
    return { title: 'Course — Code to Scale' };
  }
  return {
    title: `${course.title} — Code to Scale`,
    description: course.tagline,
  };
}

export default async function CoursePage({ params }) {
  const { courseId } = await params;
  if (courseId === 'system-design') {
    return <StudioApp />;
  }
  const course = getCourseById(courseId) || COURSES[1];
  return <CourseTrackView course={course} />;
}
