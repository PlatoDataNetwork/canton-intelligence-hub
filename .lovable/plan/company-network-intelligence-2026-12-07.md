# Company Network Intelligence

## What you will get

- A new **Company Intelligence** Terminal page linking Registry companies to consented website visits, acquisition sources and on-site actions.
- A private activity table showing company, confidence, first/last visit, pages, downloads, outbound clicks and referring sources; no individual visitor profiles.
- An interactive network map combining visit activity with existing Registry and GitHub snapshots. A golden-angle/Fibonacci layout supplies the requested universal-mathematics visual, explicitly labelled as layout rather than evidence or scoring.
- An admin-only company IP registry for verified CIDR ranges, source notes, verification dates and active/disabled status. No company network ranges will be invented from website hosting addresses.

## Collection and attribution

- A small first-party collector records page views and meaningful actions only after analytics consent, using a random tab-session identifier in sessionStorage rather than a cookie.
- The server derives the visitor IP from the request, immediately hashes it with a server-held salt, retains only IPv4 `/24` or IPv6 `/48` network prefixes, and discards the full address.
- Verified CIDR matches are labelled **Verified network**. RIPE public WHOIS organization data may provide a lower-confidence **Organization hint** after consent; only derived organization/ASN/network fields are retained. Unmatched traffic remains **Unattributed**.
- Referrer, UTM source, path and event type explain how each company session arrived and what it did. Full URLs, form values, raw user agents and precise locations are excluded.

## Governance and security

- Role-based admin access protects all visit events, network observations and company CIDR records. Public visitors can submit narrowly validated, rate-limited analytics events but cannot read anything back.
- Thirty-day event retention, automatic expiry, admin-only exports and a visible governance panel document what is stored and why.
- The first permanent administrator grant waits for your nominated sign-in email. Until then, signed-out visitors see an access notice and no analytics records.

## Verification

- Unit-test IP truncation, salted hashing, CIDR matching, confidence labels, acquisition normalization and golden-angle positioning.
- Verify signed-out denial, admin readback, company matching, event activity, Registry/GitHub joins, CIDR management and mobile/desktop layouts in the preview.
- Keep the existing public analytics, Registry, GitHub and Signals behavior unchanged.
