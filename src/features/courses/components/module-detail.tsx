"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, FileText, FolderOpen, GraduationCap, Layers3, LifeBuoy, Lightbulb, Lock, Menu, MoreHorizontal, Play, PlayCircle, Share2, ShieldCheck, Smartphone, Users, X } from "lucide-react";
import { AccountMenu } from "@/components/app-shell/account-menu";
import { BrandLogo } from "@/components/brand/brand-logo";
import { CartLink } from "@/components/commerce/cart-link";
import { CoursePrice } from "@/components/commerce/course-price";
import { MarketSelector } from "@/components/commerce/market-selector";
import { ModuleOfferBadge } from "@/components/commerce/module-offer-badge";
import { InstructorAvatar, instructorName } from "@/components/course/instructor-avatar";
import { StatusPill } from "@/components/learning/status-pill";
import { ModeToggle } from "@/components/theme-toggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { PageLoader } from "@/components/ui/page-loader";
import { LEARNER_NAV, PRIMARY_NAV, signedInHome } from "@/config/site-nav";
import { PurchaseFaq } from "@/features/commerce/components/purchase-faq";
import { useCourse } from "@/features/courses/hooks/use-courses";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { useCheckEnrollment } from "@/features/enrollments/hooks/use-enrollments";
import { usePlans } from "@/features/plans/plans.api";
import { useCourseProgress } from "@/features/progress/hooks/use-progress";
import type { Course, LessonInCourse } from "@/lib/api/services/courses";
import { formatDuration, getVideoDuration } from "@/lib/duration";
import { formatMoney, getMarket, isPurchasable } from "@/lib/market";
import { useAuthStore } from "@/lib/store/auth-store";
import { CourseOverview } from "./course-overview";
import { ModuleCover } from "./module-cover";
import { ModulePurchaseActions } from "./module-purchase-actions";
import { SectionPurchaseActions, SubmoduleAccessBadge } from "./section-purchase-actions";
import styles from "./module-detail.module.css";

type Place = "public" | "learner";
const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;

/** The module page for visitors and signed-in learners. Prices, locks and access come from the API. */
export function ModuleDetail({ courseId, place, footer }: { courseId: string; place: Place; footer?: ReactNode }) {
    const { data: course, isLoading, isError, refetch } = useCourse({ enabled: true, courseId });
    const [menu, setMenu] = useState(false);
    const { user, isHydrated } = useAuthStore();
    const learner = place === "learner";
    const links = learner ? LEARNER_NAV : PRIMARY_NAV;
    const home = signedInHome(user?.role);

    return (
        <div className={styles.detail}>
            <header className={styles.header}>
                <Dialog.Root open={menu} onOpenChange={setMenu}>
                    <Dialog.Trigger asChild><button type="button" className={styles.iconButton} aria-label="Open menu" data-tour="mobile-menu"><Menu className="h-5 w-5" aria-hidden="true" /></button></Dialog.Trigger>
                    <Dialog.Portal>
                        <Dialog.Overlay className={styles.overlay} />
                        <Dialog.Content aria-describedby={undefined} className={`${styles.detail} ${styles.drawer}`} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMenu(false); }}>
                            <div className={styles.drawerHead}><Dialog.Title className="text-base font-semibold">Menu</Dialog.Title><Dialog.Close className={styles.iconButton} aria-label="Close menu"><X className="h-5 w-5" aria-hidden="true" /></Dialog.Close></div>
                            <nav aria-label="Site" className={styles.siteLinks}>{links.map((item) => <Link key={item.href} href={item.href}>{item.fullLabel ?? item.label}</Link>)}{!user && isHydrated ? <Link href="/login">Sign in</Link> : null}</nav>
                            {course ? <Curriculum course={course} place={place} /> : null}
                        </Dialog.Content>
                    </Dialog.Portal>
                </Dialog.Root>
                <Link href={learner ? "/learner/dashboard" : "/"} aria-label="Phantom King, home"><BrandLogo size="sm" collapseOnMobile className="[&_small]:!hidden" priority /></Link>
                <div className={styles.actions}>
                    <ModeToggle className="!text-white hover:!bg-white/10" />
                    {!learner ? <span className={styles.wide}><MarketSelector tone="dark" className="h-9" /></span> : null}
                    {user ? (
                        <>
                            <Link href={home.href} className={styles.iconButton} aria-label={home.label} title={home.label}><GraduationCap className="h-5 w-5" aria-hidden="true" /></Link>
                            {user.role !== "PLATFORM_ADMIN" ? <CartLink compact className={styles.cart} /> : null}
                            <AccountMenu showPlan links={user.role === "PLATFORM_ADMIN" ? [{ label: "Admin console", href: "/admin/dashboard", icon: BookOpen }] : [{ label: "My learning", href: "/learner/my-courses", icon: BookOpen }, { label: "My payments", href: "/learner/payments", icon: FileText }]} />
                        </>
                    ) : isHydrated ? (
                        <><Link href="/login" className={`${styles.wide} inline-flex min-h-10 items-center px-3 text-sm`}>Sign in</Link><Link href="/signup" className={styles.start}>Start learning</Link></>
                    ) : null}
                </div>
            </header>

            <div className={styles.frame}>
                <aside className={styles.rail} role="presentation">{course ? <Curriculum course={course} place={place} /> : null}</aside>
                <main id="main-content" className={styles.panel}>
                    {isLoading ? <div className={styles.state}><PageLoader label="Loading module" /></div> : isError || !course ? (
                        <div className={styles.state} role="alert"><div className="text-center"><p className="text-lg font-semibold">This module could not be loaded.</p><p className="mt-2 text-[var(--md-quiet)]">It may have been removed, or the connection was interrupted.</p><p className="mt-5 flex justify-center gap-3"><button type="button" className={styles.take} onClick={() => void refetch()}>Try again</button><Link href={learner ? "/learner/courses" : "/courses"} className={styles.take}>All modules</Link></p></div></div>
                    ) : <ModuleBody course={course} place={place} />}
                    {footer}
                </main>
            </div>
        </div>
    );
}

