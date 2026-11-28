import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { Async, Card, FormModal, Kpi, Modal, PageHead, Pill, Table, Tabs, useToast } from '../components/ui';
import { post } from '../services/api';
import { fdate } from '../services/format';

function Assign({ course, onClose }: { course: any; onClose: () => void }) {
  const emps = useEmployeeOptions();
  const act = useAction();
  const toast = useToast();
  const [sel, setSel] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const list = emps.items.filter((e) => `${e.name} ${e.code} ${e.dept}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <Modal title={`Assign: ${course.title}`} onClose={onClose}>
      <div className="fld"><label htmlFor="as-f">Filter</label><input id="as-f" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Name, code or department" /></div>
      <div className="inline"><button className="btn sm ghost" onClick={() => setSel(list.map((e) => e.id))}>Select all shown</button><button className="btn sm ghost" onClick={() => setSel([])}>Clear</button><span className="sm muted">{sel.length} selected</span></div>
      <div style={{ maxHeight: 300, overflow: 'auto' }}>
        {list.map((e) => (
          <label key={e.id} className="check"><input type="checkbox" checked={sel.includes(e.id)} onChange={(x) => setSel(x.target.checked ? [...sel, e.id] : sel.filter((i) => i !== e.id))} /><span className="t">{e.name} <span className="muted sm">{e.code} · {e.dept}</span></span></label>
        ))}
      </div>
      <div className="dlg-actions">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!sel.length} onClick={async () => { const r: any = await act(() => post(`/learning/courses/${course._id}/assign`, { employeeIds: sel })); toast(`${r.newlyAssigned} assigned, ${r.alreadyEnrolled} already enrolled`); onClose(); }}>Assign</button>
      </div>
    </Modal>
  );
}

function Compliance() {
  const q = useGet<any>('/learning/compliance');
  return (
    <Async q={q}>
      {(d) => (
        <>
          <div className="kpis"><Kpi label="Mandatory completion" value={`${d.completionPct}%`} sub={d.denominator} /><Kpi label="Mandatory courses" value={d.courses.length} /><Kpi label="People" value={d.rows.length} /></div>
          <Card title="By employee">
            <Table rows={d.rows} cols={[{ h: 'Employee', f: (r: any) => <>{r.name} <span className="muted sm">{r.code}</span></> }, { h: 'Department', k: 'dept' }, { h: 'Assigned', f: (r: any) => `${r.assigned} / ${r.required}`, num: true }, { h: 'Completed', f: (r: any) => `${r.completed} / ${r.required}`, num: true }, { h: '', f: (r: any) => <Pill kind={r.completed >= r.required ? 'good' : 'warn'}>{r.completed >= r.required ? 'Compliant' : 'Pending'}</Pill> }]} />
          </Card>
        </>
      )}
    </Async>
  );
}

export function Learning() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const tabs: ['catalog' | 'compliance', string][] = [['catalog', 'Courses']];
  if (me.user.role !== 'employee') tabs.push(['compliance', 'Mandatory compliance']);
  const [tab, setTab] = useState<'catalog' | 'compliance'>('catalog');
  const q = useGet<any>('/learning/courses');
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <>
      <PageHead title="Learning" desc="Mandatory courses are assigned to everyone automatically, including new joiners." actions={hr && <button className="btn primary" onClick={() => open({ kind: 'new' })}>Add course</button>} />
      {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
      {tab === 'catalog' && (
        <Card title="Course catalogue">
          <Async q={q}>
            {(d) => (
              <Table rows={d.items} empty="No courses yet." cols={[
                { h: 'Course', f: (r: any) => <><b>{r.title}</b> {r.mandatory && <Pill kind="warn">Mandatory</Pill>}<div className="sm muted">{r.category} · {r.mode} · {r.hours} h</div></> },
                ...(hr ? [{ h: 'Completed', f: (r: any) => `${r.stats.completed} / ${r.stats.enrolled}`, num: true }] : []),
                { h: 'My status', f: (r: any) => (r.my ? <><Pill>{r.my.status}</Pill>{r.my.completedOn && <div className="sm muted">{fdate(r.my.completedOn)}</div>}</> : '—') },
                {
                  h: '',
                  f: (r: any) => (
                    <div className="inline">
                      {me.employee && !r.my && <button className="btn sm" onClick={() => act(() => post(`/learning/courses/${r._id}/enroll`), 'Enrolled')}>Enrol</button>}
                      {r.my?.status === 'Enrolled' && <button className="btn sm" onClick={() => act(() => post(`/learning/enrollments/${r.my._id}/complete`), 'Marked complete')}>Mark complete</button>}
                      {hr && <button className="btn sm ghost" onClick={() => open({ kind: 'assign', course: r })}>Assign</button>}
                    </div>
                  ),
                },
              ]} />
            )}
          </Async>
        </Card>
      )}
      {tab === 'compliance' && <Compliance />}
      {dlg?.kind === 'new' && (
        <FormModal title="Add course" onClose={close} initial={{ hours: 1 }}
          fields={[{ n: 'title', l: 'Title', req: true }, { n: 'category', l: 'Category', t: 'select', o: ['Compliance', 'Technical', 'Leadership', 'Soft skills', 'Product', 'Safety'] }, { n: 'mode', l: 'Mode', t: 'select', o: ['E-learning', 'Instructor-led', 'Workshop', 'Blended'] }, { n: 'hours', l: 'Hours', t: 'number', min: 0.5, step: 0.5, req: true }, { n: 'mandatory', l: 'Mandatory', t: 'checkbox', help: 'Assign to every current and future employee' }]}
          onSubmit={(v) => act(() => post('/learning/courses', { ...v, hours: Number(v.hours), mandatory: !!v.mandatory }), 'Course added')} />
      )}
      {dlg?.kind === 'assign' && <Assign course={dlg.course} onClose={close} />}
    </>
  );
}
