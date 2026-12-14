import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth, useMe } from '../hooks/auth';
import { useGet } from '../hooks/data';
import { initials, ROLE_LABEL, safeDisplayName } from '../services/format';
import { NotificationBell } from './NotificationBell';
import logo from '../assets/dnasset-logo-white.png';
import {
  ChevronDownIcon,
  HelpCircleIcon,
  LogOutIcon,
  MenuIcon,
  MoonIcon,
  NavIcon,
  SettingsIcon,
  SunIcon,
  UserCircleIcon,
  XIcon,
} from './Icons';

import type { Me, PermissionModule, Role } from '../types';
const ALL: Role[] = ['hr', 'manager', 'employee'];
const MG: Role[] = ['hr', 'manager'];
const HR: Role[] = ['hr'];

const ROUTE_PERM: Partial<Record<string, PermissionModule>> = {
  '/employees': 'employees',
  '/employees/profiles': 'employees',
  '/planning': 'employees',
  '/recruitment': 'recruitment',
  '/onboarding': 'onboarding_offboarding',
  '/offboarding': 'onboarding_offboarding',
  '/attendance': 'attendance',
  '/work-locations': 'hr_settings',
  '/leave': 'leave',
  '/payroll': 'payroll',
  '/compliance': 'payroll',
  '/compensation': 'payroll',
  '/tasks': 'tasks',
  '/work-reports': 'tasks',
  '/analytics': 'reports_analytics',
  '/team-reports': 'reports_analytics',
  '/audit': 'reports_analytics',
  '/cases': 'helpdesk',
  '/settings': 'hr_settings',
};

export function canViewNav(me: Me, path: string): boolean {
  if (me.user.role !== 'hr' || me.user.isSuperAdmin || !me.user.modulePermissions) return true;
  const mod = ROUTE_PERM[path];
  if (!mod) return true;
  return Boolean(me.user.modulePermissions[mod]?.view);
}
/** Navigation mirrors the reference. Hiding links is convenience only: the API enforces every permission. */
export const NAV: ([string] | [string, string, Role[], boolean?])[] = [
  ['Overview'], ['/', 'Dashboard', ALL], ['/me', 'My workspace', ALL, true], ['/approvals', 'Approvals', MG], ['/interviews', 'Interviews', ['manager']],
  ['Work Management'], ['/tasks', 'Tasks', ALL], ['/work-reports', 'Work progress & issues', ALL],
  ['Reports & Analytics'], ['/team-reports', 'Team reports', MG], ['/analytics', 'Analytics', HR],
  ['Talent'], ['/planning', 'Workforce planning', HR], ['/recruitment', 'Recruitment', HR], ['/onboarding', 'Onboarding', ALL], ['/employees/profiles', 'Employee profiles', ALL],
  ['Time'], ['/attendance', 'Attendance', ALL], ['/work-locations', 'Work locations', HR], ['/leave', 'Leave', ALL],
  ['Pay'], ['/payroll', 'Payroll', ALL], ['/compliance', 'Statutory compliance', HR], ['/compensation', 'Compensation & benefits', ALL], ['/expenses', 'Expenses', ALL],
  ['Growth'], ['/performance', 'Performance', ALL], ['/learning', 'Learning', ALL],
  ['Workplace'], ['/cases', 'Helpdesk & cases', ALL], ['/assets', 'Assets', ALL], ['/offboarding', 'Offboarding', ALL],
  ['System'], ['/audit', 'Audit log', HR], ['/settings', 'Settings & data', HR], ['/help', 'Help & acceptance tests', ALL],
];

type Theme = 'light' | 'dark';

function resolveInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('hrms-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* preference only */ }
  return 'dark';
}

function applyTheme(t: Theme) {
  document.documentElement.setAttribute('data-theme', t);
}

