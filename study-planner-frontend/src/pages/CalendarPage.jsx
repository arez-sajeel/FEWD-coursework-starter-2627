import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";

export function CalendarPage() {
  return (
    <>
      <PageHeading title="Calendar" description="See your deadlines laid out by month." />
      <EmptyState icon="calendar" title="Your calendar will appear here">
        <p>Each task will show on the day it is due.</p>
      </EmptyState>
    </>
  );
}
