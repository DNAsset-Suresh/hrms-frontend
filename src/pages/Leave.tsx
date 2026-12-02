import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Async, Card, Confirm, FormModal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { Balances, LEAVE_TYPES } from '../features/leave/LeaveBalances';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { del, post } from '../services/api';
import { fdate, fmonth, shiftMonth, thisMonth, todayIST } from '../services/format';


function Calendar() {
  const [m, setM] = useState(thisMonth());
  const q = useGet<any>(`/leave/calendar?month=${m}`);
  const first = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1));
  const days = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const lead = first.getUTCDay();
  return (
    <Card title="Leave calendar" actions={<div className="inline"><button className="btn sm" onClick={() => setM(shiftMonth(m, -1))} aria-label="Previous month">‹</button>{fmonth(m)}<button className="btn sm" onClick={() => setM(shiftMonth(m, 1))} aria-label="Next month">›</button></div>}>
      <Async q={q}>
        {(d) => (
          <div className="cal-wrap">
            <div className="cal">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => <div className="h" key={x}>{x}</div>)}
              {Array.from({ length: lead }).map((_, i) => <div key={'x' + i} />)}
              {Array.from({ length: days }).map((_, i) => {
                const date = `${m}-${String(i + 1).padStart(2, '0')}`;
                const wd = new Date(date + 'T00:00:00Z').getUTCDay();
                const hol = d.holidays.find((h: any) => h.date === date);
                const ls = d.leaves.filter((l: any) => l.from <= date && l.to >= date);
                return (
                  <div key={date} className={`d ${wd === 0 || wd === 6 || hol ? 'off' : ''}`}>
                    <b>{i + 1}</b>
                    {hol && <span className="chip info">{hol.name}</span>}
                    {ls.map((l: any) => <span key={l._id} className={`chip ${l.status === 'Approved' ? 'good' : 'warn'}`} title={`${l.employeeId?.name} · ${l.type} · ${l.status}`}>{l.employeeId?.name?.split(' ')[0]} {l.type}</span>)}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Async>
    </Card>
  );
}

export function Leave() {
  const me = useMe();
  const role = me.user.role;
  const [tab, setTab] = useState<'mine' | 'team' | 'calendar' | 'holidays'>(me.employee ? 'mine' : 'team');
  const mine = useGet<any>(tab === 'mine' && me.employee ? '/leave?mine=1' : null);
  const team = useGet<any>(tab === 'team' ? '/leave' : null);
  const year = +todayIST().slice(0, 4);
  const hols = useGet<any>(tab === 'holidays' ? `/holidays?year=${year}` : null);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (sp.get('apply') === '1' && me.employee) {
      open({ kind: 'apply' });
      setSp({}, { replace: true });
    }
  }, [sp, setSp, me.employee, open]);
  const tabs: ['mine' | 'team' | 'calendar' | 'holidays', string][] = [];
  if (me.employee) tabs.push(['mine', 'My leave']);
  if (role !== 'employee') tabs.push(['team', role === 'hr' ? 'All requests' : 'Team requests']);
  tabs.push(['calendar', 'Calendar'], ['holidays', 'Holidays']);
  const cols = (showWho: boolean) => [
    ...(showWho ? [{ h: 'Employee', f: (r: any) => <>{r.employeeId?.name} <span className="muted sm">{r.employeeId?.code}</span></> }] : []),
    { h: 'Type', f: (r: any) => r.type },
    { h: 'Dates', f: (r: any) => `${fdate(r.from)}${r.to !== r.from ? ' – ' + fdate(r.to) : ''}${r.halfDay ? ' (half)' : ''}` },
    { h: 'Working days', k: 'days', num: true },
    { h: 'Reason', k: 'reason' },
    { h: 'Status', f: (r: any) => <><Pill>{r.status}</Pill>{r.decisionReason && <div className="sm muted">{r.decisionReason}</div>}</> },
    {
      h: '',
      f: (r: any) => {
        const own = String(r.employeeId?._id || r.employeeId) === me.employee?.id;
        return (
          <>
            {r.status === 'Pending' && !own && <><button className="btn sm" onClick={() => act(() => post(`/leave/${r._id}/approve`), 'Leave approved')}>Approve</button><button className="btn sm" onClick={() => open({ kind: 'reject', id: r._id })}>Reject</button></>}
            {(r.status === 'Pending' || r.status === 'Approved') && (own || role === 'hr') && <button className="btn sm ghost" onClick={() => open({ kind: 'cancel', id: r._id })}>Cancel</button>}
          </>
        );
      },
    },
  ];
  return (
    <>
      <PageHead title="Leave" actions={me.employee && <button className="btn primary" onClick={() => open({ kind: 'apply' })}>Apply for leave</button>} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'mine' && (
        <>
          <Balances />
          <Card title="My requests"><Async q={mine}>{(d) => <TableWrap rows={d.items} cols={cols(false)} />}</Async></Card>
        </>
      )}
      {tab === 'team' && <Card title="Requests"><Async q={team}>{(d) => <TableWrap rows={d.items} cols={cols(true)} />}</Async></Card>}
      {tab === 'calendar' && <Calendar />}
      {tab === 'holidays' && (
        <Card title={`Holidays ${year}`} actions={role === 'hr' && <button className="btn sm" onClick={() => open({ kind: 'holiday' })}>Add holiday</button>}>
          <Async q={hols}>
            {(d) => <TableWrap rows={d.items} cols={[{ h: 'Date', f: (r: any) => fdate(r.date) }, { h: 'Holiday', k: 'name' }, { h: 'Day', f: (r: any) => new Date(r.date + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' }) }, ...(role === 'hr' ? [{ h: '', f: (r: any) => <button className="btn sm ghost" onClick={() => act(() => del(`/holidays/${r._id}`), 'Holiday removed')}>Remove</button> }] : [])]} />}
          </Async>
        </Card>
      )}
      {dlg?.kind === 'apply' && (
        <FormModal title="Apply for leave" ok="Submit request" onClose={close}
          intro={<Balances />}
          fields={[{ n: 'type', l: 'Leave type', t: 'select', o: Object.entries(LEAVE_TYPES) as [string, string][] }, { n: 'halfDay', l: 'Half day', t: 'checkbox', help: 'Half day (start and end on the same date)' }, { n: 'from', l: 'From', t: 'date', req: true }, { n: 'to', l: 'To', t: 'date', req: true }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => post('/leave', { ...v, halfDay: !!v.halfDay }), 'Leave request submitted')} />
      )}
      {dlg?.kind === 'reject' && <Confirm title="Reject leave" message="The reason is shown to the employee." ok="Reject" danger reason="required" onClose={close} onConfirm={(reason) => act(() => post(`/leave/${dlg.id}/reject`, { reason }), 'Leave rejected')} />}
      {dlg?.kind === 'cancel' && <Confirm title="Cancel leave" message="Cancelling releases the reserved balance." ok="Cancel leave" danger onClose={close} onConfirm={() => act(() => post(`/leave/${dlg.id}/cancel`), 'Leave cancelled')} />}
      {dlg?.kind === 'holiday' && <FormModal title="Add holiday" onClose={close} fields={[{ n: 'date', l: 'Date', t: 'date', req: true }, { n: 'name', l: 'Name', req: true }]} onSubmit={(v) => act(() => post('/holidays', v), 'Holiday added')} />}
    </>
  );
}
const TableWrap = ({ rows, cols }: { rows: any[]; cols: any[] }) => <Table rows={rows} cols={cols} empty="Nothing here yet." />;
