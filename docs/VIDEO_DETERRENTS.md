# Protected video deterrents

These controls discourage casual saving. They are not DRM and cannot prevent recording.

## Changes

- Protected player containers cancel cancelable Ctrl/Cmd+S and Ctrl/Cmd+P keydown events received within that container. The scope includes a mounted signed player while paused, so pausing does not remove deterrents. Moving focus outside the player restores normal browser shortcuts.
- Input, textarea, select, editable and textbox targets are exempt. Alt/Shift combinations and unrelated keys are untouched. There are no document-wide save/print listeners, focus traps, print-dialog loops or overlays blocking player controls.
- Context-menu events received on the protected player surface are canceled. No page-wide context-menu restriction is installed.
- The native fallback uses controlsList="nodownload" as a browser hint. It already has custom controls with no download action. Picture-in-picture and fullscreen remain available.
- Existing signed URL queries, player.js origin/source validation, logo overlay and progress callbacks remain in place. No backend, credentials, database, purchases, quizzes or media files were changed.

## Audited boundaries

The backend checks lesson access before issuing signed Bunny embeds. BunnyStreamService signs each video URL with an expiry server-side; the frontend does not receive the signing key. Enforcement also depends on the library's remote embed/CDN token settings, which were not independently reverified during this UI change.

Bunny's player is a cross-origin iframe. Its keyboard and context-menu events do **not** bubble to the React parent. These handlers therefore cannot suppress save/print or right-click inside Bunny's own document. No unsupported Bunny URL parameters, sandbox restrictions or transparent interception layer were added. Any additional Bunny download menu must be controlled in the provider's player settings; remote settings were not changed here.

Browser menus, reserved shortcuts, OS screenshots, OBS, external recorders, developer tools, network extraction and cameras remain outside these controls. Firefox Shift+right-click and mobile long-press behavior may bypass normal context-menu handling. Native fullscreen and picture-in-picture can render media separately from the page: the React logo overlay is not embedded in video frames and may be absent there, particularly PiP. Existing container fullscreen keeps the overlay where supported.

controlsList has limited browser support and is only a UI hint, never an authorization boundary. References: https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/controlsList and https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy .

## Verification on 20 November 2026

- Five focused Node/React harness tests passed: signed query preservation, existing logo and PiP permissions, container fullscreen, mobile viewport fallback/Escape cleanup, trusted progress messages, scoped save/print and context-menu prevention, editable exemptions and untouched unrelated keys.
- TypeScript typecheck passed. Targeted ESLint passed.
- Chrome: the running local application loaded successfully. This was a page smoke check, **not** authenticated video playback or a native shortcut/fullscreen test.
- Edge, Safari, Firefox, Android and iOS: no compatible browser/device connection was available; real-device behavior is **unverified**. The mobile fallback test above is a simulated component test, not an iPhone/Safari test.
- The broader frontend suite has five failures outside this change: three cart coupon tests lack an isGstMarket mock; two suggestion tests lack a useAuthStore mock. Those files were left unchanged.

## Remaining browser acceptance checks

In each target browser with an authorized paid test account, open an unlocked video without changing entitlements. Focus the outer player container and try Ctrl/Cmd+S/P; check that cancelable events do not open Save/Print. Move focus outside and confirm those actions work normally. Tab through controls; confirm Escape, arrows, captions, pause, resume, fullscreen and PiP work. Right-click the parent surface and then the Bunny iframe separately; expect the iframe to retain provider/browser behavior. On phones, verify orientation changes, long-press, fullscreen, overlay positioning and exit/scroll restoration. Do not mark a browser as passed without running these checks.

## Running locally

The current session starts the frontend at http://127.0.0.1:3210 with a process-only API override to http://127.0.0.1:4000. Both frontend and the backend /courses endpoint returned HTTP 200. No .env values were changed.


## Scrolling identity canvas (20 November 2026)

The existing crown remains. `use-protected-video-watermark.tsx` installs a canvas directly inside the same container used for fullscreen, for both Bunny and protected native playback. The dependency-free `attachVideoWatermark` adapter accepts `{ identity: { id }, pause, onBlocked }` and returns `canPlay`, `recover`, and `destroy`. React uses synchronous layout-effect cleanup to avoid restoring a wrapper during a normal unmount.

The canvas draws the account's public ID (or internal ID fallback) and a live UTC timestamp. The email is intentionally not drawn, so screenshots and recordings do not expose it. The complete text block scrolls slowly from right to left using requestAnimationFrame, independently of the video's play/pause state, at 35% opacity. Its complete bounds stay within a 10% inset throughout each pass. At the left boundary it restarts fully inside the right boundary in the same draw operation, without an intentional blank frame or a fade-out. Large identity strings are scaled to fit. The redraw clears only the previous text bounds, rather than repainting a full 4K bitmap every frame. Browser frame scheduling can be throttled or suspended, so this is not a guarantee of millisecond execution or screenshot prevention. Device-pixel-ratio scaling is capped at a 3840 × 2160 backing bitmap.

Mutation observers watch the canvas, wrapper, its original parent and ancestor visibility attributes. Deleting/hiding/changing the canvas bitmap or owned styles, removing the wrapper, or changing its inline sizing pauses playback, restores the canvas and blacks out its background. Recovery requires an explicit Resume click. ResizeObserver and fullscreen/viewport listeners handle legitimate layout resizing without treating it as tampering. A one-second heartbeat catches some computed-style changes that do not generate a relevant DOM mutation; detection is therefore not universally immediate. Canvas mutation repair disconnects the observer during its own DOM writes to avoid feedback loops.

Hidden tabs pause playback via visibilitychange. Window blur pauses after focus settles only if the document no longer has focus, avoiding a pause merely from clicking into Bunny's iframe. Playback is not automatically resumed when the page returns. Bunny is paused via trusted-origin player.js messaging; this is asynchronous and depends on the provider. Native video uses pause(). While blocked, trusted Bunny timeupdate events do not grant progress.

This is tamper-resistant only in the everyday sense, **not tamper-proof, DRM, or recording prevention**. DevTools can disable JavaScript/observers, forge the client-side profile or clock, or extract already-delivered media. Editing a global stylesheet/ancestor layout cannot always be distinguished from legitimate responsive changes. Removing an ancestor may leave no mounted parent into which a wrapper can safely be restored. Native video fullscreen and picture-in-picture can omit DOM overlays. Do not promise that these mechanisms stop OBS, OS recording shortcuts or an external camera. The code does not upload, log or transmit the ID; it draws it locally for the viewer.

Focused automated checks cover geometry on phone/desktop/4K sizes, fully visible scroll-loop boundaries, scrolling over paused video and timestamp redraw, canvas deletion/hiding/bitmap resizing, wrapper reinsertion/inline sizing, normal resizing, tab hiding, focus changes, explicit recovery, cleanup and trusted Bunny progress gating. These tests simulate DOM/player behavior and do not establish native browser or real Bunny playback compatibility.
