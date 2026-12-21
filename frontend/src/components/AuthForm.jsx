import { useState } from 'react';
import { loginApi, signupApi } from '../api/auth';

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: '#e5e7eb' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  const levels = [
    { label: 'Too short', color: '#ef4444' },
    { label: 'Weak', color: '#f97316' },
    { label: 'Fair', color: '#eab308' },
    { label: 'Good', color: '#2563eb' },
    { label: 'Strong', color: '#16a34a' },
  ];
  return { score, ...levels[score] };
}

export default function AuthForm({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [focusedField, setFocusedField] = useState('');
  const [hoverBtn, setHoverBtn] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = getPasswordStrength(password);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setShowPassword(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload =
        mode === 'signup'
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const res = mode === 'signup' ? await signupApi(payload) : await loginApi(payload);
      const token = res.token || res.data?.token;
      const user = res.user || res.data?.user || { name: name.trim(), email: email.trim() };

      if (!token) {
        throw new Error('Authentication succeeded, but no token was returned.');
      }

      onAuthSuccess({ token, user });
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (field) => ({
    width: '100%',
    padding: field === 'password' ? '0.72rem 2.5rem 0.72rem 0.85rem' : '0.72rem 0.85rem',
    borderRadius: 10,
    border: `1.5px solid ${focusedField === field ? '#2563eb' : '#d1d5db'}`,
    boxShadow: focusedField === field ? '0 0 0 3px rgba(37, 99, 235, 0.14)' : 'none',
    outline: 'none',
    fontSize: '0.95rem',
    background: '#ffffff',
    color: '#111827',
    boxSizing: 'border-box',
    transition: 'border-color 0.18s ease, box-shadow 0.18s ease',
  });

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 64px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        background: 'radial-gradient(circle at top, #eff6ff 0%, #f8fafc 60%)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          padding: '2rem',
          border: '1px solid #e5e7eb',
          borderRadius: 16,
          background: '#ffffff',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.5rem', color: '#0f172a' }}>
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: '#64748b' }}>
            {mode === 'login'
              ? 'Sign in to access and manage your notes.'
              : 'Start organizing your notes, checklists, and snippets.'}
          </p>
        </div>

        {/* Segmented Mode Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 4,
            padding: 4,
            borderRadius: 10,
            background: '#f1f5f9',
            marginBottom: '1.25rem',
          }}
        >
          {['login', 'signup'].map((tab) => {
            const active = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => switchMode(tab)}
                style={{
                  padding: '0.55rem',
                  borderRadius: 8,
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  background: active ? '#ffffff' : 'transparent',
                  color: active ? '#2563eb' : '#475569',
                  boxShadow: active ? '0 1px 4px rgba(15, 23, 42, 0.08)' : 'none',
                  transition: 'all 0.18s ease',
                }}
              >
                {tab === 'login' ? 'Log In' : 'Sign Up'}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {mode === 'signup' && (
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField('')}
              required
              style={inputStyle('name')}
            />
          )}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField('')}
            required
            style={inputStyle('email')}
          />

          <div>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                onFocus={() => setFocusedField('password')}
                onBlur={() => {
                  setFocusedField('');
                  setCapsLock(false);
                }}
                required
                minLength={6}
                style={inputStyle('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '0.7rem',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: showPassword ? '#2563eb' : '#6b7280',
                  borderRadius: 6,
                  transition: 'color 0.15s ease',
                }}
              >
                {showPassword ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {capsLock && (
              <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: '#b45309' }}>
                Caps Lock is on
              </p>
            )}

            {mode === 'signup' && password.length > 0 && (
              <div style={{ marginTop: '0.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {[1, 2, 3, 4].map((bar) => (
                    <div
                      key={bar}
                      style={{
                        height: 4,
                        borderRadius: 999,
                        background: strength.score >= bar ? strength.color : '#e5e7eb',
                        transition: 'background 0.2s ease',
                      }}
                    />
                  ))}
                </div>
                <p style={{ margin: '0.3rem 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                  Strength: <strong style={{ color: strength.color }}>{strength.label}</strong>
                </p>
              </div>
            )}
          </div>

          {error && (
            <div
              style={{
                padding: '0.65rem 0.8rem',
                borderRadius: 10,
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                fontSize: '0.88rem',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            onMouseEnter={() => setHoverBtn(true)}
            onMouseLeave={() => setHoverBtn(false)}
            style={{
              marginTop: '0.2rem',
              padding: '0.78rem',
              borderRadius: 10,
              border: 'none',
              background: loading ? '#93c5fd' : hoverBtn ? '#1d4ed8' : '#2563eb',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              transform: hoverBtn && !loading ? 'translateY(-1px)' : 'none',
              boxShadow: hoverBtn && !loading ? '0 6px 16px rgba(37, 99, 235, 0.28)' : 'none',
              transition: 'all 0.18s ease',
            }}
          >
            {loading && (
              <span
                style={{
                  width: 15,
                  height: 15,
                  border: '2px solid rgba(255,255,255,0.4)',
                  borderTopColor: '#ffffff',
                  borderRadius: '50%',
                  display: 'inline-block',
                  animation: 'spin 0.7s linear infinite',
                }}
              />
            )}
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log In'
                : 'Create Account'}
          </button>
        </form>

        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );
}