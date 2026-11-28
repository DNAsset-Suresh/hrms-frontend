import { useState } from 'react';
import { Async, Card, Pill } from '../../components/ui';
import { useAction, useGet } from '../../hooks/data';
import { post } from '../../services/api';
import { fdate } from '../../services/format';

export function PunchCard() {
  const q = useGet<any>('/attendance/today');
  const act = useAction();
  const [mode, setMode] = useState('Office');
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setErr('');
    try { await act(fn, msg); } catch (e: any) { setErr(e.message); }
  };
  return (
    <Card title="Today">
      <Async q={q}>
        {(d) => (
          <>
            <p className="muted sm">{fdate(d.date)} · server time {d.serverTime} IST</p>
            {d.record ? (
              <p>In {d.record.inTime || '—'} · Out {d.record.outTime || '—'} · {d.record.mode} <Pill>{d.record.status}</Pill></p>
            ) : (
              <div className="inline">
                <label htmlFor="mode">Work mode</label>
                <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option>Office</option><option>WFH</option><option>Client site</option>
                </select>
              </div>
            )}
            <div className="row">
              {!d.record && <button className="btn primary" onClick={() => run(() => post('/attendance/punch-in', { mode }), 'Punched in')}>Punch in</button>}
              {d.record && !d.record.outTime && <button className="btn primary" onClick={() => run(() => post('/attendance/punch-out'), 'Punched out')}>Punch out</button>}
              {d.record?.outTime && <span className="muted sm">Done for today.</span>}
            </div>
            {err && <div className="form-err" role="alert">{err}</div>}
          </>
        )}
      </Async>
    </Card>
  );
}
