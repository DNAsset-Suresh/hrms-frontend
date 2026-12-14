import { PageHead } from '../components/ui';
import { AssignedInterviewsPanel } from '../features/recruitment/AssignedInterviewsPanel';

export function Interviews() {
  return (
    <>
      <PageHead
        title="Interviews"
        desc="Review your assigned candidate interviews, view candidate details, and submit feedback to HR."
      />
      <AssignedInterviewsPanel />
    </>
  );
}
