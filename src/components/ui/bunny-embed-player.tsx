"use client";
import { reportVideoFrame, stopSessionVideo, securitySnapshot } from "@/lib/session-security";

import { useCallback, useId, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useProtectedVideoWatermark, WatermarkRecovery } from "./use-protected-video-watermark";
import { Maximize, Minimize } from "lucide-react";
import styles from "./bunny-embed-player.module.css";
import { cn } from "@/lib/utils";

import { deterProtectedVideoShortcut, deterProtectedVideoContextMenu } from "@/lib/protected-video-deterrents";

const BUNNY_ORIGIN = "https://iframe.mediadelivery.net";

// Keep signed credentials intact while preventing automatic iPhone native fullscreen.
export function inlineBunnyEmbedUrl(src: string): string {
    try { const url = new URL(src); url.searchParams.set("playsinline", "true"); url.searchParams.set("loop", "false"); return url.toString(); }
    catch { return src; }
}

type PlayerMessage = { context?: string; event?: string; value?: { seconds?: number; duration?: number } };

/**
 * Bunny Stream player for a signed, expiring embed URL from the API.
 * Uses Bunny's player.js messaging to report progress and resume from the
 * last position; only messages from Bunny's own iframe are accepted.
 */
export function BunnyEmbedPlayer({
    src,
    title,
    className,
    initialPosition = 0,
    onTimeUpdate,
    onPause,
    onEnded,
}: {
    src: string;
    title: string;
    className?: string;
    initialPosition?: number;
    onTimeUpdate?: (currentTime: number, duration: number) => void;
    /** Playback paused (player.js "pause"). */
    onPause?: () => void;
    /** Played to the end (player.js "ended"). */
    onEnded?: () => void;
}) {
    const frame = useRef<HTMLIFrameElement>(null);
    const container = useRef<HTMLDivElement>(null);
    const [nativeFullscreen, setNativeFullscreen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const isFullscreen = nativeFullscreen || expanded;
    const ready = useRef(false);
    const pendingPause = useRef(false);
    const pauseProtectedVideo = useCallback(() => {
        pendingPause.current = !ready.current;
        frame.current?.contentWindow?.postMessage(JSON.stringify({ context: "player.js", version: "0.0.11", method: "pause" }), BUNNY_ORIGIN);
    }, []);
    const watermark = useProtectedVideoWatermark({
        wrapperRef: container, enabled: !!src, sourceKey: src,
        pause: pauseProtectedVideo,
        resume: () => frame.current?.contentWindow?.postMessage(JSON.stringify({ context: "player.js", version: "0.0.11", method: "play" }), BUNNY_ORIGIN),
    });
    const watermarkRef = useRef(watermark);
    watermarkRef.current = watermark;


    useEffect(() => {
        const sync = () => setNativeFullscreen(document.fullscreenElement === container.current);
        document.addEventListener("fullscreenchange", sync);
        return () => document.removeEventListener("fullscreenchange", sync);
    }, []);

    useEffect(() => {
        if (!expanded) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); };
        window.addEventListener("keydown", escape);
        return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", escape); };
    }, [expanded]);

    const toggleFullscreen = async () => {
        if (document.fullscreenElement === container.current) {
            try { await document.exitFullscreen(); } catch { /* Escape still exits browser fullscreen. */ }
            return;
        }
        if (expanded) { setExpanded(false); return; }
        if (container.current?.requestFullscreen && document.fullscreenEnabled) {
            try { await container.current.requestFullscreen(); return; } catch { /* Use viewport expansion when native fullscreen is unavailable. */ }
        }
        setExpanded(true);
    };
    const sessionVideoId = useId();
    useEffect(() => { window.addEventListener("pk-session-locked", pauseProtectedVideo); return () => window.removeEventListener("pk-session-locked", pauseProtectedVideo); }, [pauseProtectedVideo]);
    const latest = useRef({ initialPosition, onTimeUpdate, onPause, onEnded });
    latest.current = { initialPosition, onTimeUpdate, onPause, onEnded };

    useEffect(() => {
        let resumed = false;
        let playing = false;
        let lastPlaybackTime = 0;
        let playbackDuration = 0;
        ready.current = false;
        const send = (method: string, value?: unknown) =>
            frame.current?.contentWindow?.postMessage(
                JSON.stringify({ context: "player.js", version: "0.0.11", method, value, listener: method === "addEventListener" ? "pk-progress" : undefined }),
                BUNNY_ORIGIN,
            );
        const onMessage = (event: MessageEvent) => {
            if (event.origin !== BUNNY_ORIGIN || event.source !== frame.current?.contentWindow) return;
            let data: PlayerMessage;
            try {
                data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
            } catch {
                return;
            }
            if (data?.context !== "player.js") return;
            if (data.event === "ready") {
                ready.current = true;
                send("addEventListener", "play");
                if (pendingPause.current || !watermarkRef.current.canPlay()) { send("pause"); pendingPause.current = false; }
                send("addEventListener", "timeupdate");
                send("addEventListener", "pause");
                send("addEventListener", "ended");
                send("addEventListener", "waiting");
                send("addEventListener", "stalled");
                if (!resumed && latest.current.initialPosition > 5) {
                    resumed = true;
                    send("setCurrentTime", latest.current.initialPosition);
                }
            } else if (data.event === "play") {
                playing = true;
                if (!watermarkRef.current.canPlay() || securitySnapshot().status !== "active") pauseProtectedVideo();
            } else if (data.event === "timeupdate" && data.value?.seconds !== undefined) {
                if (!watermarkRef.current.canPlay() || securitySnapshot().status !== "active") { pauseProtectedVideo(); return; }
                if (playing) reportVideoFrame(sessionVideoId, data.value.seconds);
                // Ignore Bunny resetting the clock on its end screen.
                if (data.value.seconds === 0 && playbackDuration > 0 && lastPlaybackTime >= playbackDuration - 3) return;
                lastPlaybackTime = data.value.seconds;
                playbackDuration = data.value.duration || playbackDuration;
                latest.current.onTimeUpdate?.(lastPlaybackTime, playbackDuration);
            } else if (data.event === "pause") {
                playing = false; stopSessionVideo(sessionVideoId);
                latest.current.onPause?.();
            } else if (data.event === "waiting" || data.event === "stalled") {
                stopSessionVideo(sessionVideoId);
            } else if (data.event === "ended") {
                playing = false; stopSessionVideo(sessionVideoId);
                // Bunny can reset its clock before the next timeupdate. Submit
                // the final observed playback segment before saving completion.
                if (playbackDuration > 0 && lastPlaybackTime >= playbackDuration - 3) {
                    latest.current.onTimeUpdate?.(playbackDuration, playbackDuration);
                }
                latest.current.onEnded?.();
            }
        };
        window.addEventListener("message", onMessage);
        return () => { ready.current = false; stopSessionVideo(sessionVideoId); window.removeEventListener("message", onMessage); };
    }, [src, pauseProtectedVideo, sessionVideoId]);

    return (
        <div className={cn("relative aspect-video w-full overflow-hidden bg-black", className)}>
          <div ref={container} tabIndex={0} role="group" aria-label={`${title} video player`} onKeyDownCapture={deterProtectedVideoShortcut} onContextMenu={deterProtectedVideoContextMenu} className={cn(styles.player, "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", expanded && styles.expanded)}>
            <iframe
                ref={frame}
                src={inlineBunnyEmbedUrl(src)}
                title={title}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen 'none'"
                referrerPolicy="strict-origin-when-cross-origin"
            />
            <div className={styles.watermark} aria-hidden="true">
                <Image src="/brand/phantom-king-crown-2026.png" alt="" width={640} height={520} sizes="96px" className="h-auto w-full" draggable={false} />
            </div>
            <WatermarkRecovery blocked={watermark.blocked} onResume={watermark.recover} />
            <button type="button" onClick={() => void toggleFullscreen()} className={styles.fullscreen} aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"} aria-pressed={isFullscreen}>
                {isFullscreen ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
    );
}
