import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { Async, Card, Empty, FormModal, PageHead, Pill, Progress } from '../components/ui';
import { patch, post } from '../services/api';
import { fdate, todayIST } from '../services/format';

function canTick(me: any, ob: any, owner: string) {
  if (me.user.role === 'hr') return true;
  if (owner === 'Employee') return String(ob.employeeId?._id) === me.employee?.id;
  if (owner === 'Manager') return me.user.role === 'manager' && String(ob.employeeId?.managerId) === me.employee?.id;
  return false;
}

export function Onboarding() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const q = useGet<any>('/talent/onboarding');
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [showDone, setShowDone] = useState(false);
  return (
    <>
      <PageHead title="Onboarding" desc="Checklists are created automatically on hire. Each task can be completed by its owner or by HR." actions={<label className="chk"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show completed</label>} />
      <Async q={q}>
        {(d) => {
          const items = d.items.filter((o: any) => showDone || o.progress.done < o.progress.total);
          if (!items.length) return <Empty>No onboarding in progress.</Empty>;
          return (
            <div className="grid">
              {items.map((o: any) => (
                <Card key={o._id} title={<>{o.employeeId?.name} <span className="muted sm">{o.employeeId?.code} · {o.employeeId?.dept} · joins {fdate(o.employeeId?.doj)}</span></>} actions={hr && <button className="btn sm" onClick={() => open({ id: o._id })}>Add task</button>}>
                  <Progress done={o.progress.done} total={o.progress.total} />
                  <div>
                    {o.tasks.map((t: any) => {
                      const allowed = canTick(me, o, t.owner);
                      const overdue = !t.doneAt && t.dueDate && t.dueDate < todayIST();
                      return (
                        <div key={t._id} className={`check ${t.doneAt ? 'done' : ''}`}>
                          <input type="checkbox" id={`t-${t._id}`} checked={!!t.doneAt} disabled={!allowed} onChange={(e) => act(() => post(`/talent/onboarding/${o._id}/tasks/${t._id}`, { done: e.target.checked }))} />
                          <label htmlFor={`t-${t._id}`} className="t">
                            {t.title}
                            <div className="sm muted">{t.owner}{t.dueDate && ` · due ${fdate(t.dueDate)}`} {overdue && <Pill kind="bad">Overdue</Pill>}</div>
                          </label>
                          {hr && !t.doneAt && <button className="btn sm ghost" aria-label={`Remove ${t.title}`} onClick={() => act(() => patch(`/talent/onboarding/${o._id}/tasks/${t._id}`, { remove: true }), 'Task removed')}>✕</button>}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ))}
            </div>
          );
        }}
      </Async>
      {dlg && (
        <FormModal title="Add onboarding task" onClose={close}
          fields={[{ n: 'title', l: 'Task', req: true }, { n: 'owner', l: 'Owner', t: 'select', o: ['HR', 'Employee', 'Manager', 'IT', 'Finance'] }, { n: 'dueDate', l: 'Due date', t: 'date' }]}
          onSubmit={(v) => act(() => post(`/talent/onboarding/${dlg.id}/tasks`, { ...v, dueDate: v.dueDate || undefined }), 'Task added')} />
      )}
    </>
  );
}
