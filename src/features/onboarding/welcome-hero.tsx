"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, BookOpen, Compass, CreditCard, GraduationCap, LayoutGrid, PlayCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";

/** The walkthrough chapters; each links to the place it describes. */
const STEPS = [
    { icon: LayoutGrid, title: "Getting around", text: "Dashboard, My learning, Browse modules and Certificates.", href: "/learner/dashboard" },
    { icon: Compass, title: "Browse a module", text: "See its submodules and every video before you buy.", href: "/learner/courses" },
    { icon: BookOpen, title: "Choose what to buy", text: "One module or a membership plan, priced in your currency, inclusive of GST.", href: "/#chapter-plans" },
    { icon: CreditCard, title: "Pay securely", text: "Check out with Razorpay or card.", href: "/learner/cart" },
    { icon: BadgeCheck, title: "Payment confirmed", text: "See the confirmation, your invoice in My payments and the module unlocked.", href: "/learner/payments" },
    { icon: GraduationCap, title: "Learn and certify", text: "Watch in order and pass the required quizzes. Complete your purchased plan to earn its certificate.", href: "/learner/my-courses" },
];

interface WalkthroughVideo {
    available: boolean;
    embedUrl?: string;
    expiresAt?: string;
    duration?: number;
}

/**
 * Dashboard hero: "Welcome to Phantom King", with the walkthrough video
 * (how to get around, browse, buy, see the payment confirmed and learn).
 * The video plays through Bunny's signed player; until it is published the
 * hero shows the same steps without a player.
 */
export function WelcomeHero() {
    const [playing, setPlaying] = useState(false);
    const video = useQuery({
        queryKey: ["walkthrough-video"],
        retry: false,
        staleTime: 4 * 60 * 1000,
        queryFn: async (): Promise<WalkthroughVideo> => {
            try {
                return (await apiClient.get<WalkthroughVideo>("/walkthrough/video")).data;
            } catch {
                return { available: false };
            }
        },
    });
    const hasVideo = !!video.data?.available && !!video.data.embedUrl;
    const minutes = video.data?.duration ? Math.max(1, Math.round(video.data.duration / 60)) : 3;

    return (
        <section aria-labelledby="welcome-heading" className="relative overflow-hidden bg-[#141412] text-white" data-testid="welcome-hero">
            <Image src="/brand/phantom-hero-background.png" alt="" fill priority sizes="100vw" className="object-cover opacity-35" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#141412] via-[#141412]/90 to-[#141412]/40" />
            <div className="relative mx-auto grid max-w-[1440px] gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e2c886]">Overview of Phantom King</p>
                    <h1 id="welcome-heading" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl lg:text-5xl">
                        Welcome to Phantom King
                    </h1>
                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                        In a few minutes: find modules, choose a module or a plan, pay securely, and see your payment confirmed and your lessons unlocked.
                    </p>
                    <p className="mt-3 text-xs text-white/80">
                        About {minutes} minutes · Browse <span aria-hidden="true">→</span> Buy <span aria-hidden="true">→</span> Payment confirmed <span aria-hidden="true">→</span> Start learning
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                        {hasVideo && (
                            <Button size="lg" className="h-11 gap-2 rounded-full bg-[#cda851] px-6 text-[#1b1a17] hover:bg-[#e2c886]" onClick={() => setPlaying(true)}>
                                <PlayCircle aria-hidden="true" />
                                Watch the walkthrough
                            </Button>
                        )}
                        <Button asChild size="lg" variant="outline" className={`h-11 gap-2 rounded-full px-6 ${hasVideo ? "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white" : "border-transparent bg-[#cda851] text-[#1b1a17] hover:bg-[#e2c886]"}`}>
                            <Link href="/learner/courses">
                                Browse modules <ArrowRight aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>
                </div>

                <ol className="grid gap-2 sm:grid-cols-2" aria-label="What the walkthrough covers">
                    {STEPS.map(({ icon: Icon, title, text, href }, index) => (
                        <li key={title}>
                            <Link href={href} className="flex h-full gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 transition-colors hover:border-[#cda851]/60 hover:bg-white/[0.08]">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#cda851]/15 text-[#e2c886]">
                                    <Icon className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/75">Step {index + 1}</span>
                                    <span className="block text-sm font-semibold">{title}</span>
                                    <span className="mt-0.5 block text-xs leading-relaxed text-white/80">{text}</span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ol>
            </div>

            <Dialog open={playing} onOpenChange={setPlaying}>
                <DialogContent className="max-w-4xl gap-0 overflow-hidden border-0 bg-black p-0 [&>button]:hidden">
                    <DialogTitle className="sr-only">Phantom King walkthrough</DialogTitle>
                    <DialogDescription className="sr-only">How to get around, browse and buy modules, and see your payment confirmed.</DialogDescription>
                    <button type="button" onClick={() => setPlaying(false)} aria-label="Close video" className="absolute right-2 top-2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80">
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {playing && video.data?.embedUrl && (
                        <div className="relative aspect-video w-full">
                            <iframe
                                src={`${video.data.embedUrl}${video.data.embedUrl.includes("?") ? "&" : "?"}autoplay=true&preload=true`}
                                title="Phantom King walkthrough"
                                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
                                allowFullScreen
                                className="absolute inset-0 h-full w-full border-0"
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </section>
    );
}
