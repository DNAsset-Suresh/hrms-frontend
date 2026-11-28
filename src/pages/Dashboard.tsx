import { Link } from 'react-router-dom';
import { useMe } from '../hooks/auth';
import { useGet } from '../hooks/data';
import { Async, Card, Empty, Kpi, PageHead } from '../components/ui';
import { fdate, fmonth, inr } from '../services/format';
import { PunchCard } from '../features/attendance/PunchCard';

export function Dashboard() {
  const me = useMe();
  const q = useGet<any>('/dashboard');
  const name = (me.employee?.name || me.user.displayName).split(' ')[0];
  return (
    <>
      <PageHead title={`Hello, ${name}`} desc={me.user.role === 'hr' ? 'Company-wide view. Figures are computed live from stored records.' : me.user.role === 'manager' ? 'Your team at a glance.' : 'Your day at a glance.'} />
      <Async q={q}>
        {(d) => (
          <>
            <div className="kpis">
              {d.headcount !== undefined && <Kpi label={me.user.role === 'hr' ? 'Headcount' : 'Direct reports'} value={d.headcount} sub="Active + notice" to={me.user.role === 'hr' ? '/employees' : '/employees'} />}
              <Kpi label="Attendance today" value={`${d.attendanceToday.punchedIn}/${d.attendanceToday.of}`} sub="Punched in" to="/attendance" />
              {me.user.role !== 'employee' && <Kpi label="Pending approvals" value={d.pendingApprovals} sub="Leave, expenses, corrections, exits" to="/approvals" />}
              <Kpi label="On leave today" value={d.onLeaveToday.length} sub={d.onLeaveToday.map((l: any) => l.name).join(', ') || 'Nobody'} to="/leave" />
              {d.openPositions !== undefined && <Kpi label="Open positions" value={d.openPositions} sub="Across open requisitions" to="/recruitment" />}
              {d.joinersThisMonth !== undefined && <Kpi label="Joiners / exits" value={`${d.joinersThisMonth} / ${d.exitsThisMonth}`} sub="This month" />}
              {d.noticePeriod && <Kpi label="Notice period" value={d.noticePeriod.length} sub="Serving notice" to="/offboarding" />}
              {d.mandatoryTraining && <Kpi label="Mandatory training" value={`${d.mandatoryTraining.pct}%`} sub={`${d.mandatoryTraining.completed}/${d.mandatoryTraining.required} completed`} to="/learning" />}
            </div>
            <div className="grid">
              {me.employee && <PunchCard />}
              {d.payroll && (
                <Card title={`Last locked payroll · ${fmonth(d.payroll.period)}`} actions={<Link className="btn sm" to="/payroll">Open payroll</Link>}>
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
                <Card title="Serving notice">
                  <div className="list">{d.noticePeriod.map((e: any) => <div key={e.code}><span>{e.name} <span className="muted sm">{e.code}</span></span><span className="sm">Last day {fdate(e.lwd)}</span></div>)}</div>
                </Card>
              )}
              {me.user.role !== 'employee' && (
                <Card title="Birthdays and work anniversaries (next 30 days)">
                  {d.birthdays.length + d.anniversaries.length === 0 ? <Empty>None in the next 30 days.</Empty> : (
                    <div className="list">
                      {d.birthdays.map((b: any) => <div key={'b' + b.code}><span>🎂 {b.name}</span><span className="sm">{fdate(b.date)}</span></div>)}
                      {d.anniversaries.map((b: any) => <div key={'a' + b.code}><span>🎉 {b.name} · {b.years} yr</span><span className="sm">{fdate(b.date)}</span></div>)}
                    </div>
                  )}
                </Card>
              )}
            </div>
            <p className="sm muted">As of {fdate(d.asOf)} (Asia/Kolkata). {d.definitions.headcount}.</p>
          </>
        )}
      </Async>
    </>
  );
}
