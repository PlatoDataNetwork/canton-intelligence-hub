/**
 * The view or campaign tab with this label. Not getByRole over the whole page: Testing Library computes
 * the accessible role of every node, which on a full dashboard took 13 s under a loaded test run and timed
 * out at 30 s on MVIS. Tabs are few and carry role="tab", so a direct query is exact and cheap.
 */
export function tab(container: Element, label: string | RegExp): HTMLElement {
  const all = [...container.querySelectorAll<HTMLElement>('[role="tab"]')];
  const hit = all.find((t) =>
    typeof label === "string" ? t.textContent?.trim() === label : label.test(t.textContent ?? ""),
  );
  if (!hit)
    throw new Error(
      `No tab "${String(label)}" among: ${all.map((t) => t.textContent?.trim()).join(", ")}`,
    );
  return hit;
}
