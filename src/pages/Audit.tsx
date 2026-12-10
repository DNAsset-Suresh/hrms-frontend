import { useState } from 'react';
import { useGet } from '../hooks/data';
import { Async, Card, PageHead, Table } from '../components/ui';
import { fdt } from '../services/format';

export function Audit() {
  const [f, setF] = useState({ q: '', entity: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const params = new URLSearchParams(Object.entries({ ...f, page: String(page) }).filter(([, v]) => v));
  const q = useGet<any>(`/admin/audit?${params}`);
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  return (
    <>
      <PageHead title="Audit trail" />
      <Card title="Events">
        <div className="filters">
          <label className="sr-only" htmlFor="au-q">Search</label><input id="au-q" type="search" placeholder="Action, person or record" value={f.q} onChange={(e) => set('q', e.target.value)} />
          <label className="sr-only" htmlFor="au-e">Record type</label>
          <select id="au-e" value={f.entity} onChange={(e) => set('entity', e.target.value)}><option value="">All records</option>{['User', 'Employee', 'Attendance', 'AttendanceCorrection', 'Leave', 'Expense', 'PayrollRun', 'PayrollAdjustment', 'StatutoryRuleSet', 'ComplianceFiling', 'SalaryRevision', 'BenefitPlan', 'Requisition', 'Candidate', 'Offer', 'Onboarding', 'Appraisal', 'Course', 'Case', 'Asset', 'Exit', 'Settings', 'StoredFile'].map((x) => <option key={x}>{x}</option>)}</select>
          <label className="sr-only" htmlFor="au-f">From</label><input id="au-f" type="date" value={f.from} onChange={(e) => set('from', e.target.value)} />
          <label className="sr-only" htmlFor="au-t">To</label><input id="au-t" type="date" value={f.to} onChange={(e) => set('to', e.target.value)} />
        </div>
        <Async q={q}>
          {(d) => (
            <>
              <Table rows={d.items} empty="No matching events." cols={[{ h: 'When', f: (r: any) => <span className="nowrap">{fdt(r.at)}</span> }, { h: 'Who', f: (r: any) => <span className="nowrap">{r.actorLabel || 'System'}</span> }, { h: 'Action', f: (r: any) => <span className="nowrap">{r.action}</span> }, { h: 'Record', f: (r: any) => <span className="mono sm nowrap">{r.entity}{r.entityId ? ` · ${r.entityId}` : ''}</span> }, { h: 'Detail', f: (r: any) => (r.detail && Object.keys(r.detail).length ? <span className="mono sm">{JSON.stringify(r.detail)}</span> : '') }]} />
              <div className="pager">
                <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <span className="sm">Page {d.page} of {Math.max(1, Math.ceil(d.total / d.limit))} · {d.total} events</span>
                <button className="btn sm" disabled={page * d.limit >= d.total} onClick={() => setPage(page + 1)}>Next</button>
              </div>
              <p className="sm muted">{d.retention}</p>
            </>
          )}
        </Async>
      </Card>
    </>
  );
}
