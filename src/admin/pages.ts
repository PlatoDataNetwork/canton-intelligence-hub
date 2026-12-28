/** The administrator menu. Add a page: create `src/routes/admin.<name>.tsx`, then one line here. */
export const ADMIN_PAGES = [
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/x-data", label: "X Data" },
] as const;

export const ADMIN_HOME = "/admin";
export const isAdminPath = (path: string) => /^\/admin(?:\/|$)/.test(path);
