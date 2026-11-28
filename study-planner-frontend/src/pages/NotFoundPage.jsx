import { useEffect } from "react";
import { ButtonLink } from "../components/Button";
import { Icon } from "../components/Icon";
import { useAuth } from "../hooks/useAuth";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    document.title = "Page not found · Study Planner";
  }, []);

  return (
    <div className={styles.notFound}>
      <span className={styles.iconWrap}>
        <Icon name="compass" size={26} />
      </span>
      <h1 tabIndex={-1} className={styles.title}>
        Page not found
      </h1>
      <p className={styles.text}>
        The page you were looking for does not exist or has moved. Check the address, or head back.
      </p>
      {isAuthenticated ? (
        <ButtonLink to="/dashboard" block>
          Go to your dashboard
        </ButtonLink>
      ) : (
        <ButtonLink to="/login" block>
          Go to log in
        </ButtonLink>
      )}
    </div>
  );
}
