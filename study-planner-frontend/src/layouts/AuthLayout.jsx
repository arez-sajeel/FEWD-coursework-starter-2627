import { useRef } from "react";
import { Outlet } from "react-router";
import { Brand } from "../components/Brand";
import { SkipLink } from "../components/SkipLink";
import { ThemeToggle } from "../components/ThemeToggle";
import { useFocusHeadingOnNavigate } from "../hooks/useFocusHeadingOnNavigate";
import styles from "./AuthLayout.module.css";

// A single centred card for the pages shown without the app shell: login, register, 404.
export function AuthLayout() {
  const mainRef = useRef(null);
  useFocusHeadingOnNavigate(mainRef);

  return (
    <div className={styles.page}>
      <SkipLink />
      <header className={styles.header}>
        <Brand />
        <ThemeToggle compact />
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        <div className={styles.card}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
