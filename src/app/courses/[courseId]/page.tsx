import "@/features/prime-landing/PrimeLandingStyles.module.css";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import { ModuleDetail } from "@/features/courses/components/module-detail";

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <ModuleDetail key={courseId} courseId={courseId} place="public" footer={<div className="primeLanding"><Footer /></div>} />;
}
