# Canton Briefing social agent

## Requested outcome
Turn published Signal Feed content into platform-specific LinkedIn, X, Facebook and Telegram posts: up to four article signals every fifteen minutes and one six-headline briefing per hour. Rotate user-supplied images and preserve factual reporting and original-source attribution. The social sender reuses already-written feed headlines rather than making extra AI calls.

Post header: `Canton Briefing >> Nov 26, 2026 · 2:42 AM EST` (each post uses its actual timestamp).

## Prepared
The provider-independent post formatter reuses the site's Eastern timestamp format. Eight supplied images and two videos are saved as CDN asset pointers in the shared social media catalog. The image selector rotates deterministically across all eight images with a persisted delivery sequence. The MOV original is retained beside an H.264 MP4 delivery copy. Videos are stored separately pending channel support verification. Artwork is illustrative and must not be described as photography of a reported event. Telegram is active; X delivery is verified in preview and needs publishing to activate on the existing live schedule.

## Prerequisites
- AI: user selected built-in Lovable AI instead of Grok; implement and verify the default Gateway model in the publishing processor. No xAI key is needed. Lovable AI usage draws from workspace credits.
- LinkedIn: publish to Bryan Feinberg's profile and the Infiniti Markets company Page; verify each destination's publishing scopes. No account is currently linked.
- X: publishing uses the securely saved `X_CONSUMER_KEY`, `X_CONSUMER_SECRET`, `X_ACCESS_TOKEN`, and `X_ACCESS_TOKEN_SECRET` through OAuth 1.0a; the read-only built-in connector is not used. The supplied credentials authorize @infinitimarkets, confirmed by the user as the destination. Every run verifies that account before publishing.
- Facebook: choose a Page and establish publishing-capable authorization. The supplied share-video URL is a reference, not proof of permission to publish; ask for a screenshot or uploaded clip to inspect its design.
- Telegram: connected and actively publishing to @infinitimarkets. This request requires send-only behavior, not a receiving webhook.
- Cadence: up to four new article signals every fifteen minutes, plus one six-headline Canton Briefings thread/post per hour. Destinations are recorded in project memory; Facebook's share URL still requires a resolvable publishing Page identity and permissions.
- Media: supplied assets are saved and image rotation is prepared; actual attachment delivery and video support still require connected-channel verification. The Facebook share-video example has not been visually inspected.

## Implementation after prerequisites
Private owner-controlled destination settings, image library, preview, posting schedule, pause/resume and delivery history. Completed feed articles enqueue durable per-article/per-destination deliveries with a unique key. A bounded single-flight processor drafts platform-specific copy, validates content and length, rotates approved images and records platform post IDs. Use actual feed article URLs on canton.w3ai.io and retain original-source links. Ambiguous delivery outcomes must be reconciled before retrying to prevent duplicate public posts.

Wake on enqueue; arm retries only while work remains. Respect provider rate limits, bounded backoff and persistent credit/permission pause states at every entry point. Do not retry provider denials or refusals. Confirm actual delivery and read-back on each connected channel before claiming automatic publishing works. Keep publishing disabled until destinations and cadence are explicitly selected.

## X delivery
Every new signal and hourly briefing includes at least three relevant hashtags: #InfinitiMarkets, #CantonNetwork and a topic selected from its headline/summary (for example #BlockchainSecurity or #Tokenization). Each X thread reply has its own hashtags; the formatter reserves their full length before shortening headlines.
The existing `social-publish` job runs every fifteen minutes (96 runs per day), posting up to four new non-GitHub articles per connected destination and one hourly briefing. X uploads the same rotating JPG/WebP artwork using `/2/media/upload` and creates posts using `/2/tweets`. Individual posts retain the Canton Signals label, Eastern timestamp and Canton article URL within 280 weighted characters. Hourly Canton Briefings use a reply thread so all six headlines and their article links fit, with artwork on the first post. The authorized account is checked before uploading or posting. Delivery IDs are recorded in `social_posts`; 401/403 pause the channel, 429 stops its current batch, and uncertain/partially delivered threads are not automatically retried. Telegram behavior is otherwise unchanged.

Verified 26 Nov 2026: the preview callback sent four real article posts and one six-post hourly thread to @infinitimarkets. Four article posts read back successfully with images. Fourteen targeted tests pass. Publishing the app is still required for recurring X delivery from the live schedule.