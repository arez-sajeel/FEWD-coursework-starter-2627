import { useRef } from "react";
import { Outlet, useLocation } from "react-router";
import { AccountMenu } from "../components/AccountMenu";
import { Brand } from "../components/Brand";
import { CompletionHoursPrompt } from "../components/CompletionHoursPrompt";
import { NavItem } from "../components/NavItem";
import { ReminderCentre } from "../components/ReminderCentre";
import { SkipLink } from "../components/SkipLink";
import { useAuth } from "../hooks/useAuth";
import { useDeadlineNotifications } from "../hooks/useDeadlineNotifications";
import { useFocusHeadingOnNavigate } from "../hooks/useFocusHeadingOnNavigate";
import { useToast } from "../hooks/useToast";
import { parseTaskQuery, toTaskQuery } from "../utils/taskQuery";
import styles from "./AppLayout.module.css";

// The task views share one set of search and filters (see useTaskCriteria), so their links
// carry the current ones: switching from Tasks to Calendar keeps the filtered view.
const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { to: "/tasks", label: "Tasks", icon: "tasks", taskView: true },
  { to: "/calendar", label: "Calendar", icon: "calendar", taskView: true },
  { to: "/board", label: "Board", icon: "board", taskView: true },
];

// Calendar and Board lay tasks out across the page, so they may use a wider content area.
const WIDE_PAGES = ["/calendar", "/board"];

// The shell around every logged-in page. One set of elements serves both layouts:
// mobile-first it is a top bar plus a bottom tab bar; from 900px wide the CSS turns
// the same header into a left sidebar. The reminder bell sits beside the brand in both, and
// deadline notifications are checked here so they work on every page.
export function AppLayout() {
  const { username, logout } = useAuth();
  const toast = useToast();
  const notifications = useDeadlineNotifications();
  const mainRef = useRef(null);
  useFocusHeadingOnNavigate(mainRef);
  // Parsed and written back, so only valid criteria travel and a view's own parameters (the
  // calendar's ?month) stay behind.
  const { pathname, search } = useLocation();
  const taskSearch = toTaskQuery(parseTaskQuery(search)).toString();

  // No navigate() here: once the session is gone, RequireAuth redirects to /login (the
  // same path as an expired session), remembering this page for the next login.
  const handleLogout = () => {
    logout();
    toast.success("You have logged out.");
  };

  return (
    <div className={styles.shell}>
      <SkipLink />
      <header className={styles.sidebar}>
        <div className={styles.topRow}>
          <Brand className={styles.brand} />
          <ReminderCentre notifications={notifications} />
        </div>
        <nav aria-label="Main" className={styles.nav}>
          <ul className={styles.navList}>
            {NAV_ITEMS.map(({ taskView, ...item }) => (
              <li key={item.to}>
                <NavItem {...item} search={taskView && taskSearch ? `?${taskSearch}` : ""} />
              </li>
            ))}
          </ul>
        </nav>
        <AccountMenu username={username} onLogout={handleLogout} />
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        <div className={styles.content} data-wide={WIDE_PAGES.includes(pathname) || undefined}>
          <Outlet />
        </div>
      </main>
      <CompletionHoursPrompt />
    </div>
  );
}
