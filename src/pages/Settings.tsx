import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { Async, Card, Confirm, FormModal, KV, Modal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { download, patch, post, put } from '../services/api';
import { fdt, ROLE_LABEL } from '../services/format';
import { SetupLinkNotice } from '../features/accounts/SetupLinkNotice';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function Company({ s }: { s: any }) {
  const act = useAction();
  const [dlg, open, close] = useDialog<string>();
  const save = (body: any) => act(() => put('/admin/settings', body), 'Settings saved');
  return (
    <div className="grid">
      <Card title="Company" actions={<button className="btn sm" onClick={() => open('company')}>Edit</button>}>
        <KV rows={[['Name', s.company], ['Tagline', s.tagline], ['Address', s.address || '—'], ['Weekend', s.weekendDays.map((d: number) => DAYS[d]).join(', ')], ['Notice period', `${s.noticeDays} days`], ['Minimum joining age', `${s.minJoiningAge}`]]} />
      </Card>
      <Card title="Departments and work states" actions={<button className="btn sm" onClick={() => open('lists')}>Edit</button>}>
        <KV rows={[['Departments', s.departments.join(', ')], ['Work states', s.workStates.join(', ')]]} />
      </Card>
      <Card title="Leave policy (days per calendar year)" actions={<button className="btn sm" onClick={() => open('leave')}>Edit</button>}>
        <KV rows={[['Casual leave', s.leave.CL], ['Sick leave', s.leave.SL], ['Earned leave', s.leave.EL]]} />
      </Card>
      <Card title="Salary structure" actions={<button className="btn sm" onClick={() => open('payroll')}>Edit</button>}>
        <KV rows={[['Basic', `${s.payroll.basicPct}% of monthly CTC`], ['HRA', `${s.payroll.hraPctOfBasic}% of basic`], ['Special allowance', 'Balance of gross']]} />
      </Card>
      <Card title="Expense policy" actions={<button className="btn sm" onClick={() => open('expense')}>Edit</button>}>
        <KV rows={[['Submit within', `${s.expensePolicy.maxAgeDays} days`], ...Object.entries(s.expensePolicy.limitsPaise).map(([k, v]: any) => [k, `₹${(v / 100).toLocaleString('en-IN')}`] as [string, string])]} />
      </Card>
      <Card title="Appraisal cycle" actions={<button className="btn sm" onClick={() => open('cycle')}>Edit</button>}>
        <KV rows={[['Current cycle', s.appraisalCycle], ['All cycles', s.appraisalCycles.join(', ')]]} />
      </Card>
      {dlg === 'company' && (
        <FormModal title="Company" onClose={close} initial={{ company: s.company, tagline: s.tagline, address: s.address, noticeDays: s.noticeDays, minJoiningAge: s.minJoiningAge, ...Object.fromEntries(DAYS.map((d, i) => [`wd${i}`, s.weekendDays.includes(i)])) }}
          fields={[{ n: 'company', l: 'Company name', req: true }, { n: 'tagline', l: 'Tagline' }, { n: 'address', l: 'Address', t: 'textarea' }, { n: 'noticeDays', l: 'Notice period (days)', t: 'number', min: 0, req: true }, { n: 'minJoiningAge', l: 'Minimum joining age', t: 'number', min: 14, req: true }, ...DAYS.map((d, i) => ({ n: `wd${i}`, l: i === 0 ? 'Weekend days' : '', t: 'checkbox' as const, help: d }))]}
          onSubmit={(v) => save({ company: v.company, tagline: v.tagline, address: v.address, noticeDays: Number(v.noticeDays), minJoiningAge: Number(v.minJoiningAge), weekendDays: DAYS.map((_, i) => i).filter((i) => v[`wd${i}`]) })} />
      )}
      {dlg === 'lists' && (
        <FormModal title="Departments and work states" onClose={close} initial={{ departments: s.departments.join('\n'), workStates: s.workStates.join('\n') }}
          intro={<p className="sm muted">One per line. Departments that current employees belong to cannot be removed.</p>}
          fields={[{ n: 'departments', l: 'Departments', t: 'textarea', req: true }, { n: 'workStates', l: 'Work states', t: 'textarea', req: true }]}
          onSubmit={(v) => save({ departments: lines(v.departments), workStates: lines(v.workStates) })} />
      )}
      {dlg === 'leave' && (
        <FormModal title="Leave policy" onClose={close} initial={s.leave}
          fields={[{ n: 'CL', l: 'Casual leave', t: 'number', min: 0, req: true }, { n: 'SL', l: 'Sick leave', t: 'number', min: 0, req: true }, { n: 'EL', l: 'Earned leave', t: 'number', min: 0, req: true }]}
          onSubmit={(v) => save({ leave: { CL: Number(v.CL), SL: Number(v.SL), EL: Number(v.EL) } })} />
      )}
      {dlg === 'payroll' && (
        <FormModal title="Salary structure" onClose={close} initial={s.payroll} intro={<p className="sm muted">Applies to payroll calculated after the change. Locked payroll is never recalculated.</p>}
          fields={[{ n: 'basicPct', l: 'Basic (% of monthly CTC)', t: 'number', min: 10, max: 100, req: true }, { n: 'hraPctOfBasic', l: 'HRA (% of basic)', t: 'number', min: 0, max: 100, req: true }]}
          onSubmit={(v) => save({ payroll: { basicPct: Number(v.basicPct), hraPctOfBasic: Number(v.hraPctOfBasic) } })} />
      )}
      {dlg === 'expense' && (
        <FormModal title="Expense policy" onClose={close} initial={{ maxAgeDays: s.expensePolicy.maxAgeDays, limits: Object.entries(s.expensePolicy.limitsPaise).map(([k, v]: any) => `${k}: ${v / 100}`).join('\n') }}
          intro={<p className="sm muted">One category per line as <span className="mono">Category: limit in rupees</span>.</p>}
          fields={[{ n: 'maxAgeDays', l: 'Submit within (days)', t: 'number', min: 1, max: 365, req: true }, { n: 'limits', l: 'Categories and limits', t: 'textarea', req: true }]}
          onSubmit={async (v) => {
            const limits: Record<string, number> = {};
            for (const l of lines(v.limits)) {
              const i = l.lastIndexOf(':');
              const amt = Number(l.slice(i + 1).replace(/[,₹\s]/g, ''));
              if (i < 1 || !Number.isFinite(amt) || amt < 0) throw new Error(`Could not read "${l}".`);
              limits[l.slice(0, i).trim()] = amt;
            }
            await save({ expensePolicy: { maxAgeDays: Number(v.maxAgeDays), limits } });
          }} />
      )}
      {dlg === 'cycle' && (
        <FormModal title="Appraisal cycle" onClose={close} initial={{ appraisalCycle: s.appraisalCycle }} intro={<p className="sm muted">Switching the current cycle starts fresh goals for everyone. Earlier cycles stay readable.</p>}
          fields={[{ n: 'appraisalCycle', l: 'Current cycle (e.g. FY 2027-28)', req: true }]}
          onSubmit={(v) => save({ appraisalCycle: v.appraisalCycle })} />
      )}
    </div>
  );
}

function Accounts() {
  const me = useMe();
  const [qStr, setQStr] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const params = new URLSearchParams();
  if (qStr.trim()) params.set('q', qStr.trim());
  if (roleFilter) params.set('role', roleFilter);
  if (statusFilter) params.set('status', statusFilter);
  const qUrl = `/users${params.toString() ? `?${params.toString()}` : ''}`;
  const q = useGet<any>(qUrl);
  const act = useAction();
  const [link, setLink] = useState<any>(null);
  const [dlg, open, close] = useDialog<any>();

  return (
    <Card
      title="User accounts"
      actions={
        <button className="btn sm primary" onClick={() => open({ kind: 'create' })}>
          Create user
        </button>
      }
    >
      <p className="sm muted">
        Passwords are never shown or emailed. An invite link allows the user to set their password.
        Resetting an account signs the user out of all sessions immediately.
      </p>

      {link && <SetupLinkNotice url={link.setupUrl} note={link.delivery} />}

      <div className="inline" style={{ marginBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
        <input
          type="search"
          placeholder="Search by name or email…"
          value={qStr}
          onChange={(e) => setQStr(e.target.value)}
          style={{ minWidth: '220px' }}
        />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All roles</option>
          <option value="employee">Employee</option>
          <option value="manager">Manager</option>
          <option value="hr">HR Administrator</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="invited">Invited / Pending</option>
          <option value="disabled">Disabled</option>
        </select>
        {(qStr || roleFilter || statusFilter) && (
          <button className="btn sm ghost" onClick={() => { setQStr(''); setRoleFilter(''); setStatusFilter(''); }}>
            Clear filters
          </button>
        )}
      </div>

      <Async q={q}>
        {(d) => (
          <Table
            rows={d.items}
            empty="No user accounts match the search criteria."
            cols={[
              {
                h: 'Name & Email',
                f: (u: any) => (
                  <>
                    <b>{u.displayName}</b>
                    <div className="sm muted">{u.email}</div>
                  </>
                ),
              },
              { h: 'Role', f: (u: any) => ROLE_LABEL[u.role] || u.role },
              {
                h: 'Status',
                f: (u: any) => (
                  <Pill kind={u.status === 'active' ? 'good' : u.status === 'invited' ? 'info' : 'bad'}>
                    {u.status}
                  </Pill>
                ),
              },
              {
                h: 'Case access',
                f: (u: any) =>
                  u.role === 'hr' ? (
                    <label className="chk">
                      <input
                        type="checkbox"
                        checked={u.permissions.includes('cases')}
                        disabled={u.id === me.user.id && u.permissions.includes('cases')}
                        onChange={(e) =>
                          act(
                            () => patch(`/users/${u.id}`, { permissions: e.target.checked ? ['cases'] : [] }),
                            'Case access updated'
                          )
                        }
                      />
                      <span className="sr-only">Case access for {u.displayName}</span>
                    </label>
                  ) : (
                    '—'
                  ),
              },
              { h: 'Last sign-in', f: (u: any) => fdt(u.lastLoginAt) },
              {
                h: 'Actions',
                f: (u: any) =>
                  u.id !== me.user.id && (
                    <div className="inline" style={{ gap: '0.4rem' }}>
                      <button className="btn sm ghost" onClick={() => open({ kind: 'edit', u })}>
                        Edit
                      </button>
                      {u.status !== 'disabled' && (
                        <button className="btn sm" onClick={() => open({ kind: 'link', u })}>
                          {u.status === 'active' ? 'Reset password' : 'Setup link'}
                        </button>
                      )}
                      {u.status === 'disabled' ? (
                        <button
                          className="btn sm ghost"
                          onClick={() => act(() => patch(`/users/${u.id}`, { status: 'active' }), 'Account enabled')}
                        >
                          Enable
                        </button>
                      ) : (
                        <button className="btn sm ghost" onClick={() => open({ kind: 'disable', u })}>
                          Disable
                        </button>
                      )}
                    </div>
                  ),
              },
            ]}
          />
        )}
      </Async>

      {dlg?.kind === 'create' && (
        <FormModal
          title="Create user account"
          onClose={close}
          fields={[
            { n: 'displayName', l: 'Full name', req: true },
            { n: 'email', l: 'Work email', t: 'email', req: true },
            {
              n: 'role',
              l: 'Application role',
              t: 'select',
              req: true,
              o: [
                ['employee', 'Employee'],
                ['manager', 'Manager'],
                ['hr', 'HR Administrator'],
              ],
            },
          ]}
          onSubmit={async (v) => {
            const res: any = await act(() => post('/users', v), 'User created');
            if (res?.setupUrl) {
              setLink({ setupUrl: res.setupUrl, delivery: res.delivery });
            }
          }}
        />
      )}

      {dlg?.kind === 'edit' && (
        <FormModal
          title={`Edit user: ${dlg.u.displayName}`}
          onClose={close}
          initial={{ displayName: dlg.u.displayName, role: dlg.u.role }}
          fields={[
            { n: 'displayName', l: 'Full name', req: true },
            {
              n: 'role',
              l: 'Application role',
              t: 'select',
              req: true,
              o: [
                ['employee', 'Employee'],
                ['manager', 'Manager'],
                ['hr', 'HR Administrator'],
              ],
            },
          ]}
          onSubmit={(v) => act(() => patch(`/users/${dlg.u.id}`, v), 'User updated')}
        />
      )}

      {dlg?.kind === 'link' && (
        <Confirm
          title={dlg.u.status === 'active' ? 'Reset password' : 'Issue setup link'}
          danger={dlg.u.status === 'active'}
          onClose={close}
          message={
            dlg.u.status === 'active'
              ? `${dlg.u.displayName}'s current password stops working immediately and all their sessions end. A one-time setup link will be generated (and emailed if SMTP is configured).`
              : `Issue a new one-time setup link for ${dlg.u.displayName}. Any earlier link stops working.`
          }
          onConfirm={async () => {
            const res: any = await act(() => post(`/users/${dlg.u.id}/invite`), 'Setup link issued');
            setLink(res);
          }}
        />
      )}

      {dlg?.kind === 'disable' && (
        <Confirm
          title="Disable account"
          danger
          ok="Disable"
          onClose={close}
          message={`${dlg.u.displayName} will be signed out everywhere and cannot sign in until re-enabled.`}
          onConfirm={() => act(() => patch(`/users/${dlg.u.id}`, { status: 'disabled' }), 'Account disabled')}
        />
      )}
    </Card>
  );
}

function Data() {
  const act = useAction();
  const [selectedModule, setSelectedModule] = useState<'employees' | 'attendance' | 'leave' | 'payroll' | 'expenses'>('employees');
  const [extractData, setExtractData] = useState<any>(null);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [defaultAction, setDefaultAction] = useState<'create' | 'update' | 'skip'>('create');
  const [previewResult, setPreviewResult] = useState<any>(null);
  const [importReport, setImportReport] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // File upload handler converting file to base64 for /admin/import/extract
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setExtractData(null);
    setPreviewResult(null);
    setImportReport(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = (reader.result as string).split(',')[1] || '';
        const res: any = await act(
          () =>
            post('/admin/import/extract', {
              fileBase64: base64Data,
              filename: file.name,
              mimetype: file.type,
              module: selectedModule,
            }),
          `Extracted data from ${file.name}`
        );
        setExtractData(res);
        setActiveSheetIndex(0);
        setColumnMapping(res.suggestedMapping || {});
      } catch {
        // error handled by act() toast
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Preview & analyze
  const handlePreview = async () => {
    if (!extractData) return;
    const currentSheet = extractData.sheetsOrPages[activeSheetIndex] || extractData.sheetsOrPages[0];
    if (!currentSheet || !currentSheet.rows?.length) return;

    setIsProcessing(true);
    try {
      const res: any = await act(
        () =>
          post('/admin/import/preview', {
            module: selectedModule,
            rows: currentSheet.rows,
            columnMapping,
            defaultAction,
          }),
        'Preview generated'
      );
      setPreviewResult(res);
    } finally {
      setIsProcessing(false);
    }
  };

  // Confirm and execute import
  const handleConfirmImport = async () => {
    if (!previewResult?.plan?.length) return;
    setIsProcessing(true);
    try {
      const res: any = await act(
        () =>
          post('/admin/import/confirm', {
            module: selectedModule,
            plan: previewResult.plan,
          }),
        'Import confirmed and executed'
      );
      setImportReport(res);
      setPreviewResult(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const currentSheet = extractData?.sheetsOrPages?.[activeSheetIndex] || extractData?.sheetsOrPages?.[0];
  const availableHeaders = currentSheet?.headers || [];

  return (
    <div className="stack" style={{ gap: '1.5rem' }}>
      {/* EXPORT SECTION */}
      <Card title="Export HRMS data">
        <p className="sm muted">
          Export full results (not just page view) into formatted Excel (.xlsx) workbooks, multi-page PDF reports with
          repeated headers, or CSVs. Sensitive identifiers (PAN, UAN, Bank Account) are masked in all exports.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
          {[
            { id: 'employees', label: 'Employees Master', desc: 'Active & exited staff, roles, joining dates, masked PAN/UAN.' },
            { id: 'attendance', label: 'Attendance Records', desc: 'Punch in/out times, work modes, and daily statuses.' },
            { id: 'leave', label: 'Leave Requests', desc: 'Approved, pending & rejected leaves with day counts.' },
            { id: 'payroll', label: 'Payroll Adjustments', desc: 'Monthly bonuses, deductions, and salary adjustments.' },
            { id: 'expenses', label: 'Expense Claims', desc: 'Approved expenses with categories and INR amounts.' },
          ].map((m) => (
            <div key={m.id} style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: '6px', background: 'var(--card-bg, #181c24)' }}>
              <b style={{ display: 'block', marginBottom: '4px' }}>{m.label}</b>
              <p className="sm muted" style={{ marginBottom: '10px' }}>{m.desc}</p>
              <div className="inline" style={{ gap: '6px' }}>
                <button
                  className="btn sm"
                  onClick={() => act(() => download(`/admin/export/${m.id}?format=xlsx`, `${m.id}-export.xlsx`), `Exporting ${m.label} (.xlsx)`)}
                >
                  Excel (.xlsx)
                </button>
                <button
                  className="btn sm"
                  onClick={() => act(() => download(`/admin/export/${m.id}?format=pdf`, `${m.id}-report.pdf`), `Exporting ${m.label} (.pdf)`)}
                >
                  PDF Report
                </button>
                <button
                  className="btn sm ghost"
                  onClick={() => act(() => download(`/admin/export/${m.id}?format=csv`, `${m.id}-export.csv`), `Exporting ${m.label} (.csv)`)}
                >
                  CSV
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* IMPORT WORKFLOW SECTION */}
      <Card title="Import data (.xlsx, .pdf, .csv)">
        <p className="sm muted">
          Complete import workflow: <b>Upload → Extract → Map fields → Validate & Preview → Confirm → Save</b>.
          Supports multi-sheet Excel workbooks and multi-page PDFs. Leading zeros in codes and bank accounts are preserved.
          Formula injection characters are safely escaped.
        </p>

        {/* Step 1: Destination Module Selection */}
        <div style={{ margin: '1rem 0' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>1. Destination module</label>
          <div className="inline" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            {(['employees', 'attendance', 'leave', 'payroll', 'expenses'] as const).map((mod) => (
              <button
                key={mod}
                className={`btn sm ${selectedModule === mod ? 'primary' : 'ghost'}`}
                onClick={() => {
                  setSelectedModule(mod);
                  setExtractData(null);
                  setPreviewResult(null);
                  setImportReport(null);
                }}
              >
                {mod.charAt(0).toUpperCase() + mod.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Upload File */}
        <div style={{ margin: '1rem 0' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>
            2. Choose file (.xlsx, .pdf, .csv)
          </label>
          <div className="inline" style={{ gap: '1rem' }}>
            <label className="btn sm primary" htmlFor="file-upload-input" style={{ cursor: 'pointer' }}>
              {isProcessing ? 'Processing…' : 'Select .xlsx / .pdf / .csv file'}
            </label>
            <input
              id="file-upload-input"
              type="file"
              accept=".xlsx,.pdf,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf"
              className="sr-only"
              onChange={handleFileUpload}
              disabled={isProcessing}
            />
            {extractData && (
              <span className="sm">
                Loaded <b>{extractData.filename}</b> ({extractData.totalRows} records across {extractData.sheetsOrPages.length} sheets/pages)
              </span>
            )}
          </div>
        </div>

        {/* OCR Warning Alert if unreadable pages detected */}
        {extractData?.unreadablePages?.length > 0 && (
          <div className="alert bad" style={{ margin: '1rem 0' }}>
            <b>⚠️ Scanned image / unreadable content detected</b>
            <span>
              Pages {extractData.unreadablePages.join(', ')} require OCR and could not be extracted automatically.
              Readable pages were extracted.
            </span>
          </div>
        )}

        {/* Step 3: Sheet/Page Selection & Column Mapping */}
        {extractData && (
          <div style={{ margin: '1.5rem 0', padding: '16px', border: '1px solid var(--border)', borderRadius: '6px' }}>
            <h4 style={{ margin: '0 0 12px 0' }}>3. Field mapping ({extractData.moduleSpec?.name})</h4>

            {extractData.sheetsOrPages.length > 1 && (
              <div className="inline" style={{ marginBottom: '1rem' }}>
                <span className="sm muted">Selected worksheet / page:</span>
                {extractData.sheetsOrPages.map((s: any, idx: number) => (
                  <button
                    key={idx}
                    className={`btn sm ${activeSheetIndex === idx ? 'primary' : 'ghost'}`}
                    onClick={() => setActiveSheetIndex(idx)}
                  >
                    {s.name} ({s.rows.length} rows)
                  </button>
                ))}
              </div>
            )}

            <p className="sm muted">
              Map destination HRMS fields to the columns extracted from your file. Required fields are marked with (*).
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem', margin: '1rem 0' }}>
              {extractData.moduleSpec?.fields?.map((f: any) => (
                <div key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label className="sm" style={{ fontWeight: f.req ? 'bold' : 'normal' }}>
                    {f.label} {f.req && <span style={{ color: 'var(--red, #ef4444)' }}>*</span>}
                  </label>
                  <select
                    value={columnMapping[f.key] || ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, [f.key]: e.target.value })}
                  >
                    <option value="">(Skip / Not mapped)</option>
                    {availableHeaders.map((h: string) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="inline" style={{ gap: '1rem', marginTop: '1rem', alignItems: 'center' }}>
              <label className="sm"><b>Duplicate policy:</b></label>
              <select value={defaultAction} onChange={(e: any) => setDefaultAction(e.target.value)}>
                <option value="create">Create new records</option>
                <option value="update">Update existing records</option>
                <option value="skip">Skip duplicates</option>
              </select>
              <button className="btn sm primary" onClick={handlePreview} disabled={isProcessing}>
                {isProcessing ? 'Validating…' : 'Validate & Preview Import'}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Preview & Analysis Report */}
        {previewResult && (
          <div style={{ margin: '1.5rem 0', padding: '16px', border: '1px solid var(--border)', borderRadius: '6px', background: 'var(--bg-subtle, rgba(255,255,255,0.02))' }}>
            <h4 style={{ margin: '0 0 12px 0' }}>4. Import preview & analysis</h4>

            <div className="inline" style={{ gap: '1.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <div>Total rows: <b>{previewResult.totalRows}</b></div>
              <div>To create: <b style={{ color: 'var(--green, #22c55e)' }}>{previewResult.createCount}</b></div>
              <div>To update: <b style={{ color: 'var(--blue, #3b82f6)' }}>{previewResult.updateCount}</b></div>
              <div>To skip: <b style={{ color: 'var(--yellow, #eab308)' }}>{previewResult.skipCount}</b></div>
              {previewResult.analysis?.totalAmountPaise > 0 && (
                <div>Total amount: <b>₹{(previewResult.analysis.totalAmountPaise / 100).toLocaleString('en-IN')}</b></div>
              )}
            </div>

            {previewResult.issues?.length > 0 && (
              <div className="alert bad" style={{ marginBottom: '1rem' }}>
                <b>{previewResult.issues.length} validation issue(s) detected:</b>
                <div style={{ maxHeight: '140px', overflowY: 'auto', marginTop: '6px' }}>
                  {previewResult.issues.slice(0, 30).map((iss: any, i: number) => (
                    <div key={i} className="sm">
                      Row {iss.row}: {iss.message} ({iss.field})
                    </div>
                  ))}
                  {previewResult.issues.length > 30 && (
                    <div className="sm muted">…and {previewResult.issues.length - 30} more</div>
                  )}
                </div>
              </div>
            )}

            <div className="dlg-actions">
              <button
                className="btn primary"
                disabled={!previewResult.canCommit || isProcessing}
                onClick={handleConfirmImport}
              >
                {isProcessing ? 'Importing…' : `Confirm and commit ${previewResult.createCount + previewResult.updateCount} records`}
              </button>
              <button className="btn ghost" onClick={() => setPreviewResult(null)}>
                Cancel preview
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Final Import Execution Results */}
        {importReport && (
          <div className="alert good" style={{ margin: '1.5rem 0' }}>
            <h4 style={{ margin: '0 0 8px 0' }}>Import completed</h4>
            <div className="inline" style={{ gap: '1.5rem', marginBottom: '8px' }}>
              <span>Created: <b>{importReport.added}</b></span>
              <span>Updated: <b>{importReport.updated}</b></span>
              <span>Skipped: <b>{importReport.skipped}</b></span>
              <span>Failed: <b>{importReport.failed}</b></span>
            </div>
            <p className="sm muted" style={{ margin: 0 }}>
              The database write and audit entries have been committed. Retrying this import will safely skip or update
              existing records without creating duplicates.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function Environment() {
  const q = useGet<any>('/admin/environment');
  const [show, setShow] = useState(false);
  return (
    <Card title="Environment">
      <Async q={q}>
        {(d) => <KV rows={[['Mode', d.nodeEnv], ['Database', d.database], ['Session length', `${d.sessionHours} hours (2 hours idle)`], ['Secure cookies', d.cookieSecure ? 'Yes' : 'No (development)'], ['File uploads', d.uploads], ['AI offer polishing', d.ai], ['Email', d.email]]} />}
      </Async>
      <p className="sm muted">Secrets such as the database URI, session secret and API keys are set only in server environment variables and are never shown here. <button className="link" onClick={() => setShow(true)}>What is configured where?</button></p>
      {show && (
        <Modal title="Configuration" onClose={() => setShow(false)}>
          <div className="prose">
            <p>Required: <span className="mono">MONGODB_URI</span>, <span className="mono">MONGODB_DB</span>, <span className="mono">SESSION_SECRET</span>, <span className="mono">APP_URL</span>.</p>
            <p>Admin bootstrap: <span className="mono">ADMIN_EMAIL</span>, <span className="mono">ADMIN_BOOTSTRAP_PASSWORD</span>.</p>
            <p>AI offer polishing: <span className="mono">GEMINI_API_KEY</span>, <span className="mono">GEMINI_MODEL</span> (gemini-flash-latest).</p>
            <p>Email transport: <span className="mono">MAIL_PROVIDER</span>, <span className="mono">SMTP_HOST</span>, <span className="mono">SMTP_PORT</span>, <span className="mono">SMTP_SECURE</span>, <span className="mono">SMTP_USER</span>, <span className="mono">SMTP_PASS</span>, <span className="mono">MAIL_FROM</span>.</p>
            <p>Storage (optional): <span className="mono">STORAGE_*</span> (private document uploads).</p>
            <p>Locally they live in <span className="mono">backend/.env</span> (gitignored). None of them use the <span className="mono">VITE_</span> prefix, so they never reach the client bundle.</p>
          </div>
        </Modal>
      )}
    </Card>
  );
}

type Tab = 'company' | 'accounts' | 'data' | 'env';
export function Settings() {
  const s = useGet<any>('/admin/settings');
  const [tab, setTab] = useState<Tab>('company');
  return (
    <>
      <PageHead title="Settings & data" desc="Company policies, accounts, import and export." />
      <Tabs tabs={[['company', 'Company & policies'], ['accounts', 'Accounts'], ['data', 'Import & export'], ['env', 'Environment']]} value={tab} onChange={setTab} />
      {tab === 'company' && <Async q={s}>{(d) => <Company s={d} />}</Async>}
      {tab === 'accounts' && <Accounts />}
      {tab === 'data' && <Data />}
      {tab === 'env' && <Environment />}
    </>
  );
}
