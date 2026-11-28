import { useState } from 'react';
import { Async, Card, Confirm, FormModal, Kpi, PageHead, Pill, Table, Tabs } from '../components/ui';
import { PunchCard } from '../features/attendance/PunchCard';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { post, put } from '../services/api';
import { fdate, fmonth, shiftMonth, thisMonth, todayIST } from '../services/format';

const KIND: Record<string, [string, string]> = { present: ['Present', 'good'], half: ['Half-day', 'warn'], absent: ['Absent', 'bad'], leave: ['Leave', 'info'], 'leave-lop': ['LOP leave', 'bad'], off: ['Off', ''], missing: ['Missing', 'bad'], future: ['', ''] };

function Register({ employeeId }: { employeeId?: string }) {
  const [month, setMonth] = useState(thisMonth());
  const q = useGet<any>(`/attendance/register?month=${month}${employeeId ? `&employeeId=${employeeId}` : ''}`);
  return (
    <Card
      title="Monthly register"
      actions={
        <div className="inline">
          <button className="btn sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">‹</button>
          <span>{fmonth(month)}</span>
          <button className="btn sm" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= thisMonth()} aria-label="Next month">›</button>
        </div>
      }
    >
      <Async q={q}>
        {(d) => (
          <>
            <div className="kpis">
              <Kpi label="Present" value={d.summary.present} />
              <Kpi label="Half-days" value={d.summary.half} />
              <Kpi label="Absent" value={d.summary.absent} />
              <Kpi label="Leave days" value={d.summary.leave} />
              <Kpi label="LOP days" value={d.summary.lop} sub="per payroll precedence" />
              <Kpi label="Missing" value={d.summary.missing} sub="no punch or leave" />
            </div>
            <Table
              cols={[
                { h: 'Date', f: (r: any) => fdate(r.date) },
                { h: 'Status', f: (r: any) => (KIND[r.kind]?.[0] ? <span className={`chip ${KIND[r.kind][1]}`}>{KIND[r.kind][0]}</span> : <span className="muted">—</span>) },
                { h: 'In', f: (r: any) => r.record?.inTime || '' },
                { h: 'Out', f: (r: any) => r.record?.outTime || '' },
                { h: 'Hours', f: (r: any) => (r.record?.minutes ? (r.record.minutes / 60).toFixed(1) : ''), num: true },
                { h: 'Mode', f: (r: any) => r.record?.mode || '' },
                { h: 'Source', f: (r: any) => r.record?.source || '' },
              ]}
              rows={d.days}
              keyOf={(r: any) => r.date}
              empty="No days in employment for this month."
            />
          </>
        )}
      </Async>
    </Card>
  );
}

