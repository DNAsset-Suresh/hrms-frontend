import { useState } from 'react';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions, useSettings, useStorage } from '../hooks/options';
import { Async, Card, Confirm, FormModal, Modal, PageHead, Pill, Table, Tabs } from '../components/ui';
import { download, openFile, patch, post, saveBlob, uploadFile } from '../services/api';
import { fdate, fdt, inr, todayIST } from '../services/format';
import { ApiError } from '../services/api';
import { SetupLinkNotice } from '../features/accounts/SetupLinkNotice';

const STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
const MOVES: Record<string, string[]> = { Applied: ['Screening', 'Rejected'], Screening: ['Interview', 'Rejected', 'Applied'], Interview: ['Offer', 'Rejected', 'Screening'], Offer: ['Rejected', 'Interview'], Rejected: ['Applied'], Hired: [] };

function Requisitions() {
  const q = useGet<any>('/talent/requisitions');
  const settings = useSettings();
  const emps = useEmployeeOptions();
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  return (
    <Card title="Job requisitions" actions={<button className="btn sm primary" onClick={() => open({ kind: 'new' })}>Open requisition</button>}>
      <Async q={q}>
        {(d) => (
          <Table rows={d.items} empty="No requisitions yet." cols={[
            { h: 'Code', k: 'code' },
            { h: 'Role', f: (r: any) => <><b>{r.title}</b><div className="sm muted">{r.dept} · {r.location || '—'} · {r.band || '—'}</div></> },
            { h: 'Filled', f: (r: any) => `${r.filled} / ${r.openings}`, num: true },
            { h: 'Pipeline', f: (r: any) => STAGES.filter((s) => r.pipeline?.[s]).map((s) => `${s} ${r.pipeline[s]}`).join(' · ') || '—' },
            { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> },
            { h: '', f: (r: any) => r.status !== 'Filled' && <button className="btn sm ghost" onClick={() => open({ kind: 'edit', r })}>Edit</button> },
          ]} />
        )}
      </Async>
      {dlg?.kind === 'new' && (
        <FormModal title="Open requisition" onClose={close} initial={{ dept: settings.data?.departments?.[0], openings: 1 }}
          fields={[{ n: 'title', l: 'Job title', req: true }, { n: 'dept', l: 'Department', t: 'select', o: settings.data?.departments || [] }, { n: 'location', l: 'Location' }, { n: 'band', l: 'Band' }, { n: 'openings', l: 'Openings', t: 'number', min: 1, req: true }, { n: 'hiringManagerId', l: 'Hiring manager', t: 'select', o: emps.opts('None') }]}
          onSubmit={(v) => act(() => post('/talent/requisitions', { ...v, openings: Number(v.openings), hiringManagerId: v.hiringManagerId || undefined }), 'Requisition opened')} />
      )}
      {dlg?.kind === 'edit' && (
        <FormModal title={`Edit ${dlg.r.code}`} onClose={close} initial={{ title: dlg.r.title, location: dlg.r.location, band: dlg.r.band, openings: dlg.r.openings, status: dlg.r.status }}
          fields={[{ n: 'title', l: 'Job title', req: true }, { n: 'location', l: 'Location' }, { n: 'band', l: 'Band' }, { n: 'openings', l: 'Openings', t: 'number', min: dlg.r.filled || 1, req: true }, { n: 'status', l: 'Status', t: 'select', o: ['Open', 'On hold', 'Closed'] }]}
          onSubmit={(v) => act(() => patch(`/talent/requisitions/${dlg.r._id}`, { ...v, openings: Number(v.openings) }), 'Requisition updated')} />
      )}
    </Card>
  );
}

