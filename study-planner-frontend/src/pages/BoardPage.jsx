import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";

export function BoardPage() {
  return (
    <>
      <PageHeading title="Board" description="Track tasks by status at a glance." />
      <EmptyState icon="board" title="Your board will appear here">
        <p>Columns for not started, underway and completed tasks.</p>
      </EmptyState>
    </>
  );
}
