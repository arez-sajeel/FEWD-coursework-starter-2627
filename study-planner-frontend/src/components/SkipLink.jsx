import styles from "./SkipLink.module.css";

// The first focusable element on every page: lets keyboard users jump past the
// navigation. It moves focus itself rather than following "#main", so the URL stays clean.
export function SkipLink({ targetId = "main" }) {
  const handleClick = (event) => {
    const target = document.getElementById(targetId);
    if (!target) return;
    event.preventDefault();
    target.focus();
    target.scrollIntoView();
  };

  return (
    <a href={`#${targetId}`} className={styles.skipLink} onClick={handleClick}>
      Skip to main content
    </a>
  );
}
