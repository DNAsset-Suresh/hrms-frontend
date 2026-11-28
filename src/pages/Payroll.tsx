import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Async, Card, Confirm, FormModal, Kpi, Modal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { PayslipView } from '../features/payroll/PayslipView';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { del, download, post, saveBlob } from '../services/api';
import { fdate, fdt, fmonth, inr, shiftMonth, thisMonth } from '../services/format';

function downloadSlip(line: any) {
  const el = document.getElementById('payslip');
  const css = Array.from(document.styleSheets).map((s) => { try { return Array.from(s.cssRules).map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Payslip ${line.snapshot.code} ${line.period}</title><style>${css} body{padding:24px;background:#fff}</style></head><body>${el?.outerHTML || ''}</body></html>`;
  saveBlob(new Blob([html], { type: 'text/html' }), `payslip-${line.snapshot.code}-${line.period}.html`);
}

export function PayslipPage() {
  const { id } = useParams();
  const q = useGet<any>(`/payroll/payslips/${id}`);
  const s = useGet<any>('/admin/settings');
  return (
    <>
      <PageHead title="Payslip" actions={<><Link className="btn" to="/payroll">Back</Link><button className="btn" onClick={() => window.print()}>Print / Save PDF</button>{q.data && <button className="btn primary" onClick={() => downloadSlip(q.data)}>Download</button>}</>} />
      <Card><Async q={q}>{(l) => <PayslipView line={l} company={s.data?.company} />}</Async></Card>
    </>
  );
}

function MyPayslips() {
  const q = useGet<any>('/payroll/payslips');
  return (
    <Card title="My payslips">
      <Async q={q}>{(d) => <Table rows={d.items} empty="No locked payslips yet." cols={[{ h: 'Period', f: (r: any) => fmonth(r.period) }, { h: 'Paid days', k: 'paidDays', num: true }, { h: 'Gross', f: (r: any) => inr(r.grossPaise), num: true }, { h: 'Net', f: (r: any) => inr(r.netPaise), num: true }, { h: '', f: (r: any) => <Link className="btn sm" to={`/payroll/payslip/${r._id}`}>View</Link> }]} />}</Async>
    </Card>
  );
}

function RunDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useGet<any>(`/payroll/runs/${id}`);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Modal title="Payroll run" onClose={onClose} wide>
      <Async q={q}>
        {({ run, lines }) => (
          <>
            <div className="row"><h2>{fmonth(run.period)}</h2><Pill>{run.status}</Pill><span className="sm muted">Calculated {fdt(run.calculatedAt)}{run.lockedAt ? ` · locked ${fdt(run.lockedAt)}` : ''}</span></div>
            {!run.ruleSnapshot?.verified && <div className="alert warn"><b>Statutory rules not verified</b><span>{run.ruleSnapshot?.source}</span></div>}
            <div className="kpis">
              <Kpi label="Employees" value={run.totals?.employees ?? 0} />
              <Kpi label="Gross" value={inr(run.totals?.gross)} />
              <Kpi label="Reimbursements" value={inr(run.totals?.reimbursements)} />
              <Kpi label="Net pay" value={inr(run.totals?.net)} />
              <Kpi label="PF / ESI / PT / TDS" value={<span style={{ fontSize: '.9rem' }}>{inr(run.totals?.pf)} / {inr(run.totals?.esi)} / {inr(run.totals?.pt)} / {inr(run.totals?.tds)}</span>} />
            </div>
            <Table
              rows={lines}
              cols={[
                { h: 'Employee', f: (l: any) => <>{l.snapshot.name} <span className="muted sm">{l.snapshot.code}</span>{l.warnings?.map((w: string) => <div className="sm" key={w} style={{ color: 'var(--warn)' }}>⚠ {w}</div>)}</> },
                { h: 'Paid / LOP', f: (l: any) => `${l.paidDays} / ${l.lopDays}`, num: true },
                { h: 'Gross', f: (l: any) => inr(l.grossPaise), num: true },
                { h: 'Reimb.', f: (l: any) => inr(l.reimbursementPaise), num: true },
                { h: 'Adj.', f: (l: any) => inr(l.earnings.adjustment || 0), num: true },
                { h: 'PF', f: (l: any) => inr(l.deductions.pf), num: true },
                { h: 'ESI', f: (l: any) => inr(l.deductions.esi), num: true },
                { h: 'PT', f: (l: any) => inr(l.deductions.pt), num: true },
                { h: 'TDS', f: (l: any) => inr(l.deductions.tds), num: true },
                { h: 'Net', f: (l: any) => <b>{inr(l.netPaise)}</b>, num: true },
                ...(run.status === 'Locked' ? [{ h: '', f: (l: any) => <Link className="btn sm" to={`/payroll/payslip/${l._id}`}>Payslip</Link> }] : []),
              ]}
              empty="No eligible employees in this period."
            />
            <div className="dlg-actions">
              {run.status === 'Draft' && <>
                <button className="btn ghost" onClick={() => open('discard')}>Discard draft</button>
                <button className="btn" onClick={() => act(() => post(`/payroll/runs/${id}/recalculate`), 'Recalculated')}>Recalculate</button>
                <button className="btn primary" onClick={() => open('lock')}>Review and lock</button>
              </>}
              {run.status === 'Locked' && <button className="btn" onClick={() => download(`/payroll/compliance/${run.period}/export/register`, `payroll-register-${run.period}.csv`)}>Download register (CSV)</button>}
            </div>
            {dlg === 'lock' && <Confirm title={`Lock payroll ${fmonth(run.period)}`} message="Locking publishes payslips, marks included reimbursements as paid, applies pending adjustments and makes this run permanent. It cannot be edited or recalculated afterwards." ok="Lock payroll" onClose={close} onConfirm={() => act(() => post(`/payroll/runs/${id}/lock`), 'Payroll locked')} />}
            {dlg === 'discard' && <Confirm title="Discard draft" message="Removes this draft and releases reserved reimbursements." danger ok="Discard" onClose={close} onConfirm={async () => { await act(() => del(`/payroll/runs/${id}`), 'Draft discarded'); onClose(); }} />}
          </>
        )}
      </Async>
    </Modal>
  );
}

function Rules() {
  const q = useGet<any>('/payroll/rules');
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Async q={q}>
      {(d) => (
        <>
          <div className={`alert ${d.current.verified ? 'good' : 'warn'}`}>
            <b>{d.current.verified ? 'Current rules marked verified' : 'Current rules are NOT verified'}</b>
            <span>Effective from {fdate(d.current.effectiveFrom)}. Source: {d.current.source}</span>
            <span className="sm">These are configuration values, not certified law. Verify PF, ESI, state PT and income-tax values against official sources (EPFO, ESIC, state notifications, Income-tax Act) and record the source when adding a new rule set.</span>
          </div>
          <Card title="Rule sets" actions={<button className="btn sm" onClick={() => open({ json: JSON.stringify(d.current.rules, null, 2) })}>Add effective-dated rule set</button>}>
            <Table rows={d.items} empty="No rule sets stored; built-in defaults apply." cols={[{ h: 'Effective from', f: (r: any) => fdate(r.effectiveFrom) }, { h: 'Verified', f: (r: any) => <Pill>{r.verified ? 'Verified' : 'Not verified'}</Pill> }, { h: 'Source', k: 'source' }, { h: 'Notes', k: 'notes' }]} />
          </Card>
          <Card title="Current values (read-only)"><pre className="letter">{JSON.stringify(d.current.rules, null, 2)}</pre><p className="sm muted">Amounts are in paise (₹1 = 100 paise). PT slabs apply on monthly gross; the highest matching slab wins.</p></Card>
          {dlg && (
            <FormModal title="New statutory rule set" wide onClose={close} initial={{ rules: dlg.json, verified: false }}
              fields={[{ n: 'effectiveFrom', l: 'Effective from', t: 'date', req: true, help: 'Must be after the latest locked payroll month.' }, { n: 'verified', l: 'Verified', t: 'checkbox', help: 'I verified these values against the official sources below' }, { n: 'source', l: 'Official source(s) and assumptions', t: 'textarea', req: true }, { n: 'notes', l: 'Notes', t: 'textarea' }, { n: 'rules', l: 'Rules (JSON, paise)', t: 'textarea', req: true }]}
              onSubmit={async (v) => { let rules; try { rules = JSON.parse(v.rules); } catch { throw new Error('Rules must be valid JSON.'); } return act(() => post('/payroll/rules', { effectiveFrom: v.effectiveFrom, source: v.source, notes: v.notes, verified: !!v.verified, rules }), 'Rule set added'); }} />
          )}
        </>
      )}
    </Async>
  );
}

function Adjustments() {
  const q = useGet<any>('/payroll/adjustments');
  const act = useAction();
  const { opts } = useEmployeeOptions();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Card title="Payroll adjustments" actions={<button className="btn sm" onClick={() => open(true)}>New adjustment</button>}>
      <p className="sm muted">Locked payroll cannot be changed. Corrections are recorded here and paid or recovered in the next regular run.</p>
      <Async q={q}>{(d) => <Table rows={d.items} empty="No adjustments." cols={[{ h: 'Employee', f: (r: any) => r.employeeId?.name }, { h: 'For period', f: (r: any) => fmonth(r.sourcePeriod) }, { h: 'Amount', f: (r: any) => inr(r.amountPaise), num: true }, { h: 'Reason', k: 'reason' }, { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> }, { h: '', f: (r: any) => r.status === 'Pending' && <button className="btn sm ghost" onClick={() => act(() => post(`/payroll/adjustments/${r._id}/cancel`), 'Adjustment cancelled')}>Cancel</button> }]} />}</Async>
      {dlg && <FormModal title="New payroll adjustment" onClose={close} fields={[{ n: 'employeeId', l: 'Employee', t: 'select', o: opts('Choose…'), req: true }, { n: 'sourcePeriod', l: 'Locked period being corrected', t: 'month', req: true }, { n: 'amount', l: 'Amount (₹; negative = recovery)', t: 'number', req: true, step: 1 }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]} onSubmit={(v) => act(() => post('/payroll/adjustments', v), 'Adjustment recorded')} />}
    </Card>
  );
}

