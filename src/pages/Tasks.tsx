import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Async, Card, FormModal, KV, PageHead, Pill, Table } from '../components/ui';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { patch, post } from '../services/api';
import { fdate, fdt, todayIST } from '../services/format';

export function Tasks() {
  const me = useMe();
  const { id } = useParams();
  const canAssign = me.user.role === 'hr' || me.user.role === 'manager';
  const [statusFilter, setStatusFilter] = useState('All');
  const [dlg, open, close] = useDialog<boolean>();
  const act = useAction();

  const { opts } = useEmployeeOptions(canAssign);
  const listQuery = useGet<any>(`/tasks?status=${statusFilter}`);
  const detailQuery = useGet<any>(id ? `/tasks/${id}` : null);

  if (id) {
    return (
      <>
        <PageHead
          title="Task details"
          actions={<Link className="btn" to="/tasks">All tasks</Link>}
        />
        <Async q={detailQuery}>
          {(t) => (
            <Card
              title={t.title}
              actions={<Pill>{t.status}</Pill>}
            >
              <KV
                rows={[
                  ['Assigned to', t.assignedTo ? `${t.assignedTo.name} (${t.assignedTo.code})` : '—'],
                  ['Assigned by', `${t.assignedByName} (${t.assignedByRole === 'hr' ? 'HR' : 'Manager'})`],
                  ['Assigned date', fdate(t.assignedDate)],
                  ['Deadline', fdate(t.dueDate)],
                  ['Priority', <Pill key="p" kind={t.priority === 'High' ? 'bad' : t.priority === 'Medium' ? 'warn' : 'info'}>{t.priority}</Pill>],
                  ['Status', <Pill key="s">{t.status}</Pill>],
                  ...(t.completedAt ? ([['Completed at', fdt(t.completedAt)]] as [string, any][]) : []),
                  ['Description', t.description || '—'],
                ]}
              />
              <div className="row">
                <Link className="btn" to={`/work-reports?taskId=${t.id}`}>
                  Submit progress / report issue
                </Link>
                {t.status !== 'In Progress' && t.status !== 'Completed' && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => act(() => patch(`/tasks/${t.id}/status`, { status: 'In Progress' }), 'Task marked In Progress')}
                  >
                    Start task
                  </button>
                )}
                {t.status !== 'Completed' ? (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => act(() => patch(`/tasks/${t.id}/status`, { status: 'Completed' }), 'Task completed')}
                  >
                    Mark completed
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => act(() => patch(`/tasks/${t.id}/status`, { status: 'Open' }), 'Task reopened')}
                  >
                    Reopen
                  </button>
                )}
              </div>
            </Card>
          )}
        </Async>
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Tasks"
        desc="View assigned tasks and track deadlines. HR and Managers can assign tasks within their permitted scope."
        actions={
          canAssign && (
            <button type="button" className="btn primary" onClick={() => open(true)}>
              Assign task
            </button>
          )
        }
      />

      <div className="filters">
        <select aria-label="Filter tasks by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      <Async q={listQuery}>
        {(d) => (
          <Card title="Assigned tasks">
            <Table
              rows={d.items || []}
              keyOf={(t: any) => t.id}
              empty="No tasks found."
              cols={[
                { h: 'Task', f: (t: any) => <Link to={`/tasks/${t.id}`}><b>{t.title}</b></Link> },
                { h: 'Assignee', f: (t: any) => t.assignedTo ? `${t.assignedTo.name} (${t.assignedTo.code})` : '—' },
                { h: 'Assigned by', f: (t: any) => `${t.assignedByName} (${t.assignedByRole === 'hr' ? 'HR' : 'Manager'})` },
                { h: 'Assigned', f: (t: any) => <span className="nowrap">{fdate(t.assignedDate)}</span> },
                { h: 'Deadline', f: (t: any) => <span className="nowrap">{fdate(t.dueDate)}</span> },
                { h: 'Priority', f: (t: any) => <Pill kind={t.priority === 'High' ? 'bad' : t.priority === 'Medium' ? 'warn' : 'info'}>{t.priority}</Pill> },
                { h: 'Status', f: (t: any) => <Pill>{t.status}</Pill> },
                { h: '', f: (t: any) => <Link className="btn sm" to={`/tasks/${t.id}`}>View Task</Link> },
              ]}
            />
          </Card>
        )}
      </Async>

      {dlg && (
        <FormModal
          title="Assign task"
          ok="Assign task"
          onClose={close}
          initial={{ dueDate: todayIST(), priority: 'Medium' }}
          fields={[
            { n: 'title', l: 'Task title', req: true },
            { n: 'assignedTo', l: 'Assign to employee', t: 'select', o: opts(), req: true },
            { n: 'dueDate', l: 'Deadline', t: 'date', req: true },
            { n: 'priority', l: 'Priority', t: 'select', o: ['Low', 'Medium', 'High'] },
            { n: 'description', l: 'Description', t: 'textarea' },
          ]}
          onSubmit={(v) => act(() => post('/tasks', v), 'Task assigned')}
        />
      )}
    </>
  );
}
