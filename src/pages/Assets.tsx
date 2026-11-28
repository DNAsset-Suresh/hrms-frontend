import { useState } from 'react';
import { useMe } from '../hooks/auth';
import { useAction, useDialog, useGet } from '../hooks/data';
import { useEmployeeOptions } from '../hooks/options';
import { Async, Card, FormModal, Kpi, Modal, PageHead, Pill, Table } from '../components/ui';
import { post } from '../services/api';
import { fdate, inr, todayIST } from '../services/format';

export function Assets() {
  const me = useMe();
  const hr = me.user.role === 'hr';
  const q = useGet<any>('/assets');
  const emps = useEmployeeOptions(hr);
  const act = useAction();
  const [dlg, open, close] = useDialog<any>();
  const [status, setStatus] = useState('');
  return (
    <>
      <PageHead title={hr ? 'Assets' : 'My assets'} desc={hr ? 'Each serial number is registered once and an asset can be with only one person at a time.' : 'Company equipment assigned to you.'} actions={hr && <button className="btn primary" onClick={() => open({ kind: 'new' })}>Add asset</button>} />
      <Async q={q}>
        {(d) => {
          const rows = d.items.filter((a: any) => !status || a.status === status);
          return (
            <>
              {hr && (
                <div className="kpis">
                  {['In stock', 'Assigned', 'Under repair', 'Retired'].map((s) => <Kpi key={s} label={s} value={d.items.filter((a: any) => a.status === s).length} />)}
                </div>
              )}
              <Card title="Register" actions={hr && <><label className="sr-only" htmlFor="as-st">Status</label><select id="as-st" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{['In stock', 'Assigned', 'Under repair', 'Retired'].map((s) => <option key={s}>{s}</option>)}</select></>}>
                <Table rows={rows} empty={hr ? 'No assets registered.' : 'No assets assigned to you.'} cols={[
                  { h: 'Code', k: 'code' },
                  { h: 'Asset', f: (a: any) => <><b>{a.type}</b> {a.model}<div className="sm muted mono">{a.serial}</div></> },
                  ...(hr ? [{ h: 'Value', f: (a: any) => inr(a.valuePaise), num: true }, { h: 'With', f: (a: any) => a.assignedTo?.name || '—' }] : [{ h: 'Since', f: (a: any) => fdate(a.assignedOn) }]),
                  { h: 'Status', f: (a: any) => <Pill>{a.status}</Pill> },
                  ...(hr ? [{
                    h: '',
                    f: (a: any) => (
                      <div className="inline">
                        {a.status === 'In stock' && <><button className="btn sm" onClick={() => open({ kind: 'assign', a })}>Assign</button><button className="btn sm ghost" onClick={() => act(() => post(`/assets/${a._id}/repair`), 'Sent for repair')}>Repair</button></>}
                        {a.status === 'Assigned' && <button className="btn sm" onClick={() => open({ kind: 'return', a })}>Return</button>}
                        {a.status === 'Under repair' && <button className="btn sm" onClick={() => act(() => post(`/assets/${a._id}/repaired`), 'Back in stock')}>Repaired</button>}
                        {(a.status === 'In stock' || a.status === 'Under repair') && <button className="btn sm ghost" onClick={() => open({ kind: 'retire', a })}>Retire</button>}
                        <button className="btn sm ghost" onClick={() => open({ kind: 'history', a })}>History</button>
                      </div>
                    ),
                  }] : []),
                ]} />
              </Card>
            </>
          );
        }}
      </Async>
      {dlg?.kind === 'new' && (
        <FormModal title="Add asset" onClose={close} initial={{ purchaseDate: todayIST() }}
          fields={[{ n: 'type', l: 'Type', t: 'select', o: ['Laptop', 'Monitor', 'Phone', 'Tablet', 'Headset', 'ID card', 'Other'] }, { n: 'model', l: 'Make and model', req: true }, { n: 'serial', l: 'Serial number', req: true }, { n: 'purchaseDate', l: 'Purchase date', t: 'date', max: todayIST(), req: true }, { n: 'value', l: 'Value (₹)', t: 'number', min: 0, req: true }]}
          onSubmit={(v) => act(() => post('/assets', { ...v, value: Number(v.value) }), 'Asset added')} />
      )}
      {dlg?.kind === 'assign' && (
        <FormModal title={`Assign ${dlg.a.code}`} onClose={close}
          fields={[{ n: 'employeeId', l: 'Employee', t: 'select', o: emps.opts('Choose…'), req: true }, { n: 'note', l: 'Note' }]}
          onSubmit={(v) => act(() => post(`/assets/${dlg.a._id}/assign`, v), 'Asset assigned')} />
      )}
      {dlg?.kind === 'return' && (
        <FormModal title={`Return ${dlg.a.code} from ${dlg.a.assignedTo?.name}`} onClose={close}
          intro={<p className="sm muted">Good → back in stock. Damaged → under repair. Lost → retired.</p>}
          fields={[{ n: 'condition', l: 'Condition', t: 'select', o: ['Good', 'Damaged', 'Lost'] }, { n: 'note', l: 'Note' }]}
          onSubmit={(v) => act(() => post(`/assets/${dlg.a._id}/return`, v), 'Return recorded')} />
      )}
      {dlg?.kind === 'retire' && (
        <FormModal title={`Retire ${dlg.a.code}`} ok="Retire" onClose={close} fields={[{ n: 'note', l: 'Reason', req: true }]}
          onSubmit={(v) => act(() => post(`/assets/${dlg.a._id}/retire`, v), 'Asset retired')} />
      )}
      {dlg?.kind === 'history' && (
        <Modal title={`History: ${dlg.a.code}`} onClose={close}>
          <Table rows={[...dlg.a.history].reverse()} cols={[{ h: 'Date', f: (h: any) => fdate(h.on) }, { h: 'Action', k: 'action' }, { h: 'Condition', f: (h: any) => h.condition || '—' }, { h: 'Note', f: (h: any) => h.note || '' }]} />
        </Modal>
      )}
    </>
  );
}