export function Payroll() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const [tab, setTab] = useState<'runs' | 'adjustments' | 'rules' | 'mine'>(hr ? 'runs' : 'mine');
  const runs = useGet<any>(hr && tab === 'runs' ? '/payroll/runs' : null);
  const act = useAction();
  const [period, setPeriod] = useState(shiftMonth(thisMonth(), -1));
  const [view, setView] = useState<string | null>(null);
  const tabs: ['runs' | 'adjustments' | 'rules' | 'mine', string][] = hr ? [['runs', 'Payroll runs'], ['adjustments', 'Adjustments'], ['rules', 'Statutory rules']] : [];
  if (me.employee) tabs.push(['mine', 'My payslips']);
  return (
    <>
      <PageHead title="Payroll" desc={hr ? 'Calculate a draft, review warnings, then lock. Eligibility follows joining and leaving dates in the period, not today’s status.' : 'Your payslips from locked payroll.'} />
      {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
      {tab === 'runs' && hr && (
        <>
          <Card title="Calculate payroll">
            <div className="row">
              <label className="inline" htmlFor="period">Period <input id="period" type="month" value={period} max={thisMonth()} onChange={(e) => setPeriod(e.target.value)} /></label>
              <button className="btn primary" onClick={async () => { const r: any = await act(() => post('/payroll/runs', { period }), 'Draft calculated'); setView(r._id); }}>Calculate draft</button>
            </div>
          </Card>
          <Async q={runs}>
            {(d) => <Table rows={d.items} empty="No payroll runs yet." cols={[{ h: 'Period', f: (r: any) => fmonth(r.period) }, { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> }, { h: 'Employees', f: (r: any) => r.totals?.employees ?? 0, num: true }, { h: 'Gross', f: (r: any) => inr(r.totals?.gross), num: true }, { h: 'Net', f: (r: any) => inr(r.totals?.net), num: true }, { h: '', f: (r: any) => <button className="btn sm" onClick={() => setView(r._id)}>Open</button> }]} />}
          </Async>
        </>
      )}
      {tab === 'adjustments' && hr && <Adjustments />}
      {tab === 'rules' && hr && <Rules />}
      {tab === 'mine' && me.employee && <MyPayslips />}
      {view && <RunDetail id={view} onClose={() => setView(null)} />}
    </>
  );
}
