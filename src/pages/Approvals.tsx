import { useState } from 'react';
import { useAction, useDialog, useGet } from '../hooks/data';
import { Async, Confirm, FormModal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { post } from '../services/api';
import { fdt } from '../services/format';

const PATH: Record<string, string> = { leave: '/leave', expense: '/expenses', correction: '/attendance/corrections' };

export function Approvals() {
  const [tab, setTab] = useState<'Pending' | 'Decided'>('Pending');
  const q = useGet<any>(`/approvals?status=${tab}`);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const approve = (r: any) =>
    r.kind === 'resignation'
      ? open({ kind: 'resign', r })
      : r.kind === 'profile_change'
        ? act(() => post(`/employees/${r.employeeId}/change-requests/${r.id}/decide`, { decision: 'approve' }), 'Profile change approved')
        : act(() => post(`${PATH[r.kind]}/${r.id}/approve`), 'Approved');
  return (
    <>
      <PageHead title="Approvals" desc="" />
      <Tabs tabs={[['Pending', 'Pending'], ['Decided', 'Recently decided']]} value={tab} onChange={setTab} />
      <Async q={q}>
        {(d) => (
          <Table
            rows={d.items}
            keyOf={(r: any) => r.kind + r.id}
            empty={tab === 'Pending' ? 'Nothing waiting for you.' : 'No decisions yet.'}
            cols={[
              { h: 'Type', f: (r: any) => <span className="tag">{r.kind}</span> },
              { h: 'Requester', f: (r: any) => <>{r.requester.name} <span className="muted sm">{r.requester.code}</span></> },
              { h: 'Details', f: (r: any) => <><div>{r.summary}</div><div className="sm muted">{r.detail}</div>{r.warnings?.map((w: string) => <div key={w} className="sm" style={{ color: 'var(--warn)' }}>⚠ {w}</div>)}</> },
              { h: 'Submitted', f: (r: any) => <span className="sm">{fdt(r.submittedAt)}</span> },
              { h: 'Status', f: (r: any) => <><Pill>{r.status}</Pill>{r.decisionReason && <div className="sm muted">{r.decisionReason}</div>}</> },
              { h: '', f: (r: any) => (['Pending', 'Submitted'].includes(r.status) ? <><button className="btn sm primary" onClick={() => approve(r)}>Approve</button><button className="btn sm" onClick={() => open({ kind: 'reject', r })}>Reject</button></> : null) },
            ]}
          />
        )}
      </Async>
      {dlg?.kind === 'reject' && (
        <Confirm title={`Reject ${dlg.r.kind}`} message={<>{dlg.r.requester.name}: {dlg.r.summary}</>} ok="Reject" danger reason="required" onClose={close}
          onConfirm={(reason) =>
            act(
              () =>
                dlg.r.kind === 'resignation'
                  ? post(`/exits/${dlg.r.id}/decide`, { decision: 'reject', reason })
                  : dlg.r.kind === 'profile_change'
                    ? post(`/employees/${dlg.r.employeeId}/change-requests/${dlg.r.id}/decide`, { decision: 'reject', note: reason })
                    : post(`${PATH[dlg.r.kind]}/${dlg.r.id}/reject`, { reason }),
              'Rejected',
            )
          } />
      )}
      {dlg?.kind === 'resign' && (
        <FormModal title={`Approve resignation · ${dlg.r.requester.name}`} onClose={close} ok="Approve"
          fields={[{ n: 'lwd', l: 'Approved last working day', t: 'date', req: true, help: 'Defaults to the date the employee proposed.' }, { n: 'reason', l: 'Note (optional)', t: 'textarea' }]}
          initial={{ lwd: (dlg.r.summary.match(/\d{4}-\d{2}-\d{2}/) || [''])[0] }}
          onSubmit={(v) => act(() => post(`/exits/${dlg.r.id}/decide`, { decision: 'approve', lwd: v.lwd, reason: v.reason || undefined }), 'Resignation approved')} />
      )}
    </>
  );
}
