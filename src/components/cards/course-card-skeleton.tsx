import { Skeleton } from "@/components/ui/skeleton";
import styles from "@/features/courses/components/library-module-card.module.css";

export function CourseCardSkeleton() {
    return (
        <div className={styles.card} aria-hidden="true">
            <div className={styles.artwork}><Skeleton className="h-full w-full rounded-none" /></div>
            <div className={styles.body}>
                <Skeleton className="h-3 w-2/5" />
                <Skeleton className="mt-4 h-5 w-4/5" />
                <Skeleton className="mt-3 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-3/4" />
                <Skeleton className="mt-5 h-3 w-1/2" />
            </div>
            <div className={styles.footer}>
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-11 w-28 rounded-lg" />
            </div>
        </div>
    );
}
