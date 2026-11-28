import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { Async, Card, Confirm, Empty, FormModal, KV, Modal, PageHead, Pill, Progress, Table, Tabs } from '../components/ui';
import { patch, post } from '../services/api';
import { addDaysIso, fdate, fdt, fmonth, inr, todayIST } from '../services/format';

function Settlement({ id, canSettle }: { id: string; canSettle: boolean }) {
  const q = useGet<any>(`/exits/${id}/settlement`);
  const act = useAction();
  const [confirm, setConfirm] = useState(false);
  return (
    <Async q={q}>
      {(s) => (
        <Card title={s.final ? 'Final settlement (locked snapshot)' : 'Settlement preview'} actions={s.final ? <Pill kind="good">Settled</Pill> : <Pill kind="warn">Preview</Pill>}>
          <Table rows={s.salaryMonths || []} empty="Salary up to the last working day is already covered by locked payroll." cols={[{ h: 'Month', f: (m: any) => fmonth(m.period) }, { h: 'Days', f: (m: any) => `${fdate(m.from)} – ${fdate(m.to)}` }, { h: 'Paid days', k: 'paidDays', num: true }, { h: 'LOP', k: 'lopDays', num: true }, { h: 'Gross', f: (m: any) => inr(m.gross), num: true }, { h: 'Deductions', f: (m: any) => inr(m.total), num: true }]} />
          <KV rows={[
            ['Last working day', fdate(s.lwd)],
            ['Salary for unpaid days', inr(s.salaryPaise)],
            ['Statutory deductions on that salary', `− ${inr(s.salaryDeductionsPaise)}`],
            [`Leave encashment (${s.leaveEncashment.elDays} EL days)`, inr(s.leaveEncashment.amountPaise)],
            [`Gratuity (${s.gratuity.exactYears} yrs${s.gratuity.eligible ? '' : ', not yet eligible'})`, inr(s.gratuity.amountPaise)],
            ['Approved, unpaid reimbursements', inr(s.reimbursements.amountPaise)],
            [`Notice shortfall recovery (${s.notice.shortfallDays} of ${s.notice.requiredDays} days${s.notice.waived ? ', waived' : ''})`, `− ${inr(s.notice.recoveryPaise)}`],
            ['Net payable', <b key="n">{inr(s.netPaise)}</b>],
          ]} />
          {s.pendingAssets?.length > 0 && <div className="alert bad"><b>Assets still assigned</b>{s.pendingAssets.map((a: any) => <span key={a.id}>{a.code} · {a.type} · {a.serial}</span>)}</div>}
          <p className="sm muted">{s.ruleNote} Encashment basis: {s.leaveEncashment.basis}.</p>
          {s.final && <p className="sm muted">Settled {fdt(s.settledAt)}. This snapshot does not change if rules or salary change later.</p>}
          {!s.final && canSettle && <button className="btn primary" onClick={() => setConfirm(true)}>Complete settlement</button>}
          {confirm && (
            <Confirm title="Complete full and final settlement" danger ok="Settle and exit employee" onClose={() => setConfirm(false)}
              message={<>This stores the figures above as a permanent record, marks included reimbursements as paid, sets the employee to Exited, disables the login and signs out all sessions. It cannot be undone. Net payable: <b>{inr(s.netPaise)}</b>.</>}
              onConfirm={() => act(() => post(`/exits/${id}/settle`), 'Settlement completed')} />
          )}
        </Card>
      )}
    </Async>
  );
}

function ExitDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const q = useGet<any>(`/exits/${id}`);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Modal title="Separation" onClose={onClose} wide>
      <Async q={q}>
        {(x) => {
          const self = String(x.employeeId?._id) === me.employee?.id;
          const isMgr = String(x.employeeId?.managerId) === me.employee?.id;
          const done = x.tasks.filter((t: any) => t.doneAt).length;
          return (
            <div className="stack">
              <div className="inline"><b>{x.code}</b><Pill>{x.status}</Pill><span className="sm muted">{x.employeeId?.name} ({x.employeeId?.code}) · {x.type} · initiated by {x.initiatedBy}</span></div>
              <KV rows={[['Submitted', fdate(x.submittedOn)], ['Proposed last day', fdate(x.proposedLwd)], ['Approved last day', fdate(x.lwd)], ['Notice period', `${x.noticeDays} days${x.noticeWaived ? ' (waived)' : ''}`], ['Reason', x.reason], ...(x.decisionReason ? [['Decision note', x.decisionReason] as [string, string]] : [])]} />
              {hr && x.status === 'Approved' && !self && (
                <div className="inline">
                  <button className="btn sm" onClick={() => open({ kind: 'edit' })}>Change last day / notice</button>
                  <button className="btn sm" onClick={() => open({ kind: 'interview' })}>{x.exitInterview?.done ? 'Edit exit interview' : 'Record exit interview'}</button>
                </div>
              )}
              {x.exitInterview?.done && (hr || self) && <div className="alert info"><b>Exit interview</b><span style={{ whiteSpace: 'pre-wrap' }}>{x.exitInterview.summary}</span></div>}
              {(x.status === 'Approved' || x.status === 'Settled') && (
                <Card title="Clearance">
                  <Progress done={done} total={x.tasks.length} />
                  {x.tasks.map((t: any) => {
                    const allowed = x.status === 'Approved' && !self && (hr || (t.key === 'handover' && isMgr));
                    return (
                      <div key={t.key} className={`check ${t.doneAt ? 'done' : ''}`}>
                        <input type="checkbox" id={`x-${t.key}`} checked={!!t.doneAt} disabled={!allowed || (t.key === 'access' && !!t.doneAt)}
                          onChange={(e) => (t.key === 'access' && e.target.checked ? open({ kind: 'access' }) : act(() => post(`/exits/${x._id}/tasks/${t.key}`, { done: e.target.checked }), e.target.checked ? 'Cleared' : 'Reopened'))} />
                        <label htmlFor={`x-${t.key}`} className="t">{t.title}<div className="sm muted">{t.owner}{t.doneAt && ` · ${fdt(t.doneAt)}`}{t.note && ` · ${t.note}`}</div></label>
                      </div>
                    );
                  })}
                </Card>
              )}
              {hr && !self && (x.status === 'Approved' || x.status === 'Settled') && <Settlement id={x._id} canSettle={x.status === 'Approved'} />}
              {self && x.status === 'Settled' && x.settlement && <Card title="Your final settlement"><KV rows={[['Net payable', inr(x.settlement.netPaise)], ['Last working day', fdate(x.settlement.lwd)]]} /></Card>}
              {dlg?.kind === 'edit' && (
                <FormModal title="Update separation" onClose={close} initial={{ lwd: x.lwd, noticeWaived: x.noticeWaived }}
                  fields={[{ n: 'lwd', l: 'Last working day', t: 'date', req: true }, { n: 'noticeWaived', l: 'Notice', t: 'checkbox', help: 'Waive notice shortfall recovery' }]}
                  onSubmit={(v) => act(() => patch(`/exits/${x._id}`, { lwd: v.lwd, noticeWaived: !!v.noticeWaived }), 'Updated')} />
              )}
              {dlg?.kind === 'interview' && (
                <FormModal title="Exit interview" onClose={close} initial={{ exitInterview: x.exitInterview?.summary || '' }}
                  fields={[{ n: 'exitInterview', l: 'Summary', t: 'textarea', req: true }]}
                  onSubmit={(v) => act(() => patch(`/exits/${x._id}`, { exitInterview: v.exitInterview }), 'Exit interview saved')} />
              )}
              {dlg?.kind === 'access' && <Confirm title="Revoke system access" danger ok="Disable login" onClose={close} message="This disables the employee's login and signs out every session now. Allowed on or after the last working day." onConfirm={() => act(() => post(`/exits/${x._id}/tasks/access`, { done: true }), 'Access revoked')} />}
            </div>
          );
        }}
      </Async>
    </Modal>
  );
}

