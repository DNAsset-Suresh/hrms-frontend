import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/auth';
import { post, ApiError } from '../services/api';
import logoDark from '../assets/dnasset-logo.png';
import logoWhite from '../assets/dnasset-logo-white.png';

function BrandLogo() {
  return (
    <span className="login-logo">
      <img className="logo-for-light" src={logoDark} alt="DNAsset" />
      <img className="logo-for-dark" src={logoWhite} alt="DNAsset" />
    </span>
  );
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="login-wrap">
      <div className="login-l">
        <div className="login-card">
          <BrandLogo />
          <div>
            <h1>Sign in</h1>
            <p className="muted">DNAsset HRMS · People &amp; HR</p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErr('');
              setBusy(true);
              try {
                await login(email, pw);
                nav(sp.get('next')?.startsWith('/') ? sp.get('next')! : '/', { replace: true });
              } catch (ex) {
                setErr(ex instanceof ApiError ? ex.message : 'Could not reach the server.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="fld"><label htmlFor="email">Work email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="fld"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
            {err && <div className="form-err" role="alert">{err}</div>}
            <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <p className="sm muted">New here or forgot your password? Ask HR for a one-time setup link. There are no shared or default passwords.</p>
        </div>
      </div>
      <div className="login-r">
        <h2>The Signature in Real Estate</h2>
        <ul>
          <li>Employee lifecycle: hire, onboard, attendance, leave, payroll, exit.</li>
          <li>Indian payroll with configurable PF, ESI, PT and TDS rules.</li>
          <li>HR, manager and employee workspaces with server-enforced access.</li>
        </ul>
      </div>
    </div>
  );
}

export function SetupPassword() {
  const [sp] = useSearchParams();
  const token = sp.get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  return (
    <div className="login-wrap">
      <div className="login-l">
        <div className="login-card">
          <BrandLogo />
          <h1>Set your password</h1>
          {done ? (
            <div className="alert good"><b>Password set.</b><span><Link to="/login">Sign in now</Link></span></div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (pw !== pw2) { setErr('Passwords do not match.'); return; }
                try { await post('/auth/setup', { token, password: pw }); setDone(true); } catch (ex) { setErr(ex instanceof ApiError ? ex.message : 'Could not reach the server.'); }
              }}
            >
              <div className="fld"><label htmlFor="p1">New password</label><input id="p1" type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} /><small>At least 10 characters with letters and numbers.</small></div>
              <div className="fld"><label htmlFor="p2">Confirm password</label><input id="p2" type="password" autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
              {!token && <div className="form-err">This link has no token. Ask HR for a new link.</div>}
              {err && <div className="form-err" role="alert">{err}</div>}
              <button className="btn primary" type="submit" disabled={!token}>Set password</button>
            </form>
          )}
        </div>
      </div>
      <div className="login-r"><h2>Welcome to DNAsset</h2><p>This link works once and expires in 7 days.</p></div>
    </div>
  );
}
