import { useGet } from '../hooks/data';
import { Async, Card, HBars, Kpi, PageHead, Table } from '../components/ui';
import { fdate, fmonth, inr } from '../services/format';

export function Analytics() {
  const q = useGet<any>('/analytics');
  return (
    <>
      <PageHead title="Analytics" desc="Workforce analytics from stored records. Helpdesk and confidential case data are excluded." />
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
                <div className="vbars" aria-label="Attendance percentage by day">
                  {d.attendanceTrend.map((t: any) => {
                    const pct = t.headcount ? Math.round((t.present / t.headcount) * 100) : 0;
                    return <div className="vb" key={t.date} title={`${fdate(t.date)}: ${t.present}/${t.headcount}`}><span>{pct}%</span><i style={{ height: `${pct}px` }} /><span>{t.date.slice(8)}</span></div>;
                  })}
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
