import { useId } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { SORT_OPTIONS, setHideCompleted } from "../utils/taskFilters";
import { MAX_QUERY_LENGTH } from "../utils/taskQuery";
import styles from "./TaskToolbar.module.css";

// The controls above the task list that are always visible: search, the Filters button that
// opens the filter panel on smaller screens (with a count of active filters), sort, and
// whether completed tasks are shown.
export function TaskToolbar({
  criteria,
  onSearch,
  onChange,
  searchRef,
  filterCount,
  filtersOpen,
  onToggleFilters,
  panelId,
}) {
  const searchId = useId();
  const sortId = useId();

  return (
    <div className={styles.toolbar}>
      <div className={styles.search} role="search">
        <label htmlFor={searchId} className="visually-hidden">
          Search tasks
        </label>
        <Icon name="search" size={18} className={styles.searchIcon} />
        <input
          id={searchId}
          ref={searchRef}
          type="search"
          className={styles.searchInput}
          value={criteria.q}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search tasks"
          maxLength={MAX_QUERY_LENGTH}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-keyshortcuts="/"
        />
        {criteria.q === "" && (
          <kbd className={styles.shortcut} aria-hidden="true">
            /
          </kbd>
        )}
      </div>

      <div className={styles.options}>
        <Button
          variant="secondary"
          icon="filter"
          className={styles.filterToggle}
          aria-expanded={filtersOpen}
          aria-controls={panelId}
          onClick={onToggleFilters}
        >
          Filters
          {filterCount > 0 && (
            <>
              {" "}
              <span className={styles.badge}>{filterCount}</span>{" "}
              <span className="visually-hidden">active</span>
            </>
          )}
        </Button>

        <div className={styles.sort}>
          <label htmlFor={sortId} className={styles.sortLabel}>
            Sort by
          </label>
          <select
            id={sortId}
            className={styles.select}
            value={criteria.sort}
            onChange={(event) => onChange({ ...criteria, sort: event.target.value })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={criteria.hideCompleted}
            onChange={(event) => onChange(setHideCompleted(criteria, event.target.checked))}
          />
          Hide completed
        </label>
      </div>
    </div>
  );
}
