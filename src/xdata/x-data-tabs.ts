import { z } from "zod";

export const X_DATA_TABS = [{ slug: "posts", label: "Posts" }, { slug: "video", label: "Video" }] as const;
export type XDataTab = (typeof X_DATA_TABS)[number]["slug"];
export const xDataSearchSchema = z.object({ tab: z.string().optional() });
/** Unknown or absent values open Posts, the default view. */
export function xDataTabFromSlug(value?: string): XDataTab {
  return X_DATA_TABS.find((t) => t.slug === value?.toLowerCase())?.slug ?? "posts";
}
