import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { Card, PageHead, Progress } from '../components/ui';

/**
 * Acceptance scenarios adapted from the reference test guide. Names refer to the
 * fictional development seed (npm run seed:dev); on a real deployment use your own people.
 * Ticks are a personal checklist kept in this browser only.
 */
const GUIDE: [string, string, string[]][] = [
  ['First HR sign-in', 'HR admin', ['Run npm run bootstrap:admin -- --email you@company.in --name "Your Name" once against the target database.', 'Open the one-time setup link it prints, choose a password (12+ characters) and sign in.', 'Dashboard shows headcount, present today, pending approvals and open positions.']],
  ['Create an employee and invite them', 'HR admin', ['Employees → Add employee. Try an invalid PAN (ABC123) or a duplicate email to see validation.', 'Save. The next EMP code is assigned and a one-time setup link is shown once. Nothing is emailed.', 'Onboarding now lists a 10-step checklist for the new joiner.']],
  ['Employee self-service', 'New employee', ['Open the setup link, set a password, sign in.', 'Punch in from the dashboard, then punch out. Times are recorded by the server in IST.', 'My workspace → update mobile; bank changes need your password again. Tick your own onboarding tasks.']],
  ['Access is enforced by the server', 'Any', ['As an employee, open /employees or /payroll directly: the API returns 403 and the page shows the error, not data.', 'As a manager, Employees lists only direct reports, without salary, PAN or bank details.', 'Approvals never shows your own requests, and approving your own request via the API is rejected.']],
  ['Leave application and approval', 'Employee → manager', ['Apply CL for two working days next week. The balance shows it as pending.', 'Try an overlapping request: it is refused.', 'As the manager: Approvals → Approve. The balance is reduced and status is Approved.']],
  ['Attendance regularisation', 'Employee → manager', ['Attendance → a past day with no record → Request correction.', 'As the manager approve it. The register now shows the corrected times.']],
  ['Expense paid exactly once', 'Employee → manager → HR', ['Submit a Travel claim of ₹1,200 (receipt upload works only if storage is configured).', 'Manager approves it.', 'HR calculates payroll for the month: the line includes the reimbursement. Lock the run: the claim becomes Paid via payroll.', 'Mark paid is no longer offered for it, and a second run cannot include it again.']],
  ['Payroll and payslips', 'HR → employee', ['Compensation → Calculator: ₹12,00,000, Karnataka. Check basic, HRA, PF, PT, TDS and take-home.', 'Payroll → calculate a draft. Review warnings (missing attendance, unverified rules).', 'Lock the run. Locked lines cannot change; corrections go through adjustments in a later run.', 'Sign in as an employee: Payroll → My payslips → open, print or download.']],
  ['Statutory compliance', 'HR', ['Statutory compliance → pick the locked month. Review PF, ESI, PT by state and TDS.', 'Data checks list missing UAN/PAN. Fix the employee record and recalculate a later run.', 'Download the CSV exports and record a filing reference. No portal submission happens.']],
  ['Recruitment to hire', 'HR', ['Recruitment → Requisitions: open a role with one opening.', 'Pipeline: move a candidate Applied → Screening → Interview → Offer.', 'Offers: draft from a template, edit and save a version, optionally Polish with AI, download, mark Sent, then Accepted.', 'Hire: one step creates the employee, login link, onboarding, benefits and training. A second hire on the same requisition is refused when it is full.']],
  ['Performance cycle', 'Employee → manager', ['Add goals totalling exactly 100% and submit.', 'Self-assess each goal 1–5 and submit.', 'As the manager rate each goal and complete the review. The overall rating is the weighted average.']],
  ['Learning', 'HR → employee', ['Add a mandatory course: it is assigned to every current employee.', 'As an employee mark it complete. The compliance report updates.']],
  ['Compensation revision', 'HR', ['Compensation → Revisions → add +10% effective the 16th of a future month.', 'Calculate that month: pay is prorated across the change day by day.']],
  ['Assets', 'HR → employee', ['Add a laptop; registering the same serial again is refused.', 'Assign it; assigning it to a second person is refused.', 'As the employee, Assets lists it.']],
  ['Confidential POSH case', 'Employee → manager → HR', ['As an employee raise a POSH complaint.', 'As their manager: the case is not visible.', 'As HR without case access: not visible. Grant case access in Settings → Accounts, then add a private note and set In progress. The employee does not see the private note.']],
  ['Offboarding and full and final', 'Employee → manager → HR', ['Employee resigns from Offboarding. Manager approves with a last working day.', 'HR records the asset return, exit interview and clearance tasks. Settlement is blocked while anything is open.', 'On or after the last day, review the preview (unpaid salary days, EL encashment, gratuity, notice recovery) and settle.', 'The employee is Exited, their login is disabled and existing sessions end.']],
  ['Backup and restore', 'Administrator', ['Follow the README: mongodump against Atlas into a dated folder outside the repository.', 'Restore into a new, empty database name with mongorestore --nsFrom/--nsTo and point a local .env at it to verify.']],
];
const KEY = 'hrms-guide';

export function Help() {
  const me = useMe();
  const [done, setDone] = useState<Record<number, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  });
  const toggle = (i: number) => {
    const next = { ...done, [i]: !done[i] };
    setDone(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* personal checklist only */ }
  };
  return (
    <>
      <PageHead title="Help & acceptance tests" desc="Walk through each workflow end to end. Ticks are a personal checklist saved in this browser only." />
      <div className="row"><Progress done={Object.values(done).filter(Boolean).length} total={GUIDE.length} /></div>
      <Card title="How this deployment works">
        <ul className="prose">
          <li>All data is stored in MongoDB on the server. Nothing is kept in the browser except your theme and this checklist.</li>
          <li>Every permission is checked by the API. Hidden menu items are a convenience, not the security boundary.</li>
          <li>Passwords are hashed with Argon2id and never shown or emailed. Invitations and resets use one-time setup links that HR shares manually.</li>
          <li>Statutory rates ship as unverified defaults. Have them checked by a qualified professional before relying on payroll output.</li>
          {me.user.role === 'hr' && <li>Settings → Environment shows whether file uploads and AI polishing are configured on this server.</li>}
        </ul>
      </Card>
      <div className="grid">
        {GUIDE.map(([t, who, steps], i) => (
          <section className="card guide-step" key={t}>
            <div className="card-h">
              <div><span className="tag">Scenario {i + 1} · {who}</span><h3>{t}</h3></div>
              <label className="chk"><input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} /> Passed</label>
            </div>
            <ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </section>
        ))}
      </div>
    </>
  );
}