function Pipeline() {
  const reqs = useGet<any>('/talent/requisitions');
  const [rid, setRid] = useState('');
  const q = useGet<any>(`/talent/candidates${rid ? `?requisitionId=${rid}` : ''}`);
  const settings = useSettings();
  const emps = useEmployeeOptions();
  const storage = useStorage();
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [hired, setHired] = useState<any>(null);
  const openReqs = (reqs.data?.items || []).filter((r: any) => r.status === 'Open');
  return (
    <>
      <Card
        title="Candidate pipeline"
        actions={
          <div className="inline">
            <label className="sr-only" htmlFor="pipe-req">Requisition</label>
            <select id="pipe-req" value={rid} onChange={(e) => setRid(e.target.value)}>
              <option value="">All requisitions</option>
              {(reqs.data?.items || []).map((r: any) => <option key={r._id} value={r._id}>{r.code} · {r.title}</option>)}
            </select>
            <button className="btn sm primary" disabled={!openReqs.length} onClick={() => open({ kind: 'add' })}>Add candidate</button>
          </div>
        }
      >
        {hired && <SetupLinkNotice url={hired.setupUrl} note={`${hired.code} created. ${hired.delivery}`} />}
        <Async q={q}>
          {(d) => (
            <div className="kanban-wrap">
              <div className="kanban">
                {STAGES.map((s) => {
                  const cs = d.items.filter((c: any) => c.stage === s);
                  return (
                    <div className="kcol" key={s}>
                      <h4><span>{s}</span><span>{cs.length}</span></h4>
                      {cs.map((c: any) => (
                        <div className="kcard" key={c._id}>
                          <b>{c.name}</b>
                          <span className="muted">{c.requisitionId?.code} · {c.requisitionId?.title}</span>
                          <span>{c.email}{c.phone && ` · ${c.phone}`}</span>
                          <span className="sm">Expected {inr(c.expectedCtcPaise)}{c.rating ? ` · ${'★'.repeat(c.rating)}` : ''}</span>
                          {c.resumeFileId && <button className="link sm" onClick={() => act(() => openFile(c.resumeFileId))}>Résumé</button>}
                          <div className="inline">
                            <label className="sr-only" htmlFor={`mv-${c._id}`}>Move {c.name}</label>
                            {MOVES[s].length > 0 && (
                              <select id={`mv-${c._id}`} value="" onChange={(e) => e.target.value && act(() => post(`/talent/candidates/${c._id}/stage`, { stage: e.target.value }), `Moved to ${e.target.value}`)}>
                                <option value="">Move to…</option>
                                {MOVES[s].map((m) => <option key={m} value={m}>{m}</option>)}
                              </select>
                            )}
                            <button className="btn sm ghost" onClick={() => open({ kind: 'notes', c })}>Notes</button>
                            {s === 'Offer' && <button className="btn sm primary" onClick={() => open({ kind: 'hire', c })}>Hire</button>}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Async>
      </Card>
      {dlg?.kind === 'add' && (
        <FormModal title="Add candidate" onClose={close} initial={{ requisitionId: rid && openReqs.some((r: any) => r._id === rid) ? rid : openReqs[0]?._id }}
          intro={!storage?.enabled && <div className="alert info">Résumé upload is off because private file storage is not configured.</div>}
          fields={[{ n: 'requisitionId', l: 'Requisition', t: 'select', o: openReqs.map((r: any) => [r._id, `${r.code} · ${r.title}`]) }, { n: 'name', l: 'Full name', req: true }, { n: 'email', l: 'Email', t: 'email', req: true }, { n: 'phone', l: 'Mobile (10 digits)' }, { n: 'source', l: 'Source', t: 'select', o: ['Referral', 'LinkedIn', 'Careers page', 'Agency', 'Campus', 'Other'] }, { n: 'expectedCtc', l: 'Expected CTC (₹/yr)', t: 'number', min: 0 }, { n: 'resume', l: 'Résumé (PDF or DOCX, up to 5 MB)', t: 'file', accept: '.pdf,.docx', disabled: !storage?.enabled, full: true }, { n: 'notes', l: 'Notes', t: 'textarea' }]}
          onSubmit={async (v) => {
            const resumeFileId = v.resume ? await uploadFile(v.resume, 'resume') : undefined;
            await act(() => post('/talent/candidates', { requisitionId: v.requisitionId, name: v.name, email: v.email, phone: v.phone || undefined, source: v.source, expectedCtc: Number(v.expectedCtc || 0), notes: v.notes, resumeFileId }), 'Candidate added');
          }} />
      )}
      {dlg?.kind === 'notes' && (
        <FormModal title={`Notes: ${dlg.c.name}`} onClose={close} initial={{ rating: dlg.c.rating, notes: dlg.c.notes, expectedCtc: dlg.c.expectedCtcPaise / 100 }}
          fields={[{ n: 'rating', l: 'Rating', t: 'select', o: [['0', 'Not rated'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']] }, { n: 'expectedCtc', l: 'Expected CTC (₹/yr)', t: 'number', min: 0 }, { n: 'notes', l: 'Interview notes', t: 'textarea' }]}
          onSubmit={(v) => act(() => patch(`/talent/candidates/${dlg.c._id}`, { rating: Number(v.rating), notes: v.notes, expectedCtc: Number(v.expectedCtc || 0) }), 'Saved')} />
      )}
      {dlg?.kind === 'hire' && (
        <FormModal title={`Hire ${dlg.c.name}`} ok="Hire and create employee" onClose={close} initial={{ role: 'employee', state: settings.data?.workStates?.[0], managerId: '' }}
          intro={<p>Needs an <b>accepted</b> offer. One step creates the employee record (department, designation, joining date and CTC from the offer), a login invitation, onboarding checklist, automatic benefits and mandatory training, and fills one opening.</p>}
          fields={[{ n: 'managerId', l: 'Reporting manager', t: 'select', o: emps.opts('Requisition hiring manager') }, { n: 'role', l: 'Access role', t: 'select', o: [['employee', 'Employee'], ['manager', 'Manager'], ['hr', 'HR admin']] }, { n: 'state', l: 'Work state', t: 'select', o: settings.data?.workStates || [] }, { n: 'dob', l: 'Date of birth', t: 'date' }, { n: 'gender', l: 'Gender', t: 'select', o: ['', 'Female', 'Male', 'Non-binary', 'Prefer not to say'] }]}
          onSubmit={async (v) => { const r = await act(() => post(`/talent/candidates/${dlg.c._id}/hire`, { ...v, managerId: v.managerId || undefined }), 'Candidate hired'); setHired(r); }} />
      )}
    </>
  );
}

function letterHtml(o: any, body: string) {
  const esc = (s: string) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Offer letter - ${esc(o.candidateId?.name || '')}</title><style>body{font-family:'IBM Plex Sans',Arial,sans-serif;max-width:720px;margin:40px auto;line-height:1.6;color:#1b1a17;white-space:pre-wrap}</style></head><body>${esc(body)}</body></html>`;
}

function OfferEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useGet<any>('/talent/offers');
  const o = q.data?.items.find((x: any) => x._id === id);
  const act = useAction();
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [aiProposal, setAiProposal] = useState<any>(null);
  const [emailConfirm, setEmailConfirm] = useState(false);

  if (!o) return <Modal title="Offer" onClose={onClose}><p>Loading…</p></Modal>;
  const latest = o.versions[o.versions.length - 1];
  const body = text ?? latest.body;

  const run = async (label: string, fn: () => Promise<unknown>, msg: string) => {
    setBusy(label); setErr('');
    try {
      const res = await act(fn, msg);
      setText(null);
      return res;
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Action failed.');
      throw e;
    } finally {
      setBusy('');
    }
  };

  const handlePolish = async () => {
    try {
      const res: any = await run('ai', () => post(`/talent/offers/${o._id}/polish`), 'Polished proposal generated');
      if (res?.proposal) {
        setAiProposal(res);
      }
    } catch {
      // error handled in run()
    }
  };

  const handleAcceptProposal = async () => {
    if (!aiProposal) return;
    try {
      await run(
        'saveAi',
        () =>
          post(`/talent/offers/${o._id}/versions`, {
            body: aiProposal.proposal,
            expectedVersion: aiProposal.expectedVersion,
          }),
        'AI-polished version accepted and saved'
      );
      setAiProposal(null);
    } catch {
      // error handled
    }
  };

  return (
    <Modal title={`Offer: ${o.candidateId?.name}`} onClose={onClose} wide>
      <div className="stack">
        <div className="inline" style={{ gap: '0.75rem', alignItems: 'center' }}>
          <Pill>{o.status}</Pill>
          <span className="muted sm">
            {o.designation} · {o.dept} · joins {fdate(o.joiningDate)} · {inr(o.ctcPaise)} CTC · version {latest.n} ({latest.source})
          </span>
        </div>

        {o.status === 'Draft' ? (
          <>
            <label htmlFor="offer-body" className="sr-only">Letter text</label>
            <textarea
              id="offer-body"
              className="letter"
              rows={16}
              value={body}
              onChange={(e) => setText(e.target.value)}
            />
          </>
        ) : (
          <pre className="letter">{body}</pre>
        )}

        {err && <div className="form-err" role="alert">{err}</div>}

        <div className="dlg-actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            className="btn ghost"
            onClick={() =>
              act(
                () =>
                  download(
                    `/talent/offers/${o._id}/pdf`,
                    `Offer-Letter-${(o.candidateId?.name || 'candidate').replace(/\W+/g, '-')}.pdf`
                  ),
                'Offer PDF downloaded'
              )
            }
          >
            Download PDF
          </button>
          <button
            className="btn ghost"
            onClick={() =>
              saveBlob(
                new Blob([letterHtml(o, body)], { type: 'text/html' }),
                `offer-${(o.candidateId?.name || 'candidate').replace(/\W+/g, '-')}-v${latest.n}.html`
              )
            }
          >
            Download HTML
          </button>

          {/* Email offer letter button */}
          {(o.status === 'Draft' || o.status === 'Sent') && (
            <button
              className="btn primary"
              disabled={!!busy || text !== null}
              title={text !== null ? 'Save edits first' : 'Send formal letter with PDF attachment via SMTP'}
              onClick={() => setEmailConfirm(true)}
            >
              {busy === 'sendEmail' ? 'Sending…' : 'Send via email (PDF)'}
            </button>
          )}

          {o.status === 'Draft' && (
            <>
              <button
                className="btn"
                disabled={!!busy || text === null || text === latest.body}
                onClick={() =>
                  run(
                    'save',
                    () =>
                      post(`/talent/offers/${o._id}/versions`, {
                        body,
                        expectedVersion: o.versions.length,
                      }),
                    'New version saved'
                  )
                }
              >
                {busy === 'save' ? 'Saving…' : 'Save as new version'}
              </button>
              <button
                className="btn"
                disabled={!!busy || text !== null}
                title={
                  text !== null
                    ? 'Save your edits first'
                    : 'Polishes with Gemini; protected facts (candidate, CTC, joining date) are deterministically validated before showing proposal'
                }
                onClick={handlePolish}
              >
                {busy === 'ai' ? 'Polishing…' : 'Polish with AI'}
              </button>
              <button
                className="btn"
                disabled={!!busy || text !== null}
                onClick={() => setConfirm('Sent')}
              >
                Mark as sent manually
              </button>
            </>
          )}

          {o.status === 'Sent' && (
            <>
              <button className="btn primary" onClick={() => setConfirm('Accepted')}>
                Accepted
              </button>
              <button className="btn" onClick={() => setConfirm('Declined')}>
                Declined
              </button>
            </>
          )}

          {(o.status === 'Draft' || o.status === 'Sent') && (
            <button className="btn danger" onClick={() => setConfirm('Withdrawn')}>
              Withdraw
            </button>
          )}
        </div>

        <details>
          <summary>Version history ({o.versions.length})</summary>
          <Table
            rows={[...o.versions].reverse()}
            cols={[
              { h: 'Version', k: 'n' },
              { h: 'Source', k: 'source' },
              { h: 'Saved', f: (v: any) => fdt(v.createdAt) },
              {
                h: '',
                f: (v: any) => (
                  <button
                    className="btn sm ghost"
                    disabled={o.status !== 'Draft'}
                    onClick={() => setText(v.body)}
                  >
                    Load into editor
                  </button>
                ),
              },
            ]}
          />
        </details>
      </div>

      {/* Gemini AI Proposal Review Modal */}
      {aiProposal && (
        <Modal
          title={`Review AI proposal (${aiProposal.model})`}
          onClose={() => setAiProposal(null)}
          wide
        >
          <div className="stack">
            <div className="alert info">
              <b>Draft preserved untouched.</b> Review the wording improvements proposed by Gemini below.
              Every protected detail (candidate name, designation, joining date, CTC, and Annexure A) has been verified.
            </div>

            <div>
              <span className="sm muted" style={{ display: 'block', marginBottom: '6px' }}>
                Protected facts verified:
              </span>
              <div className="inline" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                {aiProposal.protectedFacts?.map((fact: string, idx: number) => (
                  <Pill key={idx} kind="good">
                    ✓ {fact}
                  </Pill>
                ))}
              </div>
            </div>

            <label className="sm" style={{ fontWeight: 'bold' }}>
              Polished proposal:
            </label>
            <textarea
              className="letter"
              rows={14}
              readOnly
              value={aiProposal.proposal}
              style={{ background: 'var(--bg-subtle, #1a202c)' }}
            />

            <div className="dlg-actions">
              <button
                className="btn primary"
                disabled={busy === 'saveAi'}
                onClick={handleAcceptProposal}
              >
                {busy === 'saveAi' ? 'Saving…' : 'Accept & Save as new version'}
              </button>
              <button className="btn ghost" onClick={() => setAiProposal(null)}>
                Discard proposal
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Email dispatch confirmation modal */}
      {emailConfirm && (
        <Confirm
          title="Send offer letter via email"
          onClose={() => setEmailConfirm(false)}
          ok="Send email now"
          message={`Send the formal offer letter to ${o.candidateId?.name} (${o.candidateId?.email || 'no email'}) with a PDF attachment via SMTP? Once sent, the offer status will be marked Sent.`}
          onConfirm={() =>
            run(
              'sendEmail',
              () => post(`/talent/offers/${o._id}/send-email`),
              `Offer letter emailed to ${o.candidateId?.email}`
            )
          }
        />
      )}

      {confirm && (
        <Confirm
          title={`Mark offer ${confirm.toLowerCase()}`}
          onClose={() => setConfirm(null)}
          danger={confirm === 'Withdrawn' || confirm === 'Declined'}
          message={
            confirm === 'Sent'
              ? 'Mark the offer letter as sent manually. The letter will be locked from further edits.'
              : confirm === 'Declined'
              ? 'The candidate will move to Rejected.'
              : `Record that the offer was ${confirm.toLowerCase()}.`
          }
          onConfirm={() =>
            act(
              () => post(`/talent/offers/${o._id}/status`, { status: confirm }),
              `Offer ${confirm.toLowerCase()}`
            )
          }
        />
      )}
    </Modal>
  );
}

function Offers() {
  const q = useGet<any>('/talent/offers');
  const cands = useGet<any>('/talent/candidates');
  const tpl = useGet<any>('/talent/offers/templates');
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const atOffer = (cands.data?.items || []).filter((c: any) => c.stage === 'Offer');
  return (
    <Card title="Offer letters" actions={<button className="btn sm primary" disabled={!atOffer.length} title={atOffer.length ? '' : 'Move a candidate to the Offer stage first'} onClick={() => open({ kind: 'new' })}>Draft offer</button>}>
      <p className="sm muted">Letters are generated from templates with the facts you enter. AI polishing is optional, keeps every version, and is rejected if it changes names, dates or amounts.</p>
      <Async q={q}>
        {(d) => <Table rows={d.items} empty="No offers yet." cols={[{ h: 'Candidate', f: (r: any) => r.candidateId?.name }, { h: 'Role', f: (r: any) => `${r.designation} · ${r.dept}` }, { h: 'Joining', f: (r: any) => fdate(r.joiningDate) }, { h: 'CTC', f: (r: any) => inr(r.ctcPaise), num: true }, { h: 'Versions', f: (r: any) => r.versions.length, num: true }, { h: 'Status', f: (r: any) => <Pill>{r.status}</Pill> }, { h: '', f: (r: any) => <button className="btn sm" onClick={() => open({ kind: 'view', id: r._id })}>Open</button> }]} />}
      </Async>
      {dlg?.kind === 'new' && (
        <FormModal title="Draft offer letter" onClose={close} initial={{ candidateId: atOffer[0]?._id, template: tpl.data?.templates?.[0]?.key }}
          fields={[{ n: 'candidateId', l: 'Candidate', t: 'select', o: atOffer.map((c: any) => [c._id, `${c.name} · ${c.requisitionId?.title}`]) }, { n: 'template', l: 'Template', t: 'select', o: (tpl.data?.templates || []).map((t: any) => [t.key, t.label]) }, { n: 'designation', l: 'Designation', req: true }, { n: 'location', l: 'Location' }, { n: 'joiningDate', l: 'Joining date', t: 'date', min: todayIST(), req: true }, { n: 'ctc', l: 'Annual CTC (₹)', t: 'number', min: 1, req: true }]}
          onSubmit={async (v) => { const o: any = await act(() => post('/talent/offers', { ...v, ctc: Number(v.ctc) }), 'Offer drafted'); setTimeout(() => open({ kind: 'view', id: o._id })); }} />
      )}
      {dlg?.kind === 'view' && <OfferEditor id={dlg.id} onClose={close} />}
    </Card>
  );
}

type Tab = 'pipeline' | 'requisitions' | 'offers';
export function Recruitment() {
  const [tab, setTab] = useState<Tab>('pipeline');
  return (
    <>
      <PageHead title="Recruitment" desc="Requisitions, candidate pipeline and offer letters. Hiring is one atomic step that cannot overfill a requisition or hire the same candidate twice." />
      <Tabs tabs={[['pipeline', 'Pipeline'], ['requisitions', 'Requisitions'], ['offers', 'Offers']]} value={tab} onChange={setTab} />
      {tab === 'pipeline' && <Pipeline />}
      {tab === 'requisitions' && <Requisitions />}
      {tab === 'offers' && <Offers />}
    </>
  );
}
