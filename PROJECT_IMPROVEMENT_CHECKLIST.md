# Project Improvement Checklist

Tracking the UX and delivery audit. An item is complete when the code or documentation change is in place; browser/device verification is recorded separately where needed.

## Offline delivery and PWA

- [x] Add service worker install, activate, and fetch handlers with versioned cache cleanup.
- [x] Use cached app files offline and save successful same-origin GET requests for later use.
- [x] Keep large audio downloads out of initial install so first PWA setup stays lightweight.
- [x] Register the shared PWA worker and manifest from therapy, support, and suite pages opened directly.
- [x] Defer optional PDF and AI downloads across tool pages; preserve clear online requirements for AI/PDF features.
- [x] Show a user-controlled update refresh notice so an update does not interrupt background therapy audio.
- [x] Document that the core suite works offline after setup while cloud AI, CDN PDF export, external links, and feedback submission need internet.
- [x] Provide valid 192px and 512px manifest PNG icons plus a scalable SVG and reference existing files.
- [x] Provide a local-only HTTP server so the current working copy can be tested as a PWA without publishing it.
- [ ] Install this local copy in the user's browser; verify the install icon, offline navigation, app updates, and saved settings.
- [x] Correct offline instructions to explain that service workers need HTTPS or localhost; opening the ZIP's `index.html` directly does not enable the PWA cache.

## Startup performance and experience

- [x] Load PDF export and confetti libraries only when their features are used; load the Google AI SDK only when a configured AI feature is requested.
- [x] Remove the fixed 10-second splash delay; dismiss when the essential interface is ready.

## Audio efficiency

- [x] Remove duplicate `NoiseGenerator` construction from each audio context.
- [x] Evaluate smaller or streaming versions of the large nature-sound audio files; keep original quality and defer downloads until playback to avoid adding lossy variants to therapy audio.

## Developer delivery

- [x] Replace package scripts that refer to unavailable `make` and `my_c_program` commands with working local serve and syntax-check commands.
