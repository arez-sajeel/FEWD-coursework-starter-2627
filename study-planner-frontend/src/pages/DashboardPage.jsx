import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";
import { useAuth } from "../hooks/useAuth";

export function DashboardPage() {
  const { username } = useAuth();

  return (
    <>
      <PageHeading title="Dashboard" description={`Welcome back, ${username}.`} />
      <EmptyState icon="dashboard" title="Your study overview will appear here">
        <p>Upcoming deadlines, progress by module and what to work on next.</p>
      </EmptyState>
    </>
  );
}
