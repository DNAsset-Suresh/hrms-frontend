import { Async } from '../../components/ui';
import { useGet } from '../../hooks/data';

export function Balances({ employeeId }: { employeeId?: string }) {
  const q = useGet<any>(`/leave/balances${employeeId ? `?employeeId=${employeeId}` : ''}`);
  return (
    <Async q={q}>
      {(d) => (
        <div className="bal">
          {Object.entries(d.balances).map(([k, b]: any) => (
            <div key={k}>
              <span>{LEAVE_TYPES[k]} · {d.year}</span>
              <b>{b.balance ?? '∞'}</b>
              <span>{b.entitlement != null ? `of ${b.entitlement} · ` : ''}used {b.used} · pending {b.pending}</span>
            </div>
          ))}
        </div>
      )}
    </Async>
  );
}
export const LEAVE_TYPES: Record<string, string> = { CL: 'Casual leave', SL: 'Sick leave', EL: 'Earned leave', LOP: 'Loss of pay' };
