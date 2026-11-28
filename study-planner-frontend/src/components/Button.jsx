import { Link } from "react-router";
import { Icon } from "./Icon";
import styles from "./Button.module.css";

const classesFor = ({ variant, block, className }) =>
  [styles.button, styles[variant], block ? styles.block : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

// variant: "primary" | "secondary" | "ghost" | "danger". While `loading`, the button is disabled,
// shows a spinner instead of its icon and is marked aria-busy.
export function Button({
  variant = "primary",
  type = "button",
  icon,
  loading = false,
  block = false,
  disabled = false,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={classesFor({ variant, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        icon && <Icon name={icon} size={18} />
      )}
      <span>{children}</span>
    </button>
  );
}

// A router link that looks like a button, for navigation actions.
export function ButtonLink({ variant = "primary", icon, block = false, className, children, ...props }) {
  return (
    <Link className={classesFor({ variant, block, className })} {...props}>
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
    </Link>
  );
}
