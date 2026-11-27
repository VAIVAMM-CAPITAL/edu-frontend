/** Best-effort browser deterrent. A viewer who controls JavaScript can bypass it. */
/** Only the public account ID is drawn; the email is deliberately never rendered (PII in screenshots). */
export interface WatermarkIdentity { id: string }
/** Scroll a complete identity block; restart inside the bounds rather than leaving the frame. */
export function watermarkScrollPlacement(width: number, height: number, blockWidth: number, blockHeight: number, elapsedMs: number) {
    const scale = Math.min(1, width * .6 / Math.max(blockWidth, 1), height * .5 / Math.max(blockHeight, 1));
    const halfWidth = blockWidth * scale / 2, halfHeight = blockHeight * scale / 2;
    const distance = Math.max(0, width * .8 - halfWidth * 2);
    const speed = Math.min(24, Math.max(5, width * .012));
    const offset = distance ? (Math.max(0, elapsedMs) / 1000 * speed) % distance : 0;
    return {
        x: width * .9 - halfWidth - offset,
        y: Math.min(height * .9 - halfHeight, Math.max(height * .1 + halfHeight, height * .68)),
        scale, halfWidth, halfHeight, opacity: .35,
    };
}
export interface WatermarkController { canPlay(): boolean; recover(): boolean; destroy(): void }

/**
 * Owns only its canvas, observers and timers. Call destroy synchronously before
 * unmounting the wrapper (React useLayoutEffect cleanup), so unmount isn't repaired.
 * Never changes media URLs, playback position, permissions or authorization.
 */