export function Attendance() {
  const me = useMe();
  const role = me.user.role;
  const [tab, setTab] = useState<'mine' | 'team' | 'register' | 'corrections'>(me.employee ? 'mine' : 'team');
  const [date, setDate] = useState(todayIST());
  const [emp, setEmp] = useState('');
  const { opts } = useEmployeeOptions(role !== 'employee');
  const daily = useGet<any>(tab === 'team' ? `/attendance/daily?date=${date}` : null);
  const corr = useGet<any>(tab === 'corrections' ? `/attendance/corrections${role === 'employee' ? '?mine=1' : ''}` : null);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const tabs: ['mine' | 'team' | 'register' | 'corrections', string][] = [];
  if (me.employee) tabs.push(['mine', 'My attendance']);
  if (role !== 'employee') tabs.push(['team', 'Daily register'], ['register', 'Individual']);
  tabs.push(['corrections', 'Corrections']);
  return (
    <>
      <PageHead title="Attendance" desc="Punches use server time in IST. Approved leave takes precedence over attendance, so a day is never counted twice." actions={me.employee && <button className="btn" onClick={() => open({ kind: 'correction' })}>Request correction</button>} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'mine' && (<div className="grid"><PunchCard /></div>)}
      {tab === 'mine' && <Register />}
      {tab === 'team' && (
        <Card title="Daily register" actions={<input type="date" aria-label="Date" value={date} max={todayIST()} onChange={(e) => setDate(e.target.value)} />}>
          <Async q={daily}>
            {(d) => (
              <>
                {(d.holiday || d.weekend) && <div className="alert info">{d.holiday ? `Holiday: ${d.holiday}` : 'Weekend'}</div>}
                <Table
                  cols={[
                    { h: 'Employee', f: (r: any) => <>{r.name} <span className="muted sm">{r.code}</span></> },
                    { h: 'Department', k: 'dept' },
                    { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> },
                    { h: 'In', k: 'inTime' },
                    { h: 'Out', k: 'outTime' },
                    { h: 'Mode', k: 'mode' },
                    ...(role === 'hr' ? [{ h: '', f: (r: any) => <button className="btn sm" onClick={() => open({ kind: 'hr', row: r, date: d.date })}>Set</button> }] : []),
                  ]}
                  rows={d.rows}
                  keyOf={(r: any) => r.employeeId}
                />
              </>
            )}
          </Async>
        </Card>
      )}
      {tab === 'register' && (
        <>
          <div className="filters"><label className="inline">Employee <select value={emp} onChange={(e) => setEmp(e.target.value)}>{opts('Choose…').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
          {emp && <Register employeeId={emp} />}
        </>
      )}
      {tab === 'corrections' && (
        <Card title="Attendance corrections">
          <Async q={corr}>
            {(d) => (
              <Table
                cols={[
                  { h: 'Employee', f: (r: any) => r.employeeId?.name },
                  { h: 'Date', f: (r: any) => fdate(r.date) },
                  { h: 'Times', f: (r: any) => `${r.inTime}–${r.outTime}` },
                  { h: 'Mode', k: 'mode' },
                  { h: 'Reason', k: 'reason' },
                  { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> },
                  { h: '', f: (r: any) => r.status === 'Pending' && (String(r.employeeId?._id) === me.employee?.id
                      ? <button className="btn sm" onClick={() => act(() => post(`/attendance/corrections/${r._id}/cancel`), 'Correction withdrawn')}>Withdraw</button>
                      : <><button className="btn sm" onClick={() => act(() => post(`/attendance/corrections/${r._id}/approve`), 'Approved; attendance updated')}>Approve</button><button className="btn sm" onClick={() => open({ kind: 'reject', id: r._id })}>Reject</button></>) },
                ]}
                rows={d.items}
                empty="No correction requests."
              />
            )}
          </Async>
        </Card>
      )}
      {dlg?.kind === 'correction' && (
        <FormModal title="Request attendance correction" onClose={close} ok="Submit"
          fields={[{ n: 'date', l: 'Date', t: 'date', req: true, max: todayIST() }, { n: 'mode', l: 'Mode', t: 'select', o: ['Office', 'WFH', 'Client site'] }, { n: 'inTime', l: 'In time', t: 'time', req: true }, { n: 'outTime', l: 'Out time', t: 'time', req: true }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => post('/attendance/corrections', v), 'Correction submitted for approval')} />
      )}
      {dlg?.kind === 'reject' && <Confirm title="Reject correction" message="The employee will see your reason." ok="Reject" danger reason="required" onClose={close} onConfirm={(reason) => act(() => post(`/attendance/corrections/${dlg.id}/reject`, { reason }), 'Correction rejected')} />}
      {dlg?.kind === 'hr' && (
        <FormModal title={`Set attendance · ${dlg.row.name} · ${fdate(dlg.date)}`} onClose={close}
          fields={[{ n: 'status', l: 'Status', t: 'select', o: ['Present', 'Half-day', 'Absent'] }, { n: 'mode', l: 'Mode', t: 'select', o: ['Office', 'WFH', 'Client site'] }, { n: 'inTime', l: 'In', t: 'time' }, { n: 'outTime', l: 'Out', t: 'time' }, { n: 'reason', l: 'Reason (audited)', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => put(`/attendance/${dlg.row.employeeId}/${dlg.date}`, v), 'Attendance saved')} />
      )}
    </>
  );
}