export function Offboarding() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const q = useGet<any>('/exits');
  const settings = useGet<any>('/admin/settings');
  const emps = useEmployeeOptions(hr);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const notice = settings.data?.noticeDays ?? 60;
  return (
    <>
      <PageHead title="Offboarding" desc={`Resignations, clearance and full and final settlement. Notice period is ${notice} days.`}
        actions={<div className="inline">{me.employee && <button className="btn" onClick={() => open({ kind: 'resign' })}>Resign</button>}{hr && <button className="btn primary" onClick={() => open({ kind: 'initiate' })}>Initiate separation</button>}</div>} />
      <Tabs tabs={[['open', 'In progress'], ['closed', 'Closed']]} value={tab} onChange={setTab} />
      <Async q={q}>
        {(d) => {
          const rows = d.items.filter((x: any) => (tab === 'open' ? ['Submitted', 'Approved'].includes(x.status) : !['Submitted', 'Approved'].includes(x.status)));
          if (!rows.length) return <Empty>{tab === 'open' ? 'No separations in progress.' : 'No closed separations.'}</Empty>;
          return (
            <Card title="Separations">
              <Table rows={rows} cols={[
                { h: 'Code', f: (x: any) => <button className="link" onClick={() => open({ kind: 'view', id: x._id })}>{x.code}</button> },
                { h: 'Employee', f: (x: any) => <>{x.employeeId?.name} <span className="muted sm">{x.employeeId?.code} · {x.employeeId?.dept}</span></> },
                { h: 'Type', k: 'type' },
                { h: 'Last day', f: (x: any) => fdate(x.lwd || x.proposedLwd) },
                { h: 'Clearance', f: (x: any) => `${x.tasks.filter((t: any) => t.doneAt).length}/${x.tasks.length}` },
                { h: 'Status', f: (x: any) => <Pill>{x.status}</Pill> },
                { h: '', f: (x: any) => String(x.employeeId?._id) === me.employee?.id && x.status === 'Submitted' && <button className="btn sm ghost" onClick={() => open({ kind: 'withdraw', id: x._id })}>Withdraw</button> },
              ]} />
            </Card>
          );
        }}
      </Async>
      {dlg?.kind === 'view' && <ExitDetail id={dlg.id} onClose={close} />}
      {dlg?.kind === 'resign' && (
        <FormModal title="Submit resignation" ok="Submit resignation" onClose={close} initial={{ proposedLwd: addDaysIso(todayIST(), notice) }}
          intro={<p>Your manager (or HR) will review it. The policy last working day is {fdate(addDaysIso(todayIST(), notice))} ({notice} days). A shorter notice may be recovered in settlement unless waived.</p>}
          fields={[{ n: 'proposedLwd', l: 'Proposed last working day', t: 'date', min: todayIST(), req: true }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => post('/exits/resign', v), 'Resignation submitted')} />
      )}
      {dlg?.kind === 'initiate' && (
        <FormModal title="Initiate separation" onClose={close} initial={{ type: 'Termination' }}
          fields={[{ n: 'employeeId', l: 'Employee', t: 'select', o: emps.opts('Choose…').filter(([id]) => id !== me.employee?.id), req: true }, { n: 'type', l: 'Type', t: 'select', o: ['Termination', 'Retirement', 'Contract end', 'Resignation', 'Other'] }, { n: 'lwd', l: 'Last working day', t: 'date', req: true }, { n: 'noticeWaived', l: 'Notice', t: 'checkbox', help: 'Waive notice shortfall recovery' }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => post('/exits', { ...v, noticeWaived: !!v.noticeWaived }), 'Separation started')} />
      )}
      {dlg?.kind === 'withdraw' && <Confirm title="Withdraw resignation" message="Withdraw your resignation? This is only possible before a decision." onClose={close} onConfirm={() => act(() => post(`/exits/${dlg.id}/withdraw`), 'Resignation withdrawn')} />}
    </>
  );
}
