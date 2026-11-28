import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useMe } from '../hooks/auth';
import { useGet } from '../hooks/data';
import { ROLE_LABEL } from '../services/format';
import logo from '../assets/dnasset-logo.png';

import type { Role } from '../types';
const ALL: Role[] = ['hr', 'manager', 'employee'];
const MG: Role[] = ['hr', 'manager'];
const HR: Role[] = ['hr'];
/** Navigation mirrors the reference. Hiding links is convenience only: the API enforces every permission. */
export const NAV: ([string] | [string, string, Role[], boolean?])[] = [
  ['Overview'], ['/', 'Dashboard', ALL], ['/me', 'My workspace', ALL, true], ['/approvals', 'Approvals', MG], ['/analytics', 'Analytics', HR],
  ['Talent'], ['/planning', 'Workforce planning', HR], ['/recruitment', 'Recruitment', HR], ['/onboarding', 'Onboarding', ALL], ['/employees', 'Employees', MG],
  ['Time'], ['/attendance', 'Attendance', ALL], ['/leave', 'Leave', ALL],
  ['Pay'], ['/payroll', 'Payroll', ALL], ['/compliance', 'Statutory compliance', HR], ['/compensation', 'Compensation & benefits', ALL], ['/expenses', 'Expenses', ALL],
  ['Growth'], ['/performance', 'Performance', ALL], ['/learning', 'Learning', ALL],
  ['Workplace'], ['/cases', 'Helpdesk & cases', ALL], ['/assets', 'Assets', ALL], ['/offboarding', 'Offboarding', ALL],
  ['System'], ['/audit', 'Audit log', HR], ['/settings', 'Settings & data', HR], ['/help', 'Help & acceptance tests', ALL],
];

function applyTheme(t: string) {
  if (t === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}

export function Layout() {
  const me = useMe();
  const { logout } = useAuth();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('hrms-theme') || 'system'; } catch { return 'system'; }
  });
  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem('hrms-theme', theme); } catch { /* preference only */ }
  }, [theme]);
  useEffect(() => setOpen(false), [loc.pathname]);
  const approvals = useGet<{ items: any[] }>(me.user.role !== 'employee' ? '/approvals' : null);
  const role = me.user.role;
  const name = me.employee?.name || me.user.displayName;
  const ini = name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const current = NAV.find((n) => n.length > 1 && (n[0] === loc.pathname || (n[0] !== '/' && loc.pathname.startsWith(n[0] + '/'))));
  let group = '';
  return (
    <div className={`layout ${open ? 'nav-open' : ''}`}>
      <a className="skip" href="#content">Skip to content</a>
      <aside className="side" aria-label="Modules">
        <div className="brand">
          <span className="logo-plate"><img src={logo} alt="DNAsset" /></span>
          <small>People &amp; HR</small>
        </div>
        <nav>
          {NAV.map((n) => {
            if (n.length === 1) { group = n[0]; return null; }
            const [path, label, roles, needsEmp] = n;
            if (!roles.includes(role) || (needsEmp && !me.employee)) return null;
            const g = group; group = '';
            const pend = path === '/approvals' && approvals.data?.items.length ? approvals.data.items.length : 0;
            return (
              <div key={path} style={{ display: 'contents' }}>
                {g && <div className="nav-g">{g}</div>}
                <NavLink to={path} end={path === '/'} className={({ isActive }) => `nav-i ${isActive ? 'on' : ''}`}>
                  {label}
                  {pend > 0 && <span className="badge" aria-label={`${pend} pending`}>{pend}</span>}
                </NavLink>
              </div>
            );
          })}
        </nav>
        <div className="side-foot">Data is stored in MongoDB Atlas · times in IST</div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="top">
          <button type="button" className="icon-btn menu" onClick={() => setOpen((o) => !o)} aria-label="Open menu" aria-expanded={open}>☰</button>
          <div className="crumb">{current ? current[1] : ''}</div>
          <span className="spacer" />
          <label className="sr-only" htmlFor="theme">Theme</label>
          <select id="theme" className="theme-btn" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="system">Auto theme</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
          <div className="who">
            <span className="avatar" aria-hidden>{ini}</span>
            <div>
              <b>{name}</b>
              <small>{ROLE_LABEL[role]}{me.employee ? ` · ${me.employee.code}` : ''}</small>
            </div>
          </div>
          <button type="button" className="btn sm" onClick={logout}>Sign out</button>
        </header>
        <main className="content" id="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
