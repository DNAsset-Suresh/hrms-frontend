import { useGet } from '../hooks/data';
import { Async, Card, HBars, Kpi, PageHead, Table } from '../components/ui';
import { saveBlob } from '../services/api';
import { fdate, fmonth, inr } from '../services/format';

function exportAnalyticsCsv(d: any) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines: string[] = [
    ['Section', 'Label', 'Value 1', 'Value 2'].map(esc).join(','),
    ['Summary', 'Headcount', d.headcount, d.asOf].map(esc).join(','),
    ...(d.byDept || []).map(([k, v]: [string, number]) => ['By Department', k, v, ''].map(esc).join(',')),
    ...(d.byState || []).map(([k, v]: [string, number]) => ['By Work State', k, v, ''].map(esc).join(',')),
    ...(d.costByDept || []).map(([k, v]: [string, number]) => ['Annual CTC (INR)', k, Math.round(v / 100), ''].map(esc).join(',')),
    ...(d.joinExit || []).map((r: any) => ['Joiners & Exits', r.month, r.joiners, r.exits].map(esc).join(',')),
    ...(d.payrollTrend || []).map((r: any) => ['Payroll Trend (INR)', r.period, Math.round(r.gross / 100), Math.round(r.net / 100)].map(esc).join(',')),
  ];
  saveBlob(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `analytics-${d.asOf || 'report'}.csv`);
}

export function Analytics() {
  const q = useGet<any>('/analytics');
  return (
    <>
      <PageHead title="Analytics" desc="" actions={q.data && <button type="button" className="btn sm" onClick={() => exportAnalyticsCsv(q.data)}>Export CSV</button>} />
      <Async q={q}>
        {(d) => (
          <>
            <div className="kpis">
              <Kpi label="Headcount" value={d.headcount} sub={`as of ${fdate(d.asOf)}`} />
              <Kpi label="Annual CTC" value={inr(d.costByDept.reduce((s: number, x: any) => s + x[1], 0))} sub="effective today" />
            </div>
            <div className="grid">
              <Card title="By department"><HBars data={d.byDept} /></Card>
              <Card title="By work state"><HBars data={d.byState} /></Card>
              <Card title="By tenure"><HBars data={d.byTenure} /></Card>
              <Card title="By gender"><HBars data={d.byGender} /></Card>
              <Card title="Annual CTC by department"><HBars data={d.costByDept} fmt={(v) => inr(v)} /></Card>
              <Card title="Recruitment funnel (all candidates)"><HBars data={d.funnel.map((f: any) => [f.stage, f.count])} /></Card>
              <Card title="Attendance trend, last 14 working days">
                <div className="vbars-wrap">
                  <div className="vbars" aria-label="Attendance percentage by day">
                    {d.attendanceTrend.map((t: any) => {
                      const pct = t.headcount ? Math.round((t.present / t.headcount) * 100) : 0;
                      return <div className="vb" key={t.date} title={`${fdate(t.date)}: ${t.present}/${t.headcount}`}><span>{pct}%</span><i style={{ height: `${pct}px` }} /><span>{t.date.slice(8)}</span></div>;
                    })}
                  </div>
                </div>
              </Card>
              <Card title="Joiners and exits, last 6 months">
                <Table cols={[{ h: 'Month', f: (r: any) => fmonth(r.month) }, { h: 'Joiners', k: 'joiners', num: true }, { h: 'Exits', k: 'exits', num: true }]} rows={d.joinExit} keyOf={(r: any) => r.month} />
              </Card>
              <Card title="Payroll trend (locked runs)">
                <Table cols={[{ h: 'Period', f: (r: any) => fmonth(r.period) }, { h: 'Gross', f: (r: any) => inr(r.gross), num: true }, { h: 'Net', f: (r: any) => inr(r.net), num: true }]} rows={d.payrollTrend} keyOf={(r: any) => r.period} empty="No locked payroll yet." />
              </Card>
            </div>
            <Card title="Definitions">
              <ul className="sm">{Object.entries(d.definitions).map(([k, v]) => <li key={k}><b>{k}</b>: {String(v)}</li>)}</ul>
            </Card>
          </>
        )}
      </Async>
    </>
  );
}
