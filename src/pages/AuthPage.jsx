import React, { useId, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { api } from '../api';
import { pushToast, setUser } from '../store';
import { EyeIcon, EyeOffIcon, LogoIcon } from '../components/Icons';

export default function AuthPage({ register = false }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const prefix = useId();

  const errors = {};
  if (register && !form.name.trim()) {
    errors.name = 'Full name is required.';
  }
  if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (form.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    setApiError('');

    if (Object.keys(errors).length > 0) {
      return;
    }

    setBusy(true);
    try {
      if (register) {
        const res = await api.register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        if (res.user) {
          dispatch(setUser(res.user));
          dispatch(pushToast({ type: 'success', message: `Welcome to TaskFlow, ${res.user.name}` }));
          navigate('/dashboard');
        } else {
          dispatch(pushToast({ type: 'success', message: 'Account created. Please sign in.' }));
          navigate('/login');
        }
      } else {
        const user = await api.login({
          email: form.email.trim(),
          password: form.password,
        });
        dispatch(setUser(user));
        dispatch(pushToast({ type: 'success', message: `Welcome back, ${user?.name || user?.email}` }));
        navigate('/dashboard');
      }
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#FFF9F0] px-4 py-8">
      <div className="tf-page-enter grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#EDE4D6] bg-white shadow-[0_20px_50px_-20px_rgba(41,40,58,0.14)] lg:grid-cols-5">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#E5DDF8] via-[#FFF3EC] to-[#C5E8D5] p-8 text-[#29283A] lg:col-span-2 lg:flex">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#29283A] text-white">
              <LogoIcon />
            </span>
            <span className="text-lg font-extrabold tracking-tight">TaskFlow</span>
          </div>

          <div className="space-y-4">
            <span className="inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#4A3780]">
              Creative Kanban Workspace
            </span>
            <h2 className="text-2xl font-extrabold leading-snug tracking-tight">
              Organize sprints, collaborate live, and ship on schedule.
            </h2>
            <p className="text-sm leading-relaxed text-[#4E4B63]">
              Real-time workspace boards, subtask checklists, team roles, and live productivity analytics.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#FFD5C2]/80 p-3 text-center">
              <p className="text-[11px] font-bold text-[#8D3E25]">Pending</p>
            </div>
            <div className="rounded-2xl bg-[#C9B8F5]/80 p-3 text-center">
              <p className="text-[11px] font-bold text-[#3E2F6B]">Processing</p>
            </div>
            <div className="rounded-2xl bg-[#C5E8D5]/90 p-3 text-center">
              <p className="text-[11px] font-bold text-[#1F5B3F]">Done</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:col-span-3">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#C9B8F5] to-[#FFD5C2] text-[#29283A]">
              <LogoIcon />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-[#29283A]">TaskFlow</span>
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#29283A] lg:mt-0">
            {register ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-[#6B6880]">
            {register
              ? 'Set up your personal profile to join or create workspaces.'
              : 'Sign in with your TaskFlow credentials to continue.'}
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {register && (
              <div>
                <label htmlFor={`${prefix}-name`} className="block text-sm font-semibold text-[#29283A]">
                  Full name
                </label>
                <input
                  id={`${prefix}-name`}
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.name}
                  aria-invalid={Boolean(touched.name && errors.name)}
                  aria-describedby={touched.name && errors.name ? `${prefix}-name-err` : undefined}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Yashwanth"
                  className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9B8F5]/50"
                />
                {touched.name && errors.name && (
                  <p id={`${prefix}-name-err`} role="alert" className="mt-1 text-xs font-medium text-[#8A2B21]">
                    {errors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor={`${prefix}-email`} className="block text-sm font-semibold text-[#29283A]">
                Email address
              </label>
              <input
                id={`${prefix}-email`}
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
                value={form.email}
                aria-invalid={Boolean(touched.email && errors.email)}
                aria-describedby={touched.email && errors.email ? `${prefix}-email-err` : undefined}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="you@company.com"
                className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9B8F5]/50"
              />
              {touched.email && errors.email && (
                <p id={`${prefix}-email-err`} role="alert" className="mt-1 text-xs font-medium text-[#8A2B21]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${prefix}-password`} className="block text-sm font-semibold text-[#29283A]">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id={`${prefix}-password`}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={6}
                  required
                  value={form.password}
                  aria-invalid={Boolean(touched.password && errors.password)}
                  aria-describedby={`${prefix}-pw-hint${touched.password && errors.password ? ` ${prefix}-pw-err` : ''}`}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] py-2.5 pl-3.5 pr-11 text-sm text-[#29283A] focus:border-[#8B73D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9B8F5]/50"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-1 flex items-center rounded-lg px-2.5 text-[#6B6880] hover:text-[#29283A]"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              <p id={`${prefix}-pw-hint`} className="mt-1 text-xs text-[#6B6880]">
                Minimum 6 characters.
              </p>
              {touched.password && errors.password && (
                <p id={`${prefix}-pw-err`} role="alert" className="mt-1 text-xs font-medium text-[#8A2B21]">
                  {errors.password}
                </p>
              )}
            </div>

            {apiError && (
              <div role="alert" className="rounded-xl border border-[#F5AFA3] bg-[#FFF0EE] px-3.5 py-2.5 text-sm font-medium text-[#8A2B21]">
                {apiError}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#6E56CF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.99] disabled:opacity-50"
            >
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#6B6880]">
            {register ? 'Already have an account? ' : 'New to TaskFlow? '}
            <NavLink
              to={register ? '/login' : '/register'}
              className="font-bold text-[#6E56CF] hover:underline"
            >
              {register ? 'Sign in' : 'Create an account'}
            </NavLink>
          </p>
        </div>
      </div>
    </div>
  );
}
