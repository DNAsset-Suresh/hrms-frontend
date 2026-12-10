import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Async, Card, FormModal, KV, PageHead, Pill, Progress, Table } from '../components/ui';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useStorage } from '../hooks/options';
import { openFile, post, uploadFile } from '../services/api';
import { fdate, fdt } from '../services/format';

const ISSUE_CATEGORIES = [
  'Work Issue',
  'Blocker / Delay',
  'Resource / Material',
  'Technical Support',
  'Assistance Needed',
];

function ReportDetail({ id }: { id: string }) {
  const me = useMe();
  const isHr = me.user.role === 'hr' || me.user.role === 'manager';
  const q = useGet<any>(`/work-reports/${id}`);
  const act = useAction();
  const [status, setStatus] = useState<'Pending' | 'In Progress' | 'Resolved'>('In Progress');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <>
      <PageHead
        title="Work report details"
        actions={<Link className="btn" to="/work-reports">All reports</Link>}
      />
      <Async q={q}>
        {(r) => (
          <div className="stack">
            <Card
              title={
                r.kind === 'progress'
                  ? `Work progress${r.taskTitle ? ` · ${r.taskTitle}` : ''}`
                  : `${r.issueCategory || 'Issue'}: ${r.title}`
              }
              actions={<Pill>{r.status}</Pill>}
            >
              <KV
                rows={[
                  ['Employee', r.employeeId ? `${r.employeeId.name} (${r.employeeId.code})` : '—'],
                  ['Department', r.employeeId?.dept || '—'],
                  ['Type', r.kind === 'progress' ? 'Work Progress Update' : `Issue / Requirement (${r.issueCategory})`],
                  ['Report date', fdate(r.reportDate)],
                  ['Submitted at', fdt(r.createdAt)],
                  ...(r.taskTitle ? ([['Task / Project', r.taskId ? <Link key="t" to={`/tasks/${r.taskId}`}>{r.taskTitle}</Link> : r.taskTitle]] as [string, any][]) : []),
                  ...(r.kind === 'progress' && typeof r.completionPct === 'number'
                    ? ([['Completion', <Progress key="p" done={r.completionPct} total={100} />]] as [string, any][])
                    : []),
                  ['Description', <span key="d" style={{ whiteSpace: 'pre-wrap' }}>{r.description}</span>],
                  ...(r.remarks ? ([['Remarks', r.remarks]] as [string, any][]) : []),
                  ...(r.attachmentFileId
                    ? ([
                        [
                          'Attachment',
                          <button
                            key="att"
                            type="button"
                            className="link"
                            onClick={() => act(() => openFile(r.attachmentFileId._id))}
                          >
                            📎 {r.attachmentFileId.filename}
                          </button>,
                        ],
                      ] as [string, any][])
                    : []),
                ]}
              />
            </Card>

            <Card title="HR review & responses">
              {!r.responses?.length ? (
                <p className="muted sm">No HR responses yet.</p>
              ) : (
                <div className="stack">
                  {r.responses.map((resp: any) => (
                    <div key={resp._id} className="alert info">
                      <span className="sm">
                        <b>{resp.byName}</b> ({resp.byRole?.toUpperCase()}) · {fdt(resp.at)}
                      </span>
                      <span style={{ whiteSpace: 'pre-wrap' }}>{resp.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {isHr && String(r.employeeId?._id ?? r.employeeId) !== me.employee?.id && (
                <form
                  className="stack"
                  style={{ marginTop: 8 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setErr('');
                    setBusy(true);
                    try {
                      await act(
                        () => post(`/work-reports/${r.id}/respond`, { status, comment }),
                        'Response saved and employee notified',
                      );
                      setComment('');
                    } catch (ex: any) {
                      setErr(ex?.message || 'Could not submit response.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <div className="grid-form">
                    <div className="fld">
                      <label htmlFor="hr-wr-status">Update status</label>
                      <select
                        id="hr-wr-status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value as any)}
                        disabled={busy}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                    <div className="fld full">
                      <label htmlFor="hr-wr-comment">HR comment / response</label>
                      <textarea
                        id="hr-wr-comment"
                        rows={3}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Add feedback, next steps, or resolution details…"
                        disabled={busy}
                      />
                    </div>
                  </div>
                  {err && <div className="form-err" role="alert">{err}</div>}
                  <div className="row">
                    <button type="submit" className="btn primary" disabled={busy}>
                      {busy ? 'Saving…' : 'Save HR response'}
                    </button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        )}
      </Async>
    </>
  );
}

function ReportList() {
  const me = useMe();
  const [sp, setSp] = useSearchParams();
  const isHr = me.user.role === 'hr' || me.user.role === 'manager';
  const storage = useStorage();
  const act = useAction();

  const [kind, setKind] = useState<'all' | 'progress' | 'issue'>('all');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dlg, open, close] = useDialog<any>();

  const myTasksQuery = useGet<any>(me.employee ? '/tasks?mine=1' : null);

  useEffect(() => {
    const taskId = sp.get('taskId');
    const reqKind = sp.get('kind');
    if (taskId && me.employee) {
      open({ kind: reqKind === 'issue' ? 'issue' : 'progress', taskId });
      setSp({}, { replace: true });
    }
  }, [sp, setSp, me.employee, open]);

  const params = new URLSearchParams({
    page: String(page),
    limit: '25',
    kind,
    status,
    ...(isHr && search.trim() ? { q: search.trim() } : {}),
  });
  const q = useGet<any>(`/work-reports?${params.toString()}`);

  const taskOpts: [string, string][] = [
    ['', 'General / No specific task'],
    ...((myTasksQuery.data?.items || []).map((t: any) => [t.id, `${t.title} (${t.status})`] as [string, string])),
  ];

  return (
    <>
      <PageHead
        title="Work progress & issues"
        desc="Submit daily work progress to HR or report work blockers, material needs, and technical support requests."
        actions={
          me.employee && (
            <>
              <button type="button" className="btn" onClick={() => open({ kind: 'issue' })}>
                Report issue / requirement
              </button>
              <button type="button" className="btn primary" onClick={() => open({ kind: 'progress' })}>
                Submit work progress
              </button>
            </>
          )
        }
      />

      <div className="filters">
        {isHr && (
          <input
            type="search"
            placeholder="Search employee, task, or issue…"
            aria-label="Search work reports"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        )}
        <select aria-label="Filter by type" value={kind} onChange={(e) => { setKind(e.target.value as any); setPage(1); }}>
          <option value="all">All submissions</option>
          <option value="progress">Work progress updates</option>
          <option value="issue">Issues &amp; requirements</option>
        </select>
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="All">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>

      <Async q={q}>
        {(d) => (
          <Card title={isHr ? 'Employee work progress & issues' : 'My submissions'}>
            <Table
              rows={d.items || []}
              keyOf={(r: any) => r.id}
              empty="No work progress updates or issue reports yet."
              cols={[
                ...(isHr
                  ? [
                      {
                        h: 'Employee',
                        f: (r: any) => (
                          <>
                            <b>{r.employeeId?.name || 'Employee'}</b>
                            <div className="sm muted">{r.employeeId?.code} · {r.employeeId?.dept}</div>
                          </>
                        ),
                      },
                    ]
                  : []),
                { h: 'Date', f: (r: any) => <span className="nowrap">{fdate(r.reportDate)}</span> },
                {
                  h: 'Type',
                  f: (r: any) => (
                    <Pill kind={r.kind === 'progress' ? 'info' : 'warn'}>
                      {r.kind === 'progress' ? 'Progress' : r.issueCategory || 'Issue'}
                    </Pill>
                  ),
                },
                {
                  h: 'Summary',
                  f: (r: any) => (
                    <>
                      <b>{r.kind === 'progress' ? r.taskTitle || 'Daily work progress' : r.title}</b>
                      <div className="sm muted">
                        {r.description.length > 90 ? `${r.description.slice(0, 87)}...` : r.description}
                      </div>
                    </>
                  ),
                },
                {
                  h: 'Progress',
                  f: (r: any) =>
                    r.kind === 'progress' && typeof r.completionPct === 'number' ? `${r.completionPct}%` : '—',
                  num: true,
                },
                { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> },
                { h: 'Responses', f: (r: any) => r.responses?.length || 0, num: true },
                { h: '', f: (r: any) => <Link className="btn sm" to={`/work-reports/${r.id}`}>View Details</Link> },
              ]}
            />
            <div className="pager">
              <span className="sm muted">{d.total} total</span>
              <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="sm">Page {page} of {Math.max(1, Math.ceil((d.total || 0) / (d.limit || 25)))}</span>
              <button className="btn sm" disabled={page * (d.limit || 25) >= (d.total || 0)} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </Card>
        )}
      </Async>

      {dlg?.kind === 'progress' && (
        <FormModal
          title="Submit daily work progress"
          ok="Submit to HR"
          onClose={close}
          initial={{ taskId: dlg.taskId || '', completionPct: 50, taskStatus: '' }}
          fields={[
            { n: 'taskId', l: 'Assigned task (optional)', t: 'select', o: taskOpts },
            { n: 'taskTitle', l: 'Project / task name (optional)' },
            { n: 'completionPct', l: 'Completion percentage (%)', t: 'number', min: 0, max: 100, req: true },
            {
              n: 'taskStatus',
              l: 'Update linked task status',
              t: 'select',
              o: [
                ['', 'Keep current status'],
                ['Open', 'Open'],
                ['In Progress', 'In Progress'],
                ['Completed', 'Completed'],
              ],
            },
            { n: 'description', l: 'Work description', t: 'textarea', req: true },
            { n: 'remarks', l: 'Comments / remarks', t: 'textarea' },
          ]}
          onSubmit={(v) =>
            act(
              () =>
                post('/work-reports/progress', {
                  ...v,
                  completionPct: Number(v.completionPct),
                }),
              'Work progress submitted to HR',
            )
          }
        />
      )}

      {dlg?.kind === 'issue' && (
        <FormModal
          title="Report issue / additional requirement"
          ok="Submit report"
          onClose={close}
          intro={
            !storage?.enabled && (
              <div className="alert info">File attachments are disabled because object storage is not configured.</div>
            )
          }
          initial={{ issueCategory: 'Work Issue', taskId: dlg.taskId || '' }}
          fields={[
            { n: 'issueCategory', l: 'Category', t: 'select', o: ISSUE_CATEGORIES, req: true },
            { n: 'taskId', l: 'Related task (optional)', t: 'select', o: taskOpts },
            { n: 'title', l: 'Issue / requirement title', req: true, full: true },
            { n: 'taskTitle', l: 'Project / task name (if not listed)', full: true },
            { n: 'description', l: 'Detailed description', t: 'textarea', req: true },
            {
              n: 'file',
              l: 'Optional attachment (PDF, JPG, PNG up to 5 MB)',
              t: 'file',
              accept: '.pdf,.jpg,.jpeg,.png',
              disabled: !storage?.enabled,
              full: true,
            },
          ]}
          onSubmit={async (v) => {
            const attachmentFileId = v.file ? await uploadFile(v.file, 'work_report') : undefined;
            await act(
              () =>
                post('/work-reports/issues', {
                  issueCategory: v.issueCategory,
                  title: v.title,
                  taskId: v.taskId || undefined,
                  taskTitle: v.taskTitle || '',
                  description: v.description,
                  attachmentFileId,
                }),
              'Issue report submitted to HR',
            );
          }}
        />
      )}
    </>
  );
}

export function WorkReports() {
  const { id } = useParams();
  if (id) return <ReportDetail id={id} />;
  return <ReportList />;
}
