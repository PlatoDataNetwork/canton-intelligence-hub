# Canton Briefing social agent

## Requested outcome
Turn published Signal Feed content into platform-specific LinkedIn, X, Facebook and Telegram posts throughout the day. Use Grok for drafting, rotate user-supplied images, preserve factual reporting and original-source attribution.

Post header: `Canton Briefing >> Nov 26, 2026 · 2:42 AM EST` (each post uses its actual timestamp).

## Prepared
The provider-independent post formatter reuses the site's Eastern timestamp format. It does not call AI or publish anything. Existing feed writers, readers and schedules remain unchanged.

## Prerequisites
- Grok: authenticated Lovable Gateway catalog checked; no Grok/xAI model returned. Do not silently substitute another model. Own-account xAI access requires the user's choice and a supported secure connection before implementation.
- LinkedIn: choose member profile or company Page and verify the corresponding publishing scopes. No account is currently linked.
- X: the available built-in connection supports public reads, not posting. A publishing-capable authorization path must be chosen and verified before enabling this channel.
- Facebook: choose a Page and establish publishing-capable authorization. The supplied share-video URL is a reference, not proof of permission to publish; ask for a screenshot or uploaded clip to inspect its design.
- Telegram: Bryan's existing connection cannot be linked because the project owner lacks access. The connection owner must grant the project owner **Can use** under **Sharing**. Choose the destination channel and verify the bot can post there. This request requires send-only behavior, not a receiving webhook.
- Cadence: awaiting the requested frequency and destinations; do not infer an unlimited posting rate.
- Media: awaiting supplied assets; do not invent or reuse unrelated imagery.

## Implementation after prerequisites
Private owner-controlled destination settings, image library, preview, posting schedule, pause/resume and delivery history. Completed feed articles enqueue durable per-article/per-destination deliveries with a unique key. A bounded single-flight processor drafts platform-specific copy, validates content and length, rotates approved images and records platform post IDs. Use actual feed article URLs on canton.w3ai.io and retain original-source links. Ambiguous delivery outcomes must be reconciled before retrying to prevent duplicate public posts.

Wake on enqueue; arm retries only while work remains. Respect provider rate limits, bounded backoff and persistent credit/permission pause states at every entry point. Do not retry provider denials or refusals. Confirm actual delivery and read-back on each connected channel before claiming automatic publishing works. Keep publishing disabled until destinations and cadence are explicitly selected.