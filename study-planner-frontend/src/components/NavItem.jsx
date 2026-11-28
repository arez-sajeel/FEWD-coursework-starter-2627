import { NavLink } from "react-router";
import { Icon } from "./Icon";
import styles from "./NavItem.module.css";

// NavLink adds aria-current="page" to the link for the current route, which screen
// readers announce ("current page") and which the active style is based on.
export function NavItem({ to, label, icon }) {
  return (
    <NavLink to={to} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}>
      <span className={styles.iconWrap}>
        <Icon name={icon} size={20} />
      </span>
      <span className={styles.label}>{label}</span>
    </NavLink>
  );
}