/** Sections with the lessons this visitor may see listed. */
function listed(course: Course, place: Place) {
    return (course.sections ?? []).map((section) => ({ ...section, lessons: place === "public" ? section.lessons.filter((lesson) => lesson.type === "VIDEO" && lesson.status === "READY") : section.lessons ?? [] })).filter((section) => section.lessons.length);
}
function useOwned(course: Course, place: Place) {
    const user = useAuthStore((state) => state.user);
    const { data } = useCheckEnrollment({ enabled: place === "learner" && !!user, courseId: course.courseId });
    const admin = place === "learner" && user?.role === "PLATFORM_ADMIN";
    return { owned: !!course.hasAccess || !!data?.isEnrolled || admin, admin };
}
const watchHref = (course: Course, lessonId?: string) => `/learner/courses/${encodeURIComponent(course.courseId)}/watch${lessonId ? `?watchId=${encodeURIComponent(lessonId)}` : ""}`;

/** Dark rail: the module's curriculum. Owned lessons open the player; others jump to their place on the page. */
function Curriculum({ course, place }: { course: Course; place: Place }) {
    const sections = listed(course, place);
    const { owned } = useOwned(course, place);
    const [open, setOpen] = useState<string | null>(sections[0]?.sectionId ?? null);
    return (
        <>
            <nav aria-label="Module curriculum" className={styles.railBody}>
                <Link href={place === "learner" ? "/learner/courses" : "/courses"} className={styles.back}><ChevronLeft size={16} aria-hidden="true" />Back to modules</Link>
                <p className={styles.railLabel}>Module</p>
                <p className={styles.railTitle}>{course.title}</p>
                <ol className={styles.chapters}>
                    {sections.map((section, index) => {
                        const available = owned || !!course.accessibleSectionIds?.includes(section.sectionId);
                        return (
                            <li key={section.sectionId}>
                                <button type="button" aria-expanded={open === section.sectionId} onClick={() => setOpen(open === section.sectionId ? null : section.sectionId)}>{section.title}<ChevronDown aria-hidden="true" /></button>
                                {open === section.sectionId ? (
                                    <ol className={styles.steps}>
                                        {section.lessons.map((lesson, position) => (
                                            <li key={lesson.lessonId}><Link href={available ? watchHref(course, lesson.lessonId) : `#submodule-${section.sectionId}`} data-first={index === 0 && position === 0}><span>{position + 1}</span><span>{lesson.title}</span>{available ? (index === 0 && position === 0 ? <span className={styles.tag}>Start</span> : null) : <Lock aria-label="Locked" />}</Link></li>
                                        ))}
                                    </ol>
                                ) : null}
                            </li>
                        );
                    })}
                </ol>
            </nav>
            <Link href="/contact" className={styles.help}><LifeBuoy size={20} aria-hidden="true" />Get help</Link>
        </>
    );
}

