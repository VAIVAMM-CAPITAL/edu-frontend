"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, LayoutDashboard, PlayCircle, ShoppingCart, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store/auth-store";
import { LEARNER_TOUR_EVENT, hasSeenLearnerTour, finishLearnerTour, shouldOfferLearnerTour } from "./learner-tour-state";
import styles from "./learner-tour.module.css";

const STEPS = [
    { target: "dashboard", icon: LayoutDashboard, title: "Your dashboard", text: "Your learning overview and next available video live here." },
    { target: "browse", icon: BookOpen, title: "Choose a module", text: "Open Browse modules to compare prices and explore submodules and videos before buying." },
    { target: "cart", icon: ShoppingCart, title: "Review, then pay", text: "Your cart shows selected modules, coupons and the final total. Your account country sets the currency and payment options." },
    { target: "learning", icon: PlayCircle, title: "Start in My learning", text: "Confirmed purchases appear here. Watch videos in order, track progress and complete the required quizzes." },
    { target: "account", icon: UserRound, title: "Your account and invoices", text: "Open your account menu for My payments, invoices, certificates and settings. Replay from Quick website tour in this menu." },
];
type Spotlight = { top: number; left: number; width: number; height: number };

export function LearnerTour() {
    const pathname = usePathname() ?? "";
    const { user, isHydrated } = useAuthStore();
    const [openFor, setOpenFor] = useState<string | null>(null);
    const [step, setStep] = useState(0);
    const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
    const permitted = isHydrated && user?.role === "LEARNER" && !pathname.includes("/watch");
    const open = permitted && !!user && openFor === user.id;
    const current = STEPS[step];
    const Icon = current.icon;

    useEffect(() => {
        if (openFor !== null || !shouldOfferLearnerTour({ hydrated: isHydrated, userId: user?.id, role: user?.role, pathname, seen: user ? hasSeenLearnerTour(user.id) : true })) return;
        const frame = requestAnimationFrame(() => { setStep(0); setOpenFor(user!.id); });
        return () => cancelAnimationFrame(frame);
    }, [isHydrated, user?.id, user?.role, pathname, user, openFor]);

    useEffect(() => { setOpenFor(null); }, [pathname, user?.id]);

    useEffect(() => {
        if (!permitted || !user) return;
        let frame = 0;
        const replay = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { setStep(0); setOpenFor(user.id); }); };
        window.addEventListener(LEARNER_TOUR_EVENT, replay);
        return () => { cancelAnimationFrame(frame); window.removeEventListener(LEARNER_TOUR_EVENT, replay); };
    }, [permitted, user]);

    useEffect(() => {
        if (!open) return;
        document.body.dataset.learnerTour = "open";
        const measure = () => {
            let target = document.querySelector<HTMLElement>(`[data-tour="${current.target}"]`);
            if (!target || !target.getBoundingClientRect().width) target = document.querySelector<HTMLElement>('[data-tour="mobile-menu"]');
            const rect = target?.getBoundingClientRect();
            const view = window.visualViewport;
            const inset = typeof getComputedStyle === "function" ? getComputedStyle(document.documentElement) : null;
            const safeLeft = parseFloat(inset?.getPropertyValue("--tour-safe-left") || "0") || 0;
            const safeRight = parseFloat(inset?.getPropertyValue("--tour-safe-right") || "0") || 0;
            const leftBound = (view?.offsetLeft ?? 0) + safeLeft + 4;
            const rightBound = (view?.offsetLeft ?? 0) + (view?.width ?? window.innerWidth) - safeRight - 4;
            const left = rect ? Math.max(leftBound, Math.min(rect.left - 5, rightBound - 1)) : leftBound;
            setSpotlight(rect && rect.width && rect.height ? { top: Math.max((view?.offsetTop ?? 0) + 4, rect.top - 5), left, width: Math.max(1, Math.min(rect.width + 10, rightBound - left)), height: rect.height + 10 } : null);
        };
        measure();
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", measure, true);
        return () => {
            delete document.body.dataset.learnerTour;
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", measure, true);
        };
    }, [open, current.target]);

    const finish = (result: "completed" | "skipped") => {
        if (user && openFor === user.id) finishLearnerTour(user.id, result);
        setOpenFor(null);
        setSpotlight(null);
    };
    if (!permitted || !user) return null;
    return <Dialog.Root open={open} onOpenChange={value => { if (!value) finish("skipped"); }}>

        <Dialog.Portal>
            <Dialog.Overlay className={`${styles.overlay} ${spotlight ? "" : styles.dim}`} />
            {spotlight && <div className={styles.spotlight} style={spotlight} aria-hidden="true" />}
            <Dialog.Content className={styles.card} onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLButtonElement>('[data-tour="account"]')?.focus(); }}>
                <Dialog.Close className={styles.close} aria-label="Skip tour"><X size={17} aria-hidden="true" /></Dialog.Close>
                <p className={styles.eyebrow}>QUICK TOUR <span>{step + 1} / {STEPS.length}</span></p>
                <div className={styles.icon}><Icon size={24} strokeWidth={1.6} aria-hidden="true" /></div>
                <div aria-live="polite" aria-atomic="true"><Dialog.Title className={styles.title}>{current.title}</Dialog.Title><Dialog.Description className={styles.description}>{current.text}{[0, 1, 3].includes(step) && <span className={styles.mobileHint}>On phones, find this in the menu at the top left.</span>}</Dialog.Description></div>
                <div className={styles.progress} aria-hidden="true">{STEPS.map((item, index) => <span key={item.target} className={index <= step ? styles.filled : ""} />)}</div>
                <div className={styles.actions}>
                    <Button variant="ghost" size="sm" onClick={() => finish("skipped")}>Skip tour</Button>
                    <div>{step > 0 && <Button variant="outline" size="sm" onClick={() => setStep(value => value - 1)}><ArrowLeft size={14} aria-hidden="true" />Back</Button>}<Button size="sm" onClick={() => step === STEPS.length - 1 ? finish("completed") : setStep(value => value + 1)}>{step === STEPS.length - 1 ? "Got it" : "Next"}{step < STEPS.length - 1 && <ArrowRight size={14} aria-hidden="true" />}</Button></div>
                </div>
            </Dialog.Content>
        </Dialog.Portal>
    </Dialog.Root>;
}
