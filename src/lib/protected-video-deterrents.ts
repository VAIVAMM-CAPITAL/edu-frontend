/** Best-effort UI deterrents, never DRM. Cross-origin iframe events stay in the iframe. */
interface PlayerKeyEvent {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    cancelable: boolean;
    target: EventTarget | null;
    preventDefault(): void;
}

export function deterProtectedVideoShortcut(event: PlayerKeyEvent): void {
    const target = event.target as HTMLElement | null;
    // Leave text entry, assistive controls and modified browser shortcuts alone.
    if (target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (!event.cancelable || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
    if (['s', 'p'].includes(event.key.toLowerCase())) event.preventDefault();
}

export function deterProtectedVideoContextMenu(event: { cancelable: boolean; preventDefault(): void }): void {
    if (event.cancelable) event.preventDefault();
}