export function attachVideoWatermark(wrapper: HTMLElement, options: {
    identity: WatermarkIdentity;
    pause(): void;
    onBlocked(): void;
}): WatermarkController {
    const parent = wrapper.parentElement;
    const nextSibling = wrapper.nextSibling;
    let canvas: HTMLCanvasElement;
    let context: CanvasRenderingContext2D | null = null;
    let stopped = false, blocked = false, repairing = false, armed = false;
    let width = 0, height = 0, bitmapWidth = 0, bitmapHeight = 0, ratio = 1;
    let motionOrigin = performance.now();
    let lastDrawBounds: ReturnType<typeof watermarkScrollPlacement> | null = null;
    let animationFrame = 0;
    let expectedStyles = new Map<string, string>();
    let blurTimer: ReturnType<typeof setTimeout>;
    const attributes = ["style", "class", "hidden", "width", "height"];
    const wrapperProperties = ["width", "height", "min-width", "min-height", "max-width", "max-height", "transform", "display", "visibility", "opacity", "clip-path"];
    const originalStyles = new Map(wrapperProperties.map(property => [property, [wrapper.style.getPropertyValue(property), wrapper.style.getPropertyPriority(property)]]));
    const canvasStyles: Record<string, string> = {
        position: "absolute", inset: "0px", width: "100%", height: "100%", "max-width": "none", "max-height": "none",
        display: "block", visibility: "visible", opacity: "1", transform: "none", filter: "none", "clip-path": "none",
        "pointer-events": "none", "user-select": "none", "z-index": "21", margin: "0px", padding: "0px", border: "0px",
    };
    const pause = () => { try { options.pause(); } catch { /* Blackout still applies if a third-party pause request fails. */ } };
    const watch = () => {
        if (stopped) return;
        observer.observe(wrapper, { childList: true, attributes: true, attributeFilter: attributes });
        observer.observe(canvas, { attributes: true, attributeFilter: attributes });
        for (let node = parent; node; node = node.parentElement) observer.observe(node, { childList: node === parent, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    };
    const ownMutation = (action: () => void) => {
        observer.disconnect();
        try { action(); } finally { watch(); }
    };
    const createCanvas = () => {
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.dataset.videoWatermark = "identity";
        for (const [property, value] of Object.entries(canvasStyles)) canvas.style.setProperty(property, value, "important");
        expectedStyles = new Map(Object.keys(canvasStyles).map(property => [property, canvas.style.getPropertyValue(property)]));
        canvas.style.setProperty("background-color", blocked ? "#000" : "transparent", "important");
        wrapper.appendChild(canvas);
        context = canvas.getContext("2d");
    };
    const hidden = () => {
        for (let node: HTMLElement | null = wrapper; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (node.hidden || style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || Number(style.opacity) <= .05 || style.contentVisibility === "hidden") return true;
        }
        const rect = wrapper.getBoundingClientRect();
        return rect.width < 1 || rect.height < 1;
    };
    const resize = () => {
        const rect = wrapper.getBoundingClientRect();
        const changed = rect.width !== width || rect.height !== height;
        width = Math.max(0, rect.width); height = Math.max(0, rect.height);
        ratio = Math.min(window.devicePixelRatio || 1, 2, 3840 / Math.max(width, 1), 2160 / Math.max(height, 1));
        bitmapWidth = Math.max(1, Math.round(width * ratio)); bitmapHeight = Math.max(1, Math.round(height * ratio));
        if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
        if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
        if (changed) { motionOrigin = performance.now(); lastDrawBounds = null; }
    };
    const draw = () => {
        if (stopped || !context || !width || !height) return;
        const ctx = context;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (lastDrawBounds) {
            const old = lastDrawBounds;
            ctx.clearRect(old.x - old.halfWidth - 3, old.y - old.halfHeight - 3, old.halfWidth * 2 + 6, old.halfHeight * 2 + 6);
        } else ctx.clearRect(0, 0, width, height);
        const fontSize = Math.min(15, Math.max(10, width / 50));
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
        const lines = [`PHANTOM KING · ${options.identity.id}`, new Date().toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC")];
        const blockWidth = Math.max(...lines.map(line => ctx.measureText(line).width)) + 18;
        const blockHeight = lines.length * fontSize * 1.45 + 14;
        const placement = watermarkScrollPlacement(width, height, blockWidth, blockHeight, performance.now() - motionOrigin);
        ctx.save();
        ctx.translate(placement.x, placement.y);
        ctx.scale(placement.scale, placement.scale);
        ctx.globalAlpha = placement.opacity;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.fillStyle = "#fff";
        lines.forEach((line, index) => {
            const y = (index - (lines.length - 1) / 2) * fontSize * 1.45;
            ctx.strokeText(line, 0, y); ctx.fillText(line, 0, y);
        });
        ctx.restore();
        lastDrawBounds = placement;
    };
    const intact = () => {
        if (!wrapper.isConnected || canvas.parentElement !== wrapper || !context || canvas.hidden || canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) return false;
        for (const [property, value] of expectedStyles) if (canvas.style.getPropertyValue(property) !== value || canvas.style.getPropertyPriority(property) !== "important") return false;
        const style = getComputedStyle(canvas);
        if (style.display === "none" || style.visibility !== "visible" || Number(style.opacity) < .99) return false;
        const a = canvas.getBoundingClientRect(), b = wrapper.getBoundingClientRect();
        return Math.abs(a.width - b.width) <= 2 && Math.abs(a.height - b.height) <= 2 && Math.abs(a.left - b.left) <= 2 && Math.abs(a.top - b.top) <= 2;
    };
    const blockAndRepair = () => {
        if (stopped || repairing) return;
        repairing = true; blocked = true;
        pause(); options.onBlocked();
        ownMutation(() => {
            // Restore a removed wrapper only while its original parent is still mounted.
            if (!wrapper.isConnected && parent?.isConnected) parent.insertBefore(wrapper, nextSibling?.parentNode === parent ? nextSibling : null);
            wrapper.hidden = false;
            for (const [property, [value, priority]] of originalStyles) {
                if (value) wrapper.style.setProperty(property, value, priority);
                else wrapper.style.removeProperty(property);
            }
            canvas?.remove();
            createCanvas(); resize(); draw();
        });
        repairing = false;
    };
    const check = () => {
        if (stopped || repairing || document.visibilityState === "hidden") return;
        const visible = !hidden();
        if (visible) armed = true;
        // Initial layout/entrance transitions are allowed. After first visibility,
        // hiding the player or changing the owned canvas trips the guard.
        if ((armed && !visible) || (visible && !intact())) blockAndRepair();
    };
    const observer = new MutationObserver(records => {
        if (stopped || repairing) return;
        const wrapperResizedInline = records.some(record => record.target === wrapper && record.attributeName === "style" && wrapperProperties.slice(0, 7).some(property => wrapper.style.getPropertyValue(property) !== originalStyles.get(property)![0]));
        if (canvas.parentElement !== wrapper || !wrapper.isConnected || wrapperResizedInline) blockAndRepair();
        else check();
    });
    ownMutation(() => { createCanvas(); resize(); });
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
        if (stopped || repairing) return;
        // A real layout/fullscreen resize may resize the CSS box; it must not be
        // mistaken for someone editing the canvas bitmap width/height attributes.
        if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) { blockAndRepair(); return; }
        ownMutation(() => { resize(); draw(); });
        check();
    });
    resizeObserver?.observe(wrapper);
    const onResize = () => { if (!stopped) { ownMutation(() => { resize(); draw(); }); check(); } };
    const animate = () => {
        if (stopped) return;
        if (document.visibilityState !== "hidden") draw();
        animationFrame = requestAnimationFrame(animate);
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") pause(); else { check(); draw(); } };
    const onBlur = () => {
        clearTimeout(blurTimer);
        // A click into Bunny's iframe also emits blur. Wait for focus to settle
        // and don't pause when focus simply moved into the same document's iframe.
        blurTimer = setTimeout(() => { if (!stopped && !document.hasFocus()) pause(); }, 0);
    };
    const heartbeat = setInterval(() => { check(); if (blocked) pause(); draw(); }, 1000);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onResize);
    draw(); animationFrame = requestAnimationFrame(animate); check(); onVisibility();
    return {
        canPlay: () => !stopped && !blocked && armed && !!context && canvas.parentElement === wrapper && document.visibilityState !== "hidden",
        recover: () => {
            if (stopped || document.visibilityState === "hidden" || hidden()) return false;
            check();
            if (!intact()) return false;
            blocked = false;
            ownMutation(() => canvas.style.setProperty("background-color", "transparent", "important"));
            draw(); return true; // The caller decides when to resume; never autoplay here.
        },
        destroy: () => {
            stopped = true;
            observer.disconnect(); resizeObserver?.disconnect();
            cancelAnimationFrame(animationFrame); clearTimeout(blurTimer); clearInterval(heartbeat);
            document.removeEventListener("visibilitychange", onVisibility);
            window.removeEventListener("blur", onBlur); window.removeEventListener("resize", onResize);
            document.removeEventListener("fullscreenchange", onResize);
            canvas.remove(); canvas.width = 0; canvas.height = 0;
        },
    };
}
