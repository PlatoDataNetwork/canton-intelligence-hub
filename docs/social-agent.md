# Canton Briefing social agent

## Requested outcome
Turn published Signal Feed content into platform-specific LinkedIn, X, Facebook and Telegram posts every hour. Use built-in Lovable AI for drafting, rotate user-supplied images, preserve factual reporting and original-source attribution.

Post header: `Canton Briefing >> Nov 26, 2026 · 2:42 AM EST` (each post uses its actual timestamp).

## Prepared
The provider-independent post formatter reuses the site's Eastern timestamp format. Eight supplied images and two videos are saved as CDN asset pointers in the shared social media catalog. The image selector rotates deterministically across all eight images; the future publisher must persist its delivery sequence. The MOV original is retained beside an H.264 MP4 delivery copy. Videos are stored separately pending channel support verification. Artwork is illustrative and must not be described as photography of a reported event. No AI calls or posts are made yet; existing feed writers, readers and schedules remain unchanged.

## Prerequisites
- AI: user selected built-in Lovable AI instead of Grok; implement and verify the default Gateway model in the publishing processor. No xAI key is needed. Lovable AI usage draws from workspace credits.
- LinkedIn: publish to Bryan Feinberg's profile and the Infiniti Markets company Page; verify each destination's publishing scopes. No account is currently linked.
- X: the available built-in connection supports public reads, not posting. A publishing-capable authorization path must be chosen and verified before enabling this channel.
- Facebook: choose a Page and establish publishing-capable authorization. The supplied share-video URL is a reference, not proof of permission to publish; ask for a screenshot or uploaded clip to inspect its design.
- Telegram: Bryan's existing connection cannot be linked because the project owner lacks access. The connection owner must grant the project owner **Can use** under **Sharing**. Choose the destination channel and verify the bot can post there. This request requires send-only behavior, not a receiving webhook.
- Cadence: one Canton Briefing every hour per destination. Destinations are recorded in project memory; Facebook's share URL still requires a resolvable publishing Page identity and permissions.
- Media: supplied assets are saved and image rotation is prepared; actual attachment delivery and video support still require connected-channel verification. The Facebook share-video example has not been visually inspected.

## Implementation after prerequisites
Private owner-controlled destination settings, image library, preview, posting schedule, pause/resume and delivery history. Completed feed articles enqueue durable per-article/per-destination deliveries with a unique key. A bounded single-flight processor drafts platform-specific copy, validates content and length, rotates approved images and records platform post IDs. Use actual feed article URLs on canton.w3ai.io and retain original-source links. Ambiguous delivery outcomes must be reconciled before retrying to prevent duplicate public posts.

Wake on enqueue; arm retries only while work remains. Respect provider rate limits, bounded backoff and persistent credit/permission pause states at every entry point. Do not retry provider denials or refusals. Confirm actual delivery and read-back on each connected channel before claiming automatic publishing works. Keep publishing disabled until destinations and cadence are explicitly selected.