function ModuleBody({ course, place }: { course: Course; place: Place }) {
    const router = useRouter();
    const learner = place === "learner";
    const sections = listed(course, place);
    const { owned, admin } = useOwned(course, place);
    const { data: plans } = usePlans();
    const library = useVideoLibrary();
    const user = useAuthStore((state) => state.user);
    const { data: progress } = useCourseProgress({ courseId: course.courseId, enabled: owned && !admin && !!user });
    // Quiz tooltips open while the pointer is anywhere over the summary column.
    const [overSummary, setOverSummary] = useState(false);

    const videos = sections.flatMap((section) => section.lessons.filter((lesson) => lesson.type === "VIDEO"));
    const ready = (course.sections ?? []).flatMap((section) => section.lessons ?? []).filter((lesson) => lesson.status === "READY");
    const files = ready.reduce((total, lesson) => total + (lesson.resources?.length ?? 0), 0);
    // Quizzes are assessments, not topics: they get their own card.
    const quizzes = (course.sections ?? []).flatMap((section) => {
        const quizOnly = !section.lessons?.some((lesson) => lesson.type !== "QUIZ");
        return (section.lessons ?? []).filter((lesson) => lesson.type === "QUIZ").map((quiz) => ({
            lessonId: quiz.lessonId,
            title: quiz.title?.trim() || section.title,
            context: quizOnly ? null : section.title,
            questions: quiz.questions?.length ?? 0,
            passing: quiz.quizSettings?.passingPercentage ?? null,
            required: !!(quiz.quizSettings?.mandatory || quiz.quizSettings?.final),
        }));
    });
    const passMark = Math.max(0, ...quizzes.map((quiz) => quiz.passing ?? 0));
    const duration = getVideoDuration(videos);
    const onSale = isPurchasable(course);
    const canBuy = onSale && videos.length > 0;
    const price = onSale ? Number(course.price) : 0;
    const compareAt = course.compareAtPrice ? Number(course.compareAtPrice) : NaN;
    const discount = onSale && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : null;
    const percent = Math.round(Math.min(100, Number(progress?.progress) || 0));
    const modules = library.data?.data ?? [];
    const others = modules.filter((module) => module.courseId !== course.courseId && module.videoCount > 0).slice(0, 3);
    const base = learner ? "/learner/courses" : "/courses";

    const share = async () => {
        const url = `${window.location.origin}/courses/${encodeURIComponent(course.courseId)}`;
        try {
            if (navigator.share) await navigator.share({ title: course.title, url });
            else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
        } catch (error) {
            if ((error as Error).name !== "AbortError") toast.error("The link could not be shared. Copy it from the address bar.");
        }
    };
    const hero = (
        <ModuleCover title={course.title} thumbnail={course.thumbnail} eager className={styles.media}>
            <span className={styles.play} aria-hidden="true"><Play /></span>
            {course.category?.name ? <span className={styles.kicker} aria-hidden="true">{course.category.name}</span> : null}
        </ModuleCover>
    );

    return (
        <div className={styles.inner}>
            <div className={styles.mediaArea}>
                {owned ? <Link href={watchHref(course)} aria-label={`Open ${course.title}`}>{hero}</Link> : <a href="#module-purchase" aria-label={`Unlock ${course.title} to watch`}>{hero}</a>}
                <div className={styles.by}>
                    <div className={styles.person}><InstructorAvatar size={36} /><span><strong>{instructorName(course.instructor)}</strong><small>Instructor</small></span></div>
                    <div className={styles.tools}>
                        <span><PlayCircle aria-hidden="true" />{count(videos.length, "video")}</span>
                        <button type="button" onClick={() => void share()}><Share2 aria-hidden="true" />Share</button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><button type="button" aria-label="More options"><MoreHorizontal aria-hidden="true" /></button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => router.push("/contact")}>Ask about this module</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => router.push("/#chapter-plans")}>Compare membership plans</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
            </div>

            <aside
                aria-label={learner ? "Module summary" : "Module access"}
                data-testid="module-summary-scroll"
                className={styles.side}
                onPointerEnter={(event) => { if (event.pointerType !== "touch") setOverSummary(true); }}
                onPointerLeave={(event) => { if (event.pointerType !== "touch") setOverSummary(false); }}
            >
                {owned ? (
                    <section id="module-purchase" className={styles.card} data-testid="owned-module-panel" aria-label="Your access">
                        <p className={styles.small}>Full module</p>
                        <p className="mt-1 flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="h-5 w-5 text-[var(--ls-ok)]" aria-hidden="true" />{admin ? "Admin access" : "You have this module"}</p>
                        <p className="mt-1 text-sm text-[var(--md-quiet)]">{admin ? "Preview every lesson as an admin." : course.isPurchased ? "Purchased · lifetime access" : plans?.currentPlan ? `Included in your ${plans.currentPlan.name} plan · lifetime access` : "Access unlocked · lifetime access"}</p>
                        {!admin && progress?.videosTotal ? (
                            <div className="mt-4">
                                <p className="mb-2 flex justify-between text-xs text-[var(--md-quiet)]"><span>{progress.videosWatched ?? 0} of {progress.videosTotal} videos</span><b className="text-[var(--md-ink)]">{percent}%</b></p>
                                <div role="progressbar" aria-label="Module progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={styles.meter}><i style={{ width: `${percent}%` }} /></div>
                            </div>
                        ) : null}
                        <Includes duration={duration} videos={videos.length} files={files} />
                        <button type="button" className={`${styles.start} w-full justify-center`} style={{ minHeight: 44 }} onClick={() => router.push(watchHref(course))}>{admin ? "Open module" : (progress?.videosWatched ?? 0) > 0 ? "Continue learning" : "Start module"}</button>
                    </section>
                ) : (
                    <section id="module-purchase" className={styles.card} aria-label="Price and purchase">
                        <p className={styles.small}>Full module</p>
                        {onSale ? <p className={styles.price}><strong>{formatMoney(price, course.currency)}</strong>{discount !== null ? <><s>{formatMoney(compareAt, course.currency)}</s><span className={styles.off}>{discount}% off</span></> : null}</p> : <p className="mt-1 text-base font-semibold">Not available in {getMarket(course.market).name} yet.</p>}
                        {onSale && course.offer ? <p className="mt-2"><ModuleOfferBadge offer={course.offer} /></p> : null}
                        <Includes duration={duration} videos={videos.length} files={files} />
                        <div className={styles.buy}><ModulePurchaseActions course={course} /></div>
                        {!canBuy ? <p className={styles.note}>{videos.length ? "This module is not on sale in your country yet. You can review the curriculum and ask our team about availability." : "Videos for this module have not been published yet. Ask our team about availability before buying."}</p> : null}
                        <p className={styles.note}>Prices in {course.currency} for {getMarket(course.market).name}. Your signup country sets your payment currency.</p>
                        <p className={`${styles.note} flex gap-2`}><ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />Secure checkout. Access opens after payment confirmation; videos follow the learning sequence.</p>
                    </section>
                )}

                <section className={`${styles.card} ${styles.award}`} aria-label={quizzes.length ? "Quizzes" : "Access"}>
                    <span aria-hidden="true">{quizzes.length ? <ClipboardCheck size={22} /> : <ShieldCheck size={22} />}</span>
                    <div><strong>{quizzes.length ? "Quizzes" : "Lifetime access"}</strong><span className={styles.small}>{quizzes.length ? `${count(quizzes.length, "quiz", "quizzes")} in this module` : "No monthly charges"}</span></div>
                    {quizzes.length ? passMark ? <div><b>{passMark}%</b><span className={styles.small}>to pass</span></div> : null : <div><b>1×</b><span className={styles.small}>payment</span></div>}
                </section>

                {learner && quizzes.length ? (
                    <section className={styles.card} aria-labelledby="evaluate-heading" data-testid="evaluate-yourself">
                        <div className={styles.cardHead}><h2 id="evaluate-heading">Evaluate yourself</h2><span className={styles.small}>{count(quizzes.length, "quiz", "quizzes")}</span></div>
                        <ul className={styles.checks}>
                            {quizzes.map((quiz) => {
                                const facts = [quiz.questions ? count(quiz.questions, "question") : null, quiz.passing ? `Pass mark ${quiz.passing}%` : null].filter(Boolean);
                                return (
                                    <li key={quiz.lessonId}>
                                        <ClipboardCheck aria-hidden="true" />
                                        <div className="min-w-0 flex-1">
                                            <p className="break-words">{quiz.title}</p>
                                            {quiz.context ? <span className={styles.small}>After {quiz.context}</span> : null}
                                            <span className="mt-1 flex flex-wrap items-center gap-2">{quiz.required ? <StatusPill tone="neutral">Required</StatusPill> : null}{facts.length ? <span className={styles.small}>{facts.join(" · ")}</span> : null}</span>
                                            {owned ? (
                                                <InfoTooltip autoOpenInView autoOpenActive={overSummary} side="left" content={<>{quiz.passing ? `Score ${quiz.passing}% or more to pass this quiz.` : "Answer every question to complete this quiz."} {quiz.required ? "Passing it is needed to complete the module." : "It checks what you learned in this module."}</>}>
                                                    <button type="button" className={styles.take} onClick={() => router.push(watchHref(course, quiz.lessonId))}>Take the quiz</button>
                                                </InfoTooltip>
                                            ) : <span className={`${styles.small} mt-2 flex items-center gap-1.5`}><Lock className="h-3.5 w-3.5" aria-hidden="true" />Unlocks with the module</span>}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ) : null}

                {learner && course.recommendedFirst ? <SuggestedFirst first={course.recommendedFirst} /> : null}

                <section className={`${styles.card} ${styles.late}`} aria-labelledby="publisher-heading">
                    <div className={styles.cardHead}><h2 id="publisher-heading">Instructor</h2><Link href="/about" className={styles.more}>About us<ChevronRight aria-hidden="true" /></Link></div>
                    <div className={styles.about}>
                        <div className={styles.person}><InstructorAvatar size={34} /><span><strong>{instructorName(course.instructor)}</strong><small>Your Phantom King tutor</small></span></div>
                        <p>We teach how markets move and why, one clear step at a time, with risk first.</p>
                        {library.data ? <ul className={styles.includes}><li><Layers3 aria-hidden="true" />{count(modules.length, "module")}</li><li><PlayCircle aria-hidden="true" />{count(library.data.totalVideos, "video")}</li><li><Clock3 aria-hidden="true" />{formatDuration(modules.reduce((total, module) => total + module.duration, 0))} of lessons</li><li><Users aria-hidden="true" />1,000+ registered learners</li></ul> : null}
                    </div>
                </section>

                {others.length ? (
                    <section className={`${styles.card} ${styles.late}`} aria-labelledby="suggested-heading">
                        <div className={styles.cardHead}><h2 id="suggested-heading">Suggested modules</h2><Link href={base} className={styles.more}>View all<ChevronRight aria-hidden="true" /></Link></div>
                        <div className={styles.suggest}>
                            {others.map((module) => <Link key={module.courseId} href={`${base}/${encodeURIComponent(module.courseId)}`}><ModuleCover title={module.title} thumbnail={module.thumbnail} showTitle={false} className={styles.thumb} /><span className="min-w-0"><strong>{module.title}</strong><small>{count(module.videoCount, "video")} · {formatDuration(module.duration)}</small><small className="!text-[var(--md-ink)]">{module.hasAccess || module.isPurchased ? "Access unlocked" : isPurchasable(module) ? formatMoney(module.price!, module.currency) : "Not on sale here"}</small></span></Link>)}
                        </div>
                    </section>
                ) : null}
            </aside>

            <div className={styles.body} data-testid="module-content-scroll">
                <h1>{course.title}</h1>
                <section className={styles.section} style={{ marginTop: 12 }} aria-labelledby="description-heading"><h2 id="description-heading">Description</h2><p className={styles.lead}>{course.description}</p></section>
                <section className={styles.section} aria-labelledby="details-heading">
                    <h2 id="details-heading">Module details</h2>
                    <dl className={styles.facts}>
                        <div><dt>Lessons</dt><dd><PlayCircle aria-hidden="true" />{count(videos.length, "video")}</dd></div>
                        <div><dt>Duration</dt><dd><Clock3 aria-hidden="true" />{videos.length ? formatDuration(duration) : "Coming soon"}</dd></div>
                        <div><dt>Submodules</dt><dd><Layers3 aria-hidden="true" />{sections.filter((section) => section.lessons.some((lesson) => lesson.type === "VIDEO")).length}</dd></div>
                        <div><dt>Access</dt><dd><ShieldCheck aria-hidden="true" />Lifetime</dd></div>
                    </dl>
                </section>
                <div className={styles.overview}><CourseOverview course={course} /></div>
                <CourseContent course={course} place={place} owned={owned} progress={progress} summary={[count(sections.length, "section"), count(videos.length, "video"), formatDuration(duration)].join(" • ")} />
                <PurchaseFaq compact />
            </div>

            <nav aria-label="Module purchase and access" data-bottom-dock="" className={styles.dock}>
                <div className="min-w-0 flex-1"><p className="mb-1 truncate text-xs font-medium">{course.title}</p>{owned ? <span className={styles.small}>Lifetime access</span> : <CoursePrice course={{ ...course, offer: null }} priceClassName="!text-sm !text-[var(--md-ink)]" className="text-[10px]" />}</div>
                <div className="w-[55%] max-w-72 shrink-0">{owned ? <Link href={watchHref(course)} className={`${styles.start} w-full justify-center`} style={{ minHeight: 44 }}>{percent > 0 ? "Continue learning" : "Open module"}</Link> : <ModulePurchaseActions course={course} compact />}</div>
            </nav>
        </div>
    );
}

function Includes({ duration, videos, files }: { duration: number | null; videos: number; files: number }) {
    return (
        <>
            <h3>Module includes:</h3>
            <ul className={styles.includes}>
                {videos ? <li><Play aria-hidden="true" />{formatDuration(duration)} of on-demand video</li> : null}
                <li><FileText aria-hidden="true" />{count(videos, "video")}</li>
                <li><FolderOpen aria-hidden="true" />{files ? count(files, "supporting file") : "Protected HD streaming"}</li>
                <li><Smartphone aria-hidden="true" />Learn on phone or laptop</li>
            </ul>
        </>
    );
}

function CourseContent({ course, place, owned, progress, summary }: { course: Course; place: Place; owned: boolean; progress?: { lessonProgress?: { lessonId: string; completed: boolean; lastPosition?: number }[] } | null; summary: string }) {
    const sections = listed(course, place);
    const [open, setOpen] = useState<string[]>(sections[0] ? [sections[0].sectionId] : []);
    // A link to one submodule opens it, then brings it into view.
    useEffect(() => {
        const reveal = () => {
            const id = window.location.hash.replace("#submodule-", "");
            if (!window.location.hash.startsWith("#submodule-")) return;
            setOpen((current) => (current.includes(id) ? current : [...current, id]));
            window.setTimeout(() => document.getElementById(`submodule-${id}`)?.scrollIntoView({ block: "start" }), 60);
        };
        reveal();
        window.addEventListener("hashchange", reveal);
        return () => window.removeEventListener("hashchange", reveal);
    }, []);
    const played = new Map((progress?.lessonProgress ?? []).map((row) => [row.lessonId, row]));
    const percentOf = (lesson: LessonInCourse) => {
        const row = played.get(lesson.lessonId);
        return row?.completed ? 100 : row?.lastPosition && lesson.duration ? Math.min(99, Math.round((row.lastPosition / lesson.duration) * 100)) : 0;
    };
    return (
        <section id="module-curriculum" className={styles.section} aria-labelledby="content-heading" data-testid="course-video-group">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 id="content-heading">Course content</h2><span className={styles.small}>{summary}</span></div>
            {!sections.length ? <p className={styles.lead}>No videos are published in this module yet.</p> : (
                <ol className={styles.lessons}>
                    {sections.map((section) => {
                        const bought = !!course.accessibleSectionIds?.includes(section.sectionId);
                        const available = owned || bought;
                        const expanded = open.includes(section.sectionId);
                        return (
                            <li key={section.sectionId} id={`submodule-${section.sectionId}`}>
                                <h3><button type="button" className={styles.fold} aria-expanded={expanded} onClick={() => setOpen(expanded ? open.filter((id) => id !== section.sectionId) : [...open, section.sectionId])}><ChevronDown aria-hidden="true" /><span>{section.title}</span><span>{bought && !owned ? <SubmoduleAccessBadge /> : null}{section.lessons.some((lesson) => lesson.type === "VIDEO") ? formatDuration(getVideoDuration(section.lessons)) : "Quiz"}</span></button></h3>
                                {expanded ? (
                                    <>
                                        {section.description ? <p className={`${styles.small} mb-3`}>{section.description}</p> : null}
                                        <ol className={styles.rows}>
                                            {section.lessons.map((lesson) => {
                                                const done = percentOf(lesson);
                                                const inside = (
                                                    <>
                                                        {lesson.type === "QUIZ" ? <span className={styles.quizThumb} aria-hidden="true"><ClipboardCheck /></span> : <ModuleCover title={course.title} thumbnail={course.thumbnail} showTitle={false} className={styles.thumb}><i aria-hidden="true"><Play /></i></ModuleCover>}
                                                        <div>
                                                            <strong>{lesson.title}{available ? null : <Lock aria-hidden="true" />}</strong>
                                                            <small>{lesson.type === "QUIZ" ? "Quiz" : lesson.duration ? formatDuration(lesson.duration) : "Video"}{available ? null : <span className="sr-only"> — locked</span>}</small>
                                                            {available && lesson.type !== "QUIZ" ? <span className={styles.track}><span className={styles.meter}><i style={{ width: `${done}%` }} /></span><span>{done}%</span></span> : null}
                                                        </div>
                                                    </>
                                                );
                                                return <li key={lesson.lessonId}>{available ? <Link href={watchHref(course, lesson.lessonId)} className={styles.row}>{inside}</Link> : <div className={styles.row}>{inside}</div>}</li>;
                                            })}
                                        </ol>
                                        <SectionPurchaseActions course={course} section={section} accessInHeading={bought && !owned} />
                                    </>
                                ) : null}
                            </li>
                        );
                    })}
                </ol>
            )}
        </section>
    );
}

function SuggestedFirst({ first }: { first: NonNullable<Course["recommendedFirst"]> }) {
    const moduleHref = `/learner/courses/${encodeURIComponent(first.courseId)}`;
    const quizHref = first.quiz ? `${moduleHref}/watch?watchId=${encodeURIComponent(first.quiz.lessonId)}` : moduleHref;
    const next = first.owned ? { label: first.quiz ? "Take the quiz" : "Open module", href: quizHref } : { label: "View module", href: moduleHref };
    return (
        <section className={styles.card} aria-labelledby="suggested-first-heading" data-testid="suggested-first">
            <h2 id="suggested-first-heading">Suggested first</h2>
            <ul className={styles.checks}>
                <li>
                    <Lightbulb aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><p>{first.quiz?.title ?? first.title}</p>
                            <InfoTooltip label={`Why ${first.title} first`} side="bottom" align="end" action={first.quizPassed ? undefined : next} content={<>{first.quiz ? `We suggest passing the ${first.title} quiz${first.quiz.passingPercentage ? ` (${first.quiz.passingPercentage}% to pass)` : ""} before this module, so you start with the basics in place.` : `We suggest finishing ${first.title} before this module, so you start with the basics in place.`} It is a suggestion; you can start this module any time.</>} />
                        </div>
                        {first.quiz ? <span className={styles.small}>From {first.title}</span> : null}
                        <p className="mt-2">{first.quizPassed ? <StatusPill tone="ok" icon={<Check className="h-3 w-3" />}>Passed</StatusPill> : <Link href={next.href} className={styles.take}>{next.label}</Link>}</p>
                    </div>
                </li>
            </ul>
        </section>
    );
}
