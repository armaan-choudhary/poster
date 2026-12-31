# Poster

React with esbuild, a Vercel Node function and Supabase Postgres plus private Storage.

## Local development

Use Node 24 or newer. Run `npm install`, then `npm run dev`. Open http://127.0.0.1:3000. The local server uses local.db independently of Supabase. Restart after source changes. Run `npm test` for the API tests.

## Vercel deployment

1. Create a free Supabase project and execute schema.sql once in its SQL editor.
2. Import this directory into Vercel with the Other framework preset. vercel.json configures npm run build and the public output directory.
3. Set SUPABASE_URL to the project URL without a trailing slash and SUPABASE_SERVICE_ROLE_KEY to the server-only service_role key in Vercel. Never include that key in browser code. Deploy after setting both variables.
4. Create a wall, save the secret owner link, and open the guest link in a separate private window. Send each memory type, refresh as owner and verify playback, movement after reload, both PNG downloads, locking and deletion.

## Limits

Handles are first come, first served. Optional Instagram verification and single-use recovery codes are available. The owner link grants full control. The browser remembers it until forgotten or site data is cleared. Only share the guest link.

Up to 100 memories per wall, checked at submission time. A database trigger enforces the limit for concurrent inserts. Voice recording stops after 12 seconds. Private media links expire after an hour. Refresh to renew them. PNG exports use static voice illustrations and the full poster arranges all cards into a grid.

Before opening registration widely, review request limits and monitor database, storage and bandwidth usage. Anonymous creation can exhaust free allowances. No automatic migration of legacy SQLite walls is included.

## Expanded wall update

Restart the local process with npm run dev after changing server code. Existing local.db walls keep their owner links and do not need a database migration. For an existing Supabase database, run upgrade.sql once before deploying this version. New projects only need schema.sql.

Share & invite → Invite opens the guest form link and QR code, including in the owner's own browser. Share & invite → Guest form controls submissions (open/closed) and guest copy/rules. The optional public gallery lives under Share & invite → Public gallery and uses a separate view link. Enable it there, then open individual memories from your wall or Memories to select Show publicly. The selection persists when the gallery is disabled. Previously issued media URLs may work for up to one hour. Replace owner link revokes the previous owner credential immediately for future API calls.

Layout is saved as one document per wall. Concurrent editing on multiple devices is last-write-wins. Studio edits are temporary until exported. Replay plays saved audio inside the app shell, opens a recap project in Studio, and exports 720×1280 video in a supported browser. Pixelify Sans loads from Google Fonts with a monospace fallback.

## Accountless access

Settings → Access & security → Recovery code generates a single-use backup. Store it privately away from your owner link. The home page recovery form issues a new owner link and invalidates the old one. No recovery is possible if you lose both. The local browser stores your owner key and pending wallpaper or layout edits. Failed edits retry from the sidebar status action or on the next owner refresh. Forget access removes local drafts.

The API limits creation to six walls per address per hour, guest posting to twelve attempts per address per wall per ten minutes, and recovery and verification to six attempts per address per fifteen minutes. It stores hashed request buckets. These controls do not eliminate spam.

Instagram verification is optional (Settings → Instagram). It stays off until IG_ACCOUNT_ID, IG_USERNAME, IG_APP_SECRET, IG_WEBHOOK_TOKEN, IG_ACCESS_TOKEN and IG_GRAPH_VERSION are available server-side. A Meta messaging integration must deliver signed messages to /api/instagram and allow the sender profile lookup. Owners send a ten-minute challenge from their claimed handle to the connected professional account. The badge lasts thirty days. This does not grant access to a wall or verify guests.

In Audio (sidebar footer), choose a procedural loop or select your own audio file for Replay. Preset loops are remembered; local audio is session-only and applies to Replay and Replay video exports. Studio carousel video exports support built-in presets only. Export runs in real time. Keep the page visible until recording finishes. Use MP4 or WebM depending on browser encoding support.

## Studio customisation

Studio uses a shared, additive appearance schema (`schemaVersion: 2`) in `src/lib/studioAppearance.mjs` rendered through the single `renderSlide` code path in `src/lib/postRender.js`. All legacy v1 drafts, templates, and `.poster.json` imports remain readable and migrate automatically with unknown fields preserved.

Key capabilities include alpha-aware colours and custom linear/radial/conic gradients with a local saved-gradient library; editable shadows, full canvas blend modes, and generic borders (`solid`, `double`, `dashed`, `dotted`, `sketch`); customisable photo frames (colour, thickness, style, film accent) and freehand border drawing saved as normalised vector strokes; custom text font URL registration, gradient text fills, independent box styling, and decorations; expanded photo adjustments (hue, tint, duotone, blur, sharpen, filter mix), fit modes (`cover`, `contain`, `stretch`, `tile`), per-corner radii, and extra masks; configurable textures, film overlays, and backdrop transforms; enhanced scraps, sticker tint/outline, editable vector `drawing` layers, cross-slide threads with sag and arrowheads, and dedicated cassette and QR style panels; full-fidelity vibes and snapshots; custom canvas heights (`360–2880px` at `1080px` width); transparent PNG export, JPEG/WebP quality control, custom filenames, print-sheet/PDF options, and video transition/timing settings.
