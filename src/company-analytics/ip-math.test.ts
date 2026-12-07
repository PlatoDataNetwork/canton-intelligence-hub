import { describe, expect, it } from "vitest";
import { bestVerifiedMatch, cidrContains, isPublicIp, matchRegistryOrganization, networkPrefix, parseIp, validCidr } from "./ip-math";
import { acquisitionLabel, goldenAnglePosition, summarizeCompanies } from "./analytics-math";
import type { AnalyticsEvent } from "./types";

describe("privacy-first IP math", () => {
  it("truncates IPv4 to a /24 network", () => {
    expect(networkPrefix("192.0.2.129")).toBe("192.0.2.0/24");
  });

  it("truncates IPv6 to a canonical /48 network", () => {
    expect(networkPrefix("2001:db8:abcd:12::1")).toBe("2001:db8:abcd::/48");
  });

  it("normalizes IPv4-mapped IPv6 without retaining the full address", () => {
    expect(networkPrefix("::ffff:198.51.100.88")).toBe("198.51.100.0/24");
  });

  it("keeps local, private and documentation addresses away from external lookups", () => {
    expect(isPublicIp("127.0.0.1")).toBe(false);
    expect(isPublicIp("192.168.1.4")).toBe(false);
    expect(isPublicIp("2001:db8::1")).toBe(false);
    expect(isPublicIp("8.8.8.8")).toBe(true);
    expect(isPublicIp("203.0.114.1")).toBe(true);
  });

  it("rejects invalid addresses and network declarations", () => {
    expect(parseIp("999.2.3.4")).toBeNull();
    expect(validCidr("192.0.2.0/33")).toBe(false);
    expect(validCidr("2001:db8::/48")).toBe(true);
  });

  it("matches only addresses inside a company CIDR", () => {
    expect(cidrContains("192.0.2.0/24", "192.0.2.44")).toBe(true);
    expect(cidrContains("192.0.2.0/24", "192.0.3.44")).toBe(false);
  });

  it("uses the most specific verified company network", () => {
    const match = bestVerifiedMatch("192.0.2.44", [
      { company_slug: "broad", cidr: "192.0.0.0/16" },
      { company_slug: "specific", cidr: "192.0.2.0/24" },
    ]);
    expect(match?.company_slug).toBe("specific");
  });
});

describe("conservative company attribution", () => {
  const companies = [{ id: "digital-asset", name: "Digital Asset" }, { id: "canton-signals", name: "Canton Signals" }];
  it("matches a registry legal organization name", () => {
    expect(matchRegistryOrganization("Digital Asset Holdings, LLC", companies)?.id).toBe("digital-asset");
  });
  it("does not guess from unrelated organization text", () => {
    expect(matchRegistryOrganization("Example Residential ISP", companies)).toBeNull();
  });
});

describe("activity and golden-angle layout", () => {
  const event: AnalyticsEvent = {
    id: "1", session_key: "s1", network_prefix: "192.0.2.0/24", event_type: "page_view", path: "/registry", target: null,
    referrer_host: "www.google.com", utm_source: "newsletter", utm_medium: null, utm_campaign: null,
    company_slug: "digital-asset", attribution_confidence: "verified_network", organization: "Digital Asset", asn: 1,
    occurred_at: "2026-12-07T00:00:00Z", expires_at: "2027-01-06T00:00:00Z",
  };
  it("uses UTM source before referrer and direct", () => {
    expect(acquisitionLabel(event)).toBe("newsletter");
    expect(acquisitionLabel({ utm_source: null, referrer_host: "www.google.com" })).toBe("www.google.com");
    expect(acquisitionLabel({ utm_source: null, referrer_host: null })).toBe("Direct");
  });
  it("keeps event totals, sessions and verified confidence in one company summary", () => {
    const rows = summarizeCompanies([event, { ...event, id: "2", event_type: "download" }]);
    expect(rows[0]?.events).toBe(2);
    expect(rows[0]?.pageViews).toBe(1);
    expect(rows[0]?.sessions.size).toBe(1);
    expect(rows[0]?.verified).toBe(true);
  });
  it("offsets one node from the hub and spaces many nodes within the map", () => {
    const single = goldenAnglePosition(0, 1, 800, 500);
    expect(single.x).toBe(400);
    expect(single.y).toBeLessThan(250);
    const positions = Array.from({ length: 40 }, (_, i) => goldenAnglePosition(i, 40, 800, 500));
    expect(positions.every((p) => p.x >= 0 && p.x <= 800 && p.y >= 0 && p.y <= 500)).toBe(true);
    expect(new Set(positions.map((p) => `${p.x},${p.y}`)).size).toBe(40);
  });
});
