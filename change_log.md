# Change log

## Unreleased

- Browser on HowlFrame 0.4.0: coarse `network` no longer allows `fetch`, so on http or https pages the host grants `network:fetch=` for the page's host and effective port only (HowlFrame grants have no scheme). Save, update and delete count as successful only when the response carries a non-empty created `id`, the edited note's `id`, or the deleted note's `id` in `deleted`. Anything else shows the server's non-empty `error` or "Unexpected server response". This matters because 0.4.0 returns nil for missing fields and the browser runtime does not expose HTTP status.
- Support HowlFrame 0.4.0: declare least-privilege per-route capability grants in `app/backend.howl`, update capability-denial E2E tests for fail-closed `HTTP_ROUTE` startup enforcement, pin `scripts/bootstrap.sh` to the `v0.4.0` tag commit (`9961a3c0cfef9445bebf3c424b7d1706c90f41af`), and require HowlFrame 0.4.x.
- Register canonical HowlProject placement and check it in CI.


## Browser workflow repair

- Select the JavaScript build target explicitly for the HowlFrame frontend and grant browser API requests the host's network capability.
- Encode API JSON structurally so quotes, backslashes and newlines round-trip; update textarea live values when creating and editing.
- Escape stored note HTML and read edit content from rendered text instead of embedding it in an inline JavaScript handler.
- Treat search input as a literal substring, including unmatched brackets and regular-expression punctuation.
- Add accessible field names and status announcements, focus the editor, close it with Escape with Tab/Shift+Tab contained in the dialog, and wrap long note text on mobile.
- Keep API/store identifiers in escaped data attributes, with constant action handlers; test adversarial identifiers remain inert.
- Advertise the fixed bytecode port accurately even if `PORT` is set.
- Add a Chromium regression test for literal CRUD/search, inert stored HTML, keyboard actions, mobile layout, validation and offline recovery.

- Bootstrap fallback now fetches verified immutable HowlFrame revision `7631ce5d4008534ef681f35c3436922507d3f441` rather than the incompatible older release tag. CI runs the real Chromium regressions and preserves their evidence using the locally verified Go toolchain.

- Replace database/filesystem capability tests that made no assertions with real GET and POST denial checks: HTTP 500, exact structured `CAPABILITY_DENIED`/`STORE_OPEN` diagnostic, unchanged persistent store and server survival. Tighten network denial assertions. An isolated grant-leak fault experiment passes the old tests and fails both corrected tests; the actual runtime passes the corrected suite.

- Make the verified source pin the default even when an unrelated HowlFrame is installed on `PATH`. Only explicit `HOWLFRAME_BIN` or `HOWLFRAME_ROOT` overrides replace it, with the binary taking precedence. Version metadata alone cannot prove the required browser/backend contracts.
