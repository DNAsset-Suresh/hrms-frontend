import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useMe } from '../hooks/auth';
import { useGet } from '../hooks/data';
import { Async, Card, Empty, Kpi, Modal } from '../components/ui';
import { fdate, fmonth, greetingName, inr, todayFormattedIST } from '../services/format';
import { PunchCard } from '../features/attendance/PunchCard';
import { AssignedInterviewsPanel } from '../features/recruitment/AssignedInterviewsPanel';
import {
  ArrowUpRightIcon,
  BarChart3Icon,
  BriefcaseIcon,
  CakeIcon,
  CalendarDaysIcon,
  CalendarIcon,
  CalendarPlusIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  GraduationCapIcon,
  LogOutIcon,
  SparklesIcon,
  TrendingUpIcon,
  UserCircleIcon,
  UserPlusIcon,
  UsersIcon,
  WalletIcon,
} from '../components/Icons';

function useCountUp(target: number, duration = 560) {
  const [val, setVal] = useState(target);
  const doneRef = useRef(false);

  useEffect(() => {
    if (doneRef.current) {
      setVal(target);
      return;
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || target === 0) {
      doneRef.current = true;
      setVal(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        doneRef.current = true;
        setVal(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return val;
}

function AnimatedCount({ value, suffix = '' }: { value: number; suffix?: string }) {
  const shown = useCountUp(value);
  return <>{shown}{suffix}</>;
}

function AnimatedPair({ a, b, sep = '/' }: { a: number; b: number; sep?: string }) {
  const va = useCountUp(a);
  const vb = useCountUp(b);
  return <>{va}{sep}{vb}</>;
}

type StatItem = {
  key: string;
  label: string;
  value: ReactNode;
  icon: ReactNode;
  to?: string;
};

type Celebration = {
  key: string;
  kind: 'birthday' | 'anniversary';
  name: string;
  code: string;
  date: string;
  years?: number;
};

function CelebrationRow({ item }: { item: Celebration }) {
  return (
    <div className="celeb-row">
      <div className="celeb-left">
        <span className="celeb-badge" aria-hidden="true">
          <span className="celeb-emoji">{item.kind === 'birthday' ? '🎂' : '🎉'}</span>
        </span>
        <div className="celeb-info">
          <span className="celeb-name">{item.name}</span>
          <span className="celeb-kind">
            {item.kind === 'birthday' ? 'Birthday' : `${item.years} yr work anniversary`}
          </span>
        </div>
      </div>
      <span className="celeb-date">{fdate(item.date)}</span>
    </div>
  );
}

export function Dashboard() {
  const me = useMe();
  const q = useGet<any>('/dashboard');
  const [showAllCeleb, setShowAllCeleb] = useState(false);

  useEffect(() => {
    document.title = 'Dashboard · DNAsset HRMS';
  }, []);

  const role = me.user.role;
  const name = greetingName(me.employee?.name || me.user.displayName, role);
  const subtitle =
    role === 'hr'
      ? ""
      : role === 'manager'
        ? "Here's what's happening with your team today."
        : "Here's your day at a glance.";

  const quickActions =
    role === 'hr'
      ? [
        { key: 'add', label: 'Add Employee', desc: 'Onboard a new team member', to: '/employees?add=1', icon: <UserPlusIcon size={17} /> },
        { key: 'att', label: 'Mark Attendance', desc: 'Check in or view daily register', to: '/attendance', icon: <ClockIcon size={17} /> },
        { key: 'app', label: 'Approvals Queue', desc: 'Review pending requests', to: '/approvals', icon: <CheckCircle2Icon size={17} /> },
        { key: 'pay', label: 'Run Payroll', desc: 'Calculate & lock monthly pay', to: '/payroll', icon: <WalletIcon size={17} /> },
        { key: 'leave', label: 'Apply Leave', desc: 'Submit or manage leave requests', to: '/leave?apply=1', icon: <CalendarPlusIcon size={17} /> },
        { key: 'rep', label: 'View Reports', desc: 'Workforce, payroll & funnel insights', to: '/analytics', icon: <BarChart3Icon size={17} /> },
      ]
      : role === 'manager'
        ? [
          { key: 'emp', label: 'Team Directory', desc: 'View your direct reports', to: '/employees', icon: <UsersIcon size={17} /> },
          { key: 'att', label: 'Mark Attendance', desc: 'Check in or view team register', to: '/attendance', icon: <ClockIcon size={17} /> },
          { key: 'leave', label: 'Apply Leave', desc: 'Request or approve time off', to: '/leave?apply=1', icon: <CalendarPlusIcon size={17} /> },
          { key: 'app', label: 'Approvals Queue', desc: 'Review pending team requests', to: '/approvals', icon: <CheckCircle2Icon size={17} /> },
        ]
        : [
          { key: 'me', label: 'My Workspace', desc: 'Profile, bank & leave balances', to: '/me', icon: <UserCircleIcon size={17} /> },
          { key: 'att', label: 'Mark Attendance', desc: 'Check in or request correction', to: '/attendance', icon: <ClockIcon size={17} /> },
          { key: 'leave', label: 'Apply Leave', desc: 'Submit a time-off request', to: '/leave?apply=1', icon: <CalendarPlusIcon size={17} /> },
          { key: 'pay', label: 'My Payslips', desc: 'Download locked monthly payslips', to: '/payroll', icon: <WalletIcon size={17} /> },
        ];

  return (
    <div className="dash-wrap">
      <section className="welcome-hero" aria-label="Welcome">
        <div className="welcome-glow" aria-hidden="true" />
        <div className="welcome-copy">
          <span className="welcome-eyebrow">DNAsset People Platform</span>
          <h1 className="welcome-title">
            <span>Hello, {name}</span>
            <span className="welcome-wave" aria-hidden="true">👋</span>
          </h1>
          <p className="welcome-sub">{subtitle}</p>
        </div>
        <div className="welcome-date" title="Current date in Asia/Kolkata (IST)">
          <CalendarDaysIcon size={15} />
          <span>{todayFormattedIST()}</span>
        </div>
      </section>

      <Async q={q}>
        {(d) => {
          const stats: StatItem[] = [];
          if (d.headcount !== undefined) {
            stats.push({
              key: 'headcount',
              label: role === 'hr' ? 'Employees' : 'Direct Reports',
              value: <AnimatedCount value={d.headcount} />,
              icon: <UsersIcon size={18} />,
              to: '/employees',
            });
          }
          stats.push({
            key: 'attendance',
            label: 'Attendance Today',
            value: <AnimatedPair a={d.attendanceToday.punchedIn} b={d.attendanceToday.of} />,
            icon: <ClockIcon size={18} />,
            to: '/attendance',
          });
          if (role !== 'employee') {
            stats.push({
              key: 'approvals',
              label: 'Pending Approvals',
              value: <AnimatedCount value={d.pendingApprovals} />,
              icon: <CheckCircle2Icon size={18} />,
              to: '/approvals',
            });
          }
          stats.push({
            key: 'leave',
            label: 'On Leave Today',
            value: <AnimatedCount value={d.onLeaveToday.length} />,
            icon: <CalendarIcon size={18} />,
            to: '/leave',
          });
          if (d.openPositions !== undefined) {
            stats.push({
              key: 'positions',
              label: 'Open Positions',
              value: <AnimatedCount value={d.openPositions} />,
              icon: <BriefcaseIcon size={18} />,
              to: '/recruitment',
            });
          }
          if (d.joinersThisMonth !== undefined) {
            stats.push({
              key: 'joinexit',
              label: 'Joiners / Exits',
              value: <AnimatedPair a={d.joinersThisMonth} b={d.exitsThisMonth} sep=" / " />,
              icon: <TrendingUpIcon size={18} />,
              to: role === 'hr' ? '/analytics' : undefined,
            });
          }
          if (d.noticePeriod !== undefined) {
            stats.push({
              key: 'notice',
              label: 'Notice Period',
              value: <AnimatedCount value={d.noticePeriod.length} />,
              icon: <LogOutIcon size={18} />,
              to: '/offboarding',
            });
          }
          if (d.mandatoryTraining !== undefined) {
            stats.push({
              key: 'training',
              label: 'Mandatory Training',
              value: <AnimatedCount value={d.mandatoryTraining.pct} suffix="%" />,
              icon: <GraduationCapIcon size={18} />,
              to: '/learning',
            });
          }

          const celebrations: Celebration[] = [
            ...(d.birthdays || []).map((b: any) => ({
              key: `b-${b.code}-${b.date}`,
              kind: 'birthday' as const,
              name: b.name,
              code: b.code,
              date: b.date,
            })),
            ...(d.anniversaries || []).map((a: any) => ({
              key: `a-${a.code}-${a.date}`,
              kind: 'anniversary' as const,
              name: a.name,
              code: a.code,
              date: a.date,
              years: a.years,
            })),
          ].sort((x, y) => x.date.localeCompare(y.date));

          return (
            <>
              <section className="stat-grid" aria-label="Dashboard statistics">
                {stats.map((s, idx) => {
                  const inner = (
                    <>
                      <div className="stat-top">
                        <span className="stat-icon">{s.icon}</span>
                        {s.to && <ArrowUpRightIcon size={16} className="stat-arrow" />}
                      </div>
                      <div className="stat-body">
                        <span className="stat-label">{s.label}</span>
                        <span className="stat-value">{s.value}</span>
                      </div>
                    </>
                  );
                  const style = { animationDelay: `${idx * 45}ms` };
                  return s.to ? (
                    <Link key={s.key} className="stat-card" to={s.to} style={style}>
                      {inner}
                    </Link>
                  ) : (
                    <div key={s.key} className="stat-card" style={style}>
                      {inner}
                    </div>
                  );
                })}
              </section>

              <section className={role !== 'employee' ? 'dash-panels' : 'dash-subgrid'} aria-label="Key activity">
                {role !== 'employee' && (
                  <div className="dash-card">
                    <div className="dash-card-h">
                      <span className="dash-card-title">
                        <CakeIcon size={18} />
                        <span>Birthdays and Work Anniversaries</span>
                      </span>
                      <button
                        type="button"
                        className="dash-view-all"
                        onClick={() => setShowAllCeleb(true)}
                      >
                        <span>View All</span>
                        <ChevronRightIcon size={13} />
                      </button>
                    </div>
                    {celebrations.length === 0 ? (
                      <Empty>No birthdays or work anniversaries in the next 30 days.</Empty>
                    ) : (
                      <div className="celeb-list">
                        {celebrations.slice(0, 5).map((item) => (
                          <CelebrationRow key={item.key} item={item} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="dash-card">
                  <div className="dash-card-h">
                    <span className="dash-card-title">
                      <SparklesIcon size={18} />
                      <span>Quick Actions</span>
                    </span>
                  </div>
                  <div className="qa-grid">
                    {quickActions.map((qa) => (
                      <Link key={qa.key} className="qa-item" to={qa.to}>
                        <span className="qa-icon">{qa.icon}</span>
                        <span className="qa-text">
                          <b>{qa.label}</b>
                          <small>{qa.desc}</small>
                        </span>
                        <ChevronRightIcon size={15} className="qa-chev" />
                      </Link>
                    ))}
                  </div>
                </div>
              </section>

              {(me.employee || d.payroll || d.me?.lastPayslip || d.noticePeriod?.length > 0) && (
                <section className="dash-subgrid" aria-label="Operations">
                  {me.employee && <PunchCard />}
                  {d.payroll && (
                    <Card
                      title={`Last locked payroll · ${fmonth(d.payroll.period)}`}
                      actions={<Link className="btn sm" to="/payroll">Open payroll</Link>}
                    >
                      <div className="kpis">
                        <Kpi label="Employees" value={d.payroll.employees} />
                        <Kpi label="Gross" value={inr(d.payroll.gross)} />
                        <Kpi label="Net pay" value={inr(d.payroll.net)} />
                      </div>
                    </Card>
                  )}
                  {d.me?.lastPayslip && (
                    <Card title="Latest payslip">
                      <p>{fmonth(d.me.lastPayslip.period)} · Net {inr(d.me.lastPayslip.netPaise)}</p>
                      <Link className="btn sm" to={`/payroll/payslip/${d.me.lastPayslip.id}`}>View payslip</Link>
                    </Card>
                  )}
                  {d.noticePeriod?.length > 0 && (
                    <Card title="Serving notice" actions={<Link className="btn sm" to="/offboarding">Offboarding</Link>}>
                      <div className="list">
                        {d.noticePeriod.map((e: any) => (
                          <div key={e.code}>
                            <span>{e.name} <span className="muted sm">{e.code}</span></span>
                            <span className="sm">Last day {fdate(e.lwd)}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                  {me.user.role === 'hr' && (d.openCases > 0 || d.expiringDocuments > 0 || d.pendingChangeRequests > 0 || d.probationsEndingSoon?.length > 0) && (
                    <Card title="HR Operations Alerts" actions={<Link className="btn sm" to="/approvals">Review</Link>}>
                      <div className="list">
                        {d.openCases > 0 && (
                          <div>
                            <span>Open Helpdesk Tickets</span>
                            <Link className="sm" to="/cases">{d.openCases} open</Link>
                          </div>
                        )}
                        {d.pendingChangeRequests > 0 && (
                          <div>
                            <span>Profile Change Requests</span>
                            <Link className="sm" to="/approvals">{d.pendingChangeRequests} pending</Link>
                          </div>
                        )}
                        {d.expiringDocuments > 0 && (
                          <div>
                            <span>Documents Expiring (30d)</span>
                            <Link className="sm" to="/employees/profiles">{d.expiringDocuments} doc(s)</Link>
                          </div>
                        )}
                        {d.probationsEndingSoon?.map((e: any) => (
                          <div key={e.code}>
                            <span>Probation ending: {e.name}</span>
                            <span className="sm">{fdate(e.probationEndDate)}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                  {me.user.role === 'manager' && d.teamStats && (
                    <Card title="Team Operations" actions={<Link className="btn sm" to="/team-reports">Team Reports</Link>}>
                      <div className="list">
                        <div>
                          <span>Open Team Tasks</span>
                          <Link className="sm" to="/tasks">{d.teamStats.openTasks}{d.teamStats.overdueTasks > 0 ? ` (${d.teamStats.overdueTasks} overdue)` : ''}</Link>
                        </div>
                        <div>
                          <span>Open Team Blockers / Issues</span>
                          <Link className="sm" to="/work-reports">{d.teamStats.openWorkIssues} open</Link>
                        </div>
                        <div>
                          <span>Late Arrivals Today</span>
                          <Link className="sm" to="/attendance">{d.teamStats.lateToday}</Link>
                        </div>
                      </div>
                    </Card>
                  )}
                  {(me.user.role === 'manager' || me.user.role === 'hr') && <AssignedInterviewsPanel hideWhenEmpty />}
                </section>
              )}

              <footer className="dash-foot">
                <span className="dash-foot-brand">
                  <span>DNAsset HRMS</span>


                </span>
              </footer>

              {showAllCeleb && (
                <Modal title="Birthdays and Work Anniversaries (Next 30 Days)" onClose={() => setShowAllCeleb(false)}>
                  {celebrations.length === 0 ? (
                    <Empty>No birthdays or work anniversaries in the next 30 days.</Empty>
                  ) : (
                    <div className="celeb-list">
                      {celebrations.map((item) => (
                        <CelebrationRow key={item.key} item={item} />
                      ))}
                    </div>
                  )}
                  <div className="dlg-actions">
                    <Link className="btn sm" to="/employees" onClick={() => setShowAllCeleb(false)}>
                      Open Employees Directory
                    </Link>
                    <button type="button" className="btn primary sm" onClick={() => setShowAllCeleb(false)}>
                      Close
                    </button>
                  </div>
                </Modal>
              )}
            </>
          );
        }}
      </Async>
    </div>
  );
}
