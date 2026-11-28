import type { JSX } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/auth';
import { Layout, NAV } from './components/Layout';
import { useMe } from './hooks/auth';
import { Loading } from './components/ui';
import { Login, SetupPassword } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { MyWorkspace } from './pages/MyWorkspace';
import { Approvals } from './pages/Approvals';
import { Analytics } from './pages/Analytics';
import { Planning } from './pages/Planning';
import { Recruitment } from './pages/Recruitment';
import { Onboarding } from './pages/Onboarding';
import { Employees } from './pages/Employees';
import { Attendance } from './pages/Attendance';
import { Leave } from './pages/Leave';
import { Payroll, PayslipPage } from './pages/Payroll';
import { Compliance } from './pages/Compliance';
import { Compensation } from './pages/Compensation';
import { Expenses } from './pages/Expenses';
import { Performance } from './pages/Performance';
import { Learning } from './pages/Learning';
import { Cases } from './pages/Cases';
import { Assets } from './pages/Assets';
import { Offboarding } from './pages/Offboarding';
import { Audit } from './pages/Audit';
import { Settings } from './pages/Settings';
import { Help } from './pages/Help';

function Protected() {
  const { me, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="login-wrap"><Loading /></div>;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <Layout />;
}

/** Shows a clear message for screens outside the user's role. The API still enforces access on every request. */
function Gate({ path, children }: { path: string; children: JSX.Element }) {
  const me = useMe();
  const item = NAV.find((n) => n[0] === path);
  if (item && item.length > 1 && !(item[2] as string[]).includes(me.user.role)) return <div className="alert warn" role="alert"><b>Not available for your role</b><span>This screen is for {(item[2] as string[]).map((r) => ({ hr: 'HR admins', manager: 'managers', employee: 'employees' })[r]).join(' and ')}.</span></div>;
  return children;
}

function NotFound() {
  return <div className="empty">Page not found. <a href="/">Go to the dashboard</a>.</div>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/setup-password" element={<SetupPassword />} />
      <Route element={<Protected />}>
        <Route index element={<Dashboard />} />
        <Route path="me" element={<Gate path="/me"><MyWorkspace /></Gate>} />
        <Route path="approvals" element={<Gate path="/approvals"><Approvals /></Gate>} />
        <Route path="analytics" element={<Gate path="/analytics"><Analytics /></Gate>} />
        <Route path="planning" element={<Gate path="/planning"><Planning /></Gate>} />
        <Route path="recruitment" element={<Gate path="/recruitment"><Recruitment /></Gate>} />
        <Route path="onboarding" element={<Gate path="/onboarding"><Onboarding /></Gate>} />
        <Route path="employees" element={<Gate path="/employees"><Employees /></Gate>} />
        <Route path="attendance" element={<Gate path="/attendance"><Attendance /></Gate>} />
        <Route path="leave" element={<Gate path="/leave"><Leave /></Gate>} />
        <Route path="payroll" element={<Gate path="/payroll"><Payroll /></Gate>} />
        <Route path="payroll/payslip/:id" element={<PayslipPage />} />
        <Route path="compliance" element={<Gate path="/compliance"><Compliance /></Gate>} />
        <Route path="compensation" element={<Gate path="/compensation"><Compensation /></Gate>} />
        <Route path="expenses" element={<Gate path="/expenses"><Expenses /></Gate>} />
        <Route path="performance" element={<Gate path="/performance"><Performance /></Gate>} />
        <Route path="learning" element={<Gate path="/learning"><Learning /></Gate>} />
        <Route path="cases" element={<Gate path="/cases"><Cases /></Gate>} />
        <Route path="assets" element={<Gate path="/assets"><Assets /></Gate>} />
        <Route path="offboarding" element={<Gate path="/offboarding"><Offboarding /></Gate>} />
        <Route path="audit" element={<Gate path="/audit"><Audit /></Gate>} />
        <Route path="settings" element={<Gate path="/settings"><Settings /></Gate>} />
        <Route path="help" element={<Gate path="/help"><Help /></Gate>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
