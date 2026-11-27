"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useAuthStore } from "@/lib/store/auth-store";
import { attachVideoWatermark, type WatermarkController } from "@/lib/video-watermark";

export function useProtectedVideoWatermark({ wrapperRef, enabled, sourceKey, pause, resume }: {
    wrapperRef: RefObject<HTMLElement | null>;
    enabled: boolean;
    sourceKey: string | null;
    pause(): void;
    resume(): void;
}) {
    const user = useAuthStore(state => state.user);
    const [blocked, setBlocked] = useState(false);
    const controller = useRef<WatermarkController | null>(null);
    const callbacks = useRef({ pause, resume });
    callbacks.current = { pause, resume };
    // Public ID only: the email is never drawn, so screenshots don't expose it.
    const id = user?.publicId || user?.id || "Protected session";
    useLayoutEffect(() => {
        const wrapper = wrapperRef.current;
        setBlocked(false);
        if (!enabled || !wrapper) return;
        const guard = attachVideoWatermark(wrapper, {
            identity: { id },
            pause: () => callbacks.current.pause(),
            onBlocked: () => setBlocked(true),
        });
        controller.current = guard;
        const media = wrapper.querySelector("video");
        const checkPlay = () => { if (!guard.canPlay()) callbacks.current.pause(); };
        media?.addEventListener("play", checkPlay);
        return () => {
            media?.removeEventListener("play", checkPlay);
            guard.destroy();
            controller.current = null;
        };
    // wrapperRef is a stable ref object from the caller; it is listed because it is a parameter (lint rule), not to re-run.
    }, [wrapperRef, enabled, sourceKey, id]);
    return {
        blocked,
        canPlay: () => !enabled || controller.current?.canPlay() === true,
        recover: () => {
            if (!controller.current?.recover()) return;
            setBlocked(false);
            callbacks.current.resume();
        },
    };
}

export function WatermarkRecovery({ blocked, onResume }: { blocked: boolean; onResume(): void }) {
    if (!blocked) return null;
    return <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black p-5 text-center text-white">
        <p role="status" className="text-sm font-semibold">Playback paused</p>
        <p className="max-w-sm text-xs leading-relaxed text-white/75">The session watermark needs to remain visible. It has been restored; resume to continue. If it cannot be restored, reload the player.</p>
        <button type="button" className="min-h-11 rounded-lg border border-white/40 bg-white/10 px-5 py-2 text-sm font-medium hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onResume}>Resume video</button>
    </div>;
}
