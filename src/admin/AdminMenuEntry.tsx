import { ADMIN_HOME } from "./pages";
import { useAdminAccess } from "./use-admin-access";
import { ADMIN_ICON } from "@/components/dashboard/nav";

/** "Admin" in the website menu, for signed-in administrators only. A full page load, so visitor tracking stays outside. */
export function AdminMenuEntry() {
  if (useAdminAccess().status !== "admin") return null;
  return (
    <section className="site-drawer-group" aria-label="Admin">
      <h2 className="site-drawer-head">Admin</h2>
      <a href={ADMIN_HOME}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ADMIN_ICON }} />
        <span>Admin</span>
      </a>
    </section>
  );
}
