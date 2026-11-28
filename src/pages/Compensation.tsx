import { useState } from 'react';
import { Async, Card, FormModal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { Breakdown } from '../features/compensation/SalaryBreakdown';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { post } from '../services/api';
import { fdate, inr, todayIST } from '../services/format';

const STATES = ['Karnataka', 'Tamil Nadu', 'Maharashtra', 'Telangana', 'West Bengal', 'Gujarat', 'Kerala', 'Andhra Pradesh', 'Delhi', 'Haryana', 'Uttar Pradesh'];

function Calculator() {
  const [ctc, setCtc] = useState('1200000');
  const [state, setState] = useState('Karnataka');
  const valid = Number(ctc) > 0;
  const q = useGet<any>(valid ? `/compensation/calculator?ctc=${encodeURIComponent(ctc)}&state=${encodeURIComponent(state)}` : null);
  return (
    <Card title="Salary calculator">
      <div className="grid-form">
        <div className="fld"><label htmlFor="calc-ctc">Annual CTC (₹)</label><input id="calc-ctc" type="number" min={1} value={ctc} onChange={(e) => setCtc(e.target.value)} /></div>
        <div className="fld"><label htmlFor="calc-state">Work state</label><select id="calc-state" value={state} onChange={(e) => setState(e.target.value)}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
      </div>
      {valid ? <Async q={q}>{(d) => <Breakdown b={d} />}</Async> : <p className="muted">Enter a CTC above zero.</p>}
    </Card>
  );
}

function MyPay({ id }: { id: string }) {
  const q = useGet<any>(`/compensation/employee/${id}`);
  return (
    <Async q={q}>
      {(d) => (
        <div className="grid">
          <Card title="Current pay"><Breakdown b={d.breakdown} /></Card>
          <Card title="Revision history">
            <Table rows={d.revisions} empty="No revisions yet." cols={[{ h: 'Effective', f: (r: any) => fdate(r.effectiveFrom) }, { h: 'From', f: (r: any) => inr(r.previousCtcPaise), num: true }, { h: 'To', f: (r: any) => inr(r.ctcPaise), num: true }, { h: 'Reason', k: 'reason' }, { h: '', f: (r: any) => r.effectiveFrom > todayIST() && <Pill kind="info">Upcoming</Pill> }]} />
          </Card>
        </div>
      )}
    </Async>
  );
}

function Benefits() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const q = useGet<any>('/compensation/benefits');
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Card title="Benefits" actions={hr && <button className="btn sm" onClick={() => open({})}>Add plan</button>}>
      <Async q={q}>
        {(d) => (
          <Table rows={d.plans} empty="No benefit plans yet." cols={[
            { h: 'Plan', f: (r: any) => <><b>{r.name}</b><div className="sm muted">{r.description}</div></> },
            { h: 'Type', k: 'kind' },
            { h: 'Employer cost / yr', f: (r: any) => inr(r.employerCostPaise), num: true },
            { h: 'Enrolment', f: (r: any) => (r.auto ? <Pill kind="info">Automatic</Pill> : 'Optional') },
            ...(hr ? [{ h: 'Enrolled', f: (r: any) => r.enrolledCount ?? 0, num: true }] : []),
            { h: '', f: (r: any) => me.employee && (r.enrolled ? (!r.auto && <button className="btn sm ghost" onClick={() => act(() => post(`/compensation/benefits/${r._id}/leave`), 'Opted out')}>Opt out</button>) || <Pill kind="good">Enrolled</Pill> : <button className="btn sm" onClick={() => act(() => post(`/compensation/benefits/${r._id}/enroll`), 'Enrolled')}>Enrol</button>) },
          ]} />
        )}
      </Async>
      {dlg && (
        <FormModal title="Add benefit plan" onClose={close}
          fields={[{ n: 'name', l: 'Name', req: true }, { n: 'kind', l: 'Type', t: 'select', o: ['Insurance', 'Wellness', 'Retirement', 'Allowance', 'Other'] }, { n: 'employerCost', l: 'Employer cost per employee per year (₹)', t: 'number', min: 0 }, { n: 'auto', l: 'Automatic', t: 'checkbox', help: 'Enrol every current and future employee automatically' }, { n: 'description', l: 'Description', t: 'textarea' }]}
          onSubmit={(v) => act(() => post('/compensation/benefits', { ...v, employerCost: Number(v.employerCost || 0), auto: !!v.auto }), 'Plan added')} />
      )}
    </Card>
  );
}

function Revisions() {
  const q = useGet<any>('/compensation/revisions');
  const emps = useEmployeeOptions();
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [view, setView] = useState('');
  return (
    <>
      <Card title="Salary revisions" actions={<button className="btn sm primary" onClick={() => open({})}>Add revision</button>}>
        <p className="sm muted">Revisions are effective-dated and must be added in date order. Payroll prorates across the change day by day. A revision cannot fall inside a locked payroll period; pay arrears with a payroll adjustment instead.</p>
        <Async q={q}>
          {(d) => <Table rows={d.items} empty="No revisions yet." cols={[{ h: 'Employee', f: (r: any) => <button className="link" onClick={() => setView(r.employeeId?._id)}>{r.employeeId?.name} <span className="muted sm">{r.employeeId?.code}</span></button> }, { h: 'Effective', f: (r: any) => fdate(r.effectiveFrom) }, { h: 'Previous CTC', f: (r: any) => inr(r.previousCtcPaise), num: true }, { h: 'New CTC', f: (r: any) => inr(r.ctcPaise), num: true }, { h: 'Change', f: (r: any) => (r.previousCtcPaise ? `${(((r.ctcPaise - r.previousCtcPaise) / r.previousCtcPaise) * 100).toFixed(1)}%` : '—'), num: true }, { h: 'Reason', k: 'reason' }]} />}
        </Async>
      </Card>
      <Card title="Employee pay lookup">
        <div className="fld"><label htmlFor="pay-emp">Employee</label><select id="pay-emp" value={view} onChange={(e) => setView(e.target.value)}>{emps.opts('Choose…').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        {view && <MyPay id={view} />}
      </Card>
      {dlg && (
        <FormModal title="Add salary revision" onClose={close}
          fields={[{ n: 'employeeId', l: 'Employee', t: 'select', o: emps.opts('Choose…'), req: true }, { n: 'ctc', l: 'New annual CTC (₹)', t: 'number', min: 1, req: true }, { n: 'effectiveFrom', l: 'Effective from', t: 'date', req: true }, { n: 'reason', l: 'Reason', t: 'textarea', req: true }]}
          onSubmit={(v) => act(() => post('/compensation/revisions', { ...v, ctc: Number(v.ctc) }), 'Revision added')} />
      )}
    </>
  );
}

type Tab = 'mine' | 'revisions' | 'benefits' | 'calculator';
export function Compensation() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const tabs: [Tab, string][] = [];
  if (me.employee) tabs.push(['mine', 'My pay']);
  if (hr) tabs.push(['revisions', 'Revisions']);
  tabs.push(['benefits', 'Benefits'], ['calculator', 'Calculator']);
  const [tab, setTab] = useState<Tab>(tabs[0][0]);
  return (
    <>
      <PageHead title="Compensation & benefits" desc="Pay details are visible only to HR and to the employee themselves." />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'mine' && me.employee && <MyPay id={me.employee.id} />}
      {tab === 'revisions' && <Revisions />}
      {tab === 'benefits' && <Benefits />}
      {tab === 'calculator' && <Calculator />}
    </>
  );
}
