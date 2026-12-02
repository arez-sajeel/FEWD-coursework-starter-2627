import { NavLink } from "react-router";
import { Icon } from "./Icon";
import styles from "./NavItem.module.css";

// NavLink adds aria-current="page" to the link for the current route, which screen
// readers announce ("current page") and which the active style is based on.
// `search` is an optional query string to carry along (e.g. the task filters).
export function NavItem({ to, search = "", label, icon }) {
  return (
    <NavLink to={{ pathname: to, search }} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}>
      <span className={styles.iconWrap}>
        <Icon name={icon} size={20} />
      </span>
      <span className={styles.label}>{label}</span>
    </NavLink>
  );
}