export function Layout() {
  const me = useMe();
  const { logout } = useAuth();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(resolveInitialTheme);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ x: number; y: number; edge: boolean } | null>(null);

  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem('hrms-theme', theme); } catch { /* preference only */ }
  }, [theme]);

  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [loc.pathname]);

  useEffect(() => {
    if (!open) return;
    const isMobile = window.matchMedia('(max-width: 900px)').matches;
    const prevOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      if (isMobile) document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!window.matchMedia('(max-width: 900px)').matches || e.touches.length !== 1) {
      swipeRef.current = null;
      return;
    }
    const t = e.touches[0];
    swipeRef.current = { x: t.clientX, y: t.clientY, edge: t.clientX <= 36 };
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dy) > Math.abs(dx) * 0.7) return;
    if (!open && start.edge && dx > 60) setOpen(true);
    else if (open && dx < -60) setOpen(false);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const approvals = useGet<{ items: any[] }>(me.user.role !== 'employee' ? '/approvals' : null);
  const role = me.user.role;
  const rawName = me.employee?.name || me.user.displayName;
  const name = safeDisplayName(rawName, role);
  const ini = initials(rawName, role);
  let group = '';

  return (
    <div
      className={`layout ${open ? 'nav-open' : ''} ${collapsed ? 'nav-collapsed' : ''}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <a className="skip" href="#content">Skip to content</a>
      <aside className="side" aria-label="Modules">
        <div className="side-head">
          <Link className="brand" to="/" aria-label="Go to home page">
            <img className="brand-logo" src={logo} alt="DNAsset" />
            <small>People &amp; HR</small>
          </Link>
          <button
            type="button"
            className="icon-btn side-close"
            onClick={() => {
              if (window.matchMedia('(max-width: 900px)').matches) setOpen(false);
              else setCollapsed((c) => !c);
            }}
            aria-label={collapsed ? 'Expand navigation menu' : 'Close navigation menu'}
            title={collapsed ? 'Expand menu' : 'Collapse menu'}
          >
            {collapsed ? <MenuIcon size={17} /> : <XIcon size={17} />}
          </button>
        </div>
        <nav>
          {NAV.map((n) => {
            if (n.length === 1) { group = n[0]; return null; }
            const [path, label, roles, needsEmp] = n;
            if (!roles.includes(role) || (needsEmp && !me.employee) || !canViewNav(me, path)) return null;
            const g = group; group = '';
            const displayLabel = path === '/onboarding' && role === 'employee' ? 'Joining Checklist' : label;
            const pend = path === '/approvals' && approvals.data?.items.length ? approvals.data.items.length : 0;
            return (
              <div key={path} style={{ display: 'contents' }}>
                {g && <div className="nav-g">{g}</div>}
                <NavLink
                  to={path}
                  end={path === '/' || path === '/employees'}
                  data-tooltip={collapsed ? displayLabel : undefined}
                  aria-label={collapsed ? displayLabel : undefined}
                  className={({ isActive }) => `nav-i ${isActive ? 'on' : ''}`}
                >
                  <span className="nav-l">
                    <NavIcon path={path} size={17} />
                    <span className="nav-lbl">{displayLabel}</span>
                  </span>
                  {pend > 0 && <span className="badge" aria-label={`${pend} pending`}>{pend}</span>}
                </NavLink>
              </div>
            );
          })}
        </nav>
        <div className="side-bottom">
          <div className="side-art" aria-hidden="true">
            <svg viewBox="0 0 180 68" fill="none">
              <path d="M12 58h156" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
              <circle cx="46" cy="28" r="8" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
              <path d="M31 58c0-9 6.7-15 15-15s15 6 15 15" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
              <circle cx="90" cy="24" r="9.5" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
              <path d="M72 58c0-10.5 8-17 18-17s18 6.5 18 17" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" />
              <circle cx="134" cy="28" r="8" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
              <path d="M119 58c0-9 6.7-15 15-15s15 6 15 15" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" />
            </svg>
          </div>

        </div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <div className="main">
        <header className="top">
          <button
            type="button"
            className="icon-btn menu"
            onClick={() => {
              if (window.matchMedia('(max-width: 900px)').matches) setOpen((o) => !o);
              else setCollapsed((c) => !c);
            }}
            aria-label="Open navigation menu"
            aria-expanded={open || !collapsed}
          >
            <MenuIcon size={19} />
          </button>
          <span className="spacer" />
          <button
            type="button"
            className="btn sm theme-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <MoonIcon size={14} /> : <SunIcon size={14} />}
            <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>
          <NotificationBell />
          <div className="user-wrap" ref={userMenuRef}>
            <button
              type="button"
              className="user-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="User account menu"
            >
              <span className="avatar" aria-hidden="true">{ini}</span>
              <span className="who-txt">
                <b>{name}</b>
                <small>{ROLE_LABEL[role]}{me.employee ? ` · ${me.employee.code}` : ''}</small>
              </span>
              <ChevronDownIcon size={14} className={`user-chev ${menuOpen ? 'open' : ''}`} />
            </button>
            {menuOpen && (
              <div className="user-menu" role="menu">
                <div className="user-menu-head">
                  <b>{name}</b>
                  <small>{me.user.email}</small>
                  <span className="user-role-tag">{ROLE_LABEL[role]}{me.employee ? ` · ${me.employee.code}` : ''}</span>
                </div>
                {me.employee && (
                  <Link className="user-menu-item" to="/me" role="menuitem" onClick={() => setMenuOpen(false)}>
                    <UserCircleIcon size={15} />
                    <span>My workspace</span>
                  </Link>
                )}
                {role === 'hr' && (
                  <Link className="user-menu-item" to="/settings" role="menuitem" onClick={() => setMenuOpen(false)}>
                    <SettingsIcon size={15} />
                    <span>Settings &amp; data</span>
                  </Link>
                )}
                <Link className="user-menu-item" to="/help" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <HelpCircleIcon size={15} />
                  <span>Help &amp; acceptance tests</span>
                </Link>
                <div className="user-menu-sep" />
                <button
                  type="button"
                  className="user-menu-item"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); logout(); }}
                >
                  <LogOutIcon size={15} />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="content" id="content" tabIndex={-1}>
          <div key={loc.pathname.split('/')[1] || 'home'} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
