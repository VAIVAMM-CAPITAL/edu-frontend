Phantom King Bunny player watermark
==================================

The shared `BunnyEmbedPlayer` displays the existing transparent
`public/brand/phantom-king-crown.png` in the upper-right corner at 25% opacity.
Its size and spacing adapt to the player width; it ignores pointer events.
Both the lesson watch page and `SecureVideoPlayer` reuse this component.

Fullscreen uses the surrounding player container so the logo stays visible.
The top-left Fullscreen button enters/exits native container fullscreen where
supported, with an expanded in-page fallback otherwise. The iframe is not
allowed to fullscreen separately. Signed token/expiry parameters, media events,
resume position and picture-in-picture permission are preserved. Mobile embeds
use `playsinline=true` to avoid automatic native-video fullscreen.

Bunny library-level branding was not changed: the configured Stream library key
cannot access library branding settings (HTTP 401), and the dashboard requires
login. This is an application overlay, so standalone Bunny embeds outside this
application do not receive it. No video files, database records, security
settings, credentials, uploads or encoding jobs were changed.

Limitations
-----------

- Native video picture-in-picture and remote casting show the video pixels,
  not this HTML overlay. A burned-in watermark would require a separately
  approved encoding change. Document Picture-in-Picture is not implemented.
- Browsers without container Fullscreen API support use an expanded page view,
  which may retain the browser's own chrome.
- Manual desktop, physical mobile, native fullscreen and picture-in-picture
  playback checks remain pending. Chrome's active-user-change guard prevented
  reliable automated input during this run; no visual results are claimed.

Verification
------------

- Four player regressions pass: signed URL and existing asset preservation,
  container fullscreen transitions, mobile expansion/Escape/scroll restoration,
  and trusted-origin progress-message handling.
- All 17 frontend regression tests, TypeScript, targeted lint and production
  build pass. One older test was aligned with the application's existing
  HTTP-only-cookie authentication; authentication code was not changed.
- Read-only Bunny checks found 41 library videos. A signed inline embed returned
  the full player HTML. The unsigned embed returned a 403 error document,
  despite its outer HTTP status being 200. Token protection remains enforced.

References: https://bunny.net/docs/stream/player-settings
https://developer.mozilla.org/en-US/docs/Web/API/Picture-in-Picture_API
