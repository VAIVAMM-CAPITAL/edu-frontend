import { Skeleton } from "@/components/ui/skeleton";
import { CourseCardSkeleton } from "@/components/cards/course-card-skeleton";
export function CourseCarouselSkeleton({ title }: {
    title?: string;
}) {
    return (<div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {title ? (<h2 className="text-lg font-semibold">{title}</h2>) : (<Skeleton className="h-8 w-48"/>)}
        <div className="flex gap-2">
            <Skeleton className="h-9 w-9 rounded-md"/>
            <Skeleton className="h-9 w-9 rounded-md"/>
        </div>
      </div>

      <div className="flex gap-5 overflow-hidden px-1 pb-4 pt-1">
        {Array.from({ length: 4 }).map((_, i) => (<div key={i} className="w-[min(85vw,340px)] shrink-0">
            <CourseCardSkeleton />
          </div>))}
      </div>
    </div>);
}
