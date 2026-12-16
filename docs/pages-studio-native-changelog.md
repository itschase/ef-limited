# Native member Changelog in Pages Studio

Pages Studio opens the real Changelog content instead of a sample collection. **Public visitor** displays the native sign-in gate and makes no Changelog request. **Signed-in member** enables the native feed only if the current authenticated session is valid. The preview and live page use separate query caches; preview cache keys also include the member identity.

- The same release cards, headings, Refresh, Retry, loading and empty views are used in the live route and the native canvas.
- Compare uses the selected publication's or saved draft's existing introduction while the signed-in feed still displays the current release notes. The private saved preview opens in its own tab, with no session or draft data in its URL.
- Studio does not display operational admin controls or change any releases. Use the existing **Manage Release Notes** screen to work on the feed. Studio links remain read only.
- Run `docs/ideas153/changelog-native-studio.cjs` to exercise the real route and native frame with loopback fixture sessions and release data. It does not authenticate with Discord or publish any changes.
