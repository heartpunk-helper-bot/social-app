# Quoted video fullscreen regression

This is a logged-out browser reproducer for [#12676](https://github.com/bluesky-social/social-app/issues/12676) and [#12816](https://github.com/bluesky-social/social-app/pull/12816). It uses one publicly posted Bluesky quote with a video, plus synthetic feed filler so the quoted player is well below the top. It does not use an account or private recording. Video bytes are not included; the test requires network access to public Bluesky APIs and the video CDN.

## Setup

1. In a clean checkout of bluesky-social/social-app, check out `9d1a840c3c3849df9652565e729e8bd530c65a02`.
2. Install the app dependencies with `pnpm install --frozen-lockfile` using the checkout’s Node/pnpm requirements. Generate translation catalogs with `pnpm exec lingui compile`. Start `CI=1 pnpm exec expo start --web --localhost --port 19009`.
3. In this evidence directory, run `npm ci` and `npx playwright install chromium` (Linux may also need the normal Playwright system dependencies). The run targets localhost unless `BSKY_BASE_URL` is set.

## Regression

On the **unmodified** checkout run:

```sh
FORCE_EARLY_OBSERVER=1 EXPECT=broken node reproduce.cjs
```

The test clicks Chrome’s fullscreen button and lets Chrome actually enter fullscreen and move document scroll. After the native fullscreen promise fulfills, the harness advances a near-screen callback only if the target is outside the observer margin at that moment. This pins down a scheduling race; it does not mock fullscreen or scroll. The old player becomes detached, even though the quote and outer row remain attached, and the feed stays at its top.

Stop Expo, run `git apply /path/to/this/directory/fullscreen.patch` in the app checkout, and restart Expo. Then run:

```sh
FORCE_EARLY_OBSERVER=1 EXPECT=fixed node reproduce.cjs
EXPECT=fixed REPEAT=1 node reproduce.cjs
```

The early callback no longer unmounts the player (on the tested patched run its observer was already disconnected). The player remains fullscreen until explicit native exit, restores original feed position, and the original player survives. The second command omits accelerated callback delivery and checks a second enter/exit as well. Set `SHOTS=path-prefix` to save the before-click, after-entry and after-exit screenshots. Add `BROWSER=firefox` or `BROWSER=webkit` for smoke testing without the Chromium-specific callback injection; browser installation and support for the public video format are required.

The fixture contains the public quoted post from https://bsky.app/profile/iskamag.com/post/3n5bfhr2igk2c; the script generates all 30 filler rows and intercepts only the anonymous author-feed response. The test logs browser version, scroll positions, fullscreen state, player and row attachment, and callback ordering.
