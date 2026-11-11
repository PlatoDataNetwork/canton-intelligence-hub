/* Brand and config for the FICTIONAL non-issuer example: a catalogue brand with no security.
   It exists so the template's second variant is tested on a fixture, not only on a real company.
   Everything it does not change, it inherits from the Example Lithium fixture, so the campaign side
   is maintained in one place. */
import type { Config } from "@/dash/company";

import base from "../example/dashboard.config";

const config: Config = {
  ...base,
  key: "wax",
  company: {
    name: "Wax & Wire",
    legal: "Wax & Wire Recordings LLC",
    // A non-issuer still needs a short id: it labels the header and the UTM campaign ids.
    ticker: "WAX",
    exchange: "",
    issuer: false,
    site: "example-brand.com",
    tagline: "A fictional catalogue brand, for the dashboard template.",
  },
  title: "Wax & Wire brand dashboard",
  description:
    "Template preview: the non-issuer variant, for a fictional catalogue brand with no listed security.",
  mark: ["W", "&", "W"],
  // No security, so nothing to point at. The Intelligence view reads none of this for a non-issuer;
  // empty ids say that plainly rather than leaving the example's series dangling here.
  market: {
    main: "",
    benchmark: { id: "", label: "", name: "" },
    extras: [],
    since: { date: "1994-03-01", label: "Since the first release" },
  },
  hero: {
    ...base.hero,
    eyebrow: "Catalogue at a glance · example figures",
    tiles: [
      { z: "cat", sym: "48", name: "Titles", q: "48", u: "released" },
      { z: "yrs", sym: "31", name: "Catalogue age", q: "31", u: "years" },
      { z: "ch", sym: "5", name: "Channels", q: "5", u: "owned" },
    ],
    figures: [
      { v: "412M", l: "Catalogue streams, example" },
      { v: "1 in 3", l: "Streams from one title, example" },
      { v: "4.2", l: "Releases per title, example" },
      { v: "1994", l: "Oldest charting title, example" },
    ],
    note: "Example figures for a fictional brand. Nothing here describes a real catalogue.",
  },
};

export default config;
