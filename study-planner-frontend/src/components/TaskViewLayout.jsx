import { useId, useMemo } from "react";
import { FilterChips } from "./FilterChips";
import { TaskFilters } from "./TaskFilters";
import { TaskToolbar } from "./TaskToolbar";
import { useFilterPanel } from "../hooks/useFilterPanel";
import { clearFilters, countPanelFilters, filterChips } from "../utils/taskFilters";
import styles from "./TaskViewLayout.module.css";

// The frame shared by the task views: search and options toolbar, the filter panel, the
// active filter chips, a summary line (a status message, so changes are announced) and the
// view's results as `children`. The Filters button opens and closes the panel: above the
// results on smaller screens, as a column beside them on wide ones (see useFilterPanel;
// `view` names whose remembered choice applies).
export function TaskViewLayout({
  view,
  criteria,
  modules,
  today,
  onChange,
  onSearch,
  searchRef,
  summary,
  summaryRef,
  children,
}) {
  const [filtersOpen, toggleFilters] = useFilterPanel(view);
  const filtersId = useId();
  const chips = useMemo(() => filterChips(criteria, today), [criteria, today]);

  return (
    <div className={styles.layout} data-open={filtersOpen}>
      <div className={styles.toolbar}>
        <TaskToolbar
          criteria={criteria}
          onSearch={onSearch}
          onChange={onChange}
          searchRef={searchRef}
          filterCount={countPanelFilters(criteria)}
          filtersOpen={filtersOpen}
          onToggleFilters={toggleFilters}
          panelId={filtersId}
        />
      </div>

      <section id={filtersId} className={styles.filters} data-open={filtersOpen} aria-labelledby={`${filtersId}-title`}>
        <h2 id={`${filtersId}-title`} className={styles.filtersTitle}>
          Filters
        </h2>
        <TaskFilters criteria={criteria} modules={modules} onChange={onChange} />
      </section>

      <div className={styles.results}>
        <FilterChips
          chips={chips}
          onRemove={(chip) => onChange(chip.remove(criteria))}
          onClearAll={() => onChange(clearFilters(criteria))}
          fallbackFocusRef={searchRef}
        />

        <p ref={summaryRef} tabIndex={-1} role="status" className={styles.summary}>
          {summary}
        </p>

        {children}
      </div>
    </div>
  );
}
