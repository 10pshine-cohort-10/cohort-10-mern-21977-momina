import { useState } from 'react';
import AuthForm from './components/AuthForm';
import NotesDashboard from './components/NotesDashboard';

export default function App() {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem('notes_token');
    const rawUser = localStorage.getItem('notes_user');
    return token ? { token, user: rawUser ? JSON.parse(rawUser) : null } : null;
  });

  const handleAuthSuccess = ({ token, user }) => {
    localStorage.setItem('notes_token', token);
    localStorage.setItem('notes_user', JSON.stringify(user));
    setAuth({ token, user });
  };

  const handleLogout = () => {
    localStorage.removeItem('notes_token');
    localStorage.removeItem('notes_user');
    setAuth(null);
  };

  if (!auth) {
    return <AuthForm onAuthSuccess={handleAuthSuccess} />;
  }

  const label = auth.user?.email || auth.user?.name || 'Account';
  const initial = label.charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <span className="brand-badge" aria-hidden="true">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
              <path d="M14 3v6h6" />
              <path d="M8 13h8" />
              <path d="M8 17h5" />
            </svg>
          </span>
          <h1 style={{ margin: 0 }}>Notes App</h1>
        </div>
        <div className="header-right">
          <span className="user-pill" title={label}>
            <span className="user-avatar" aria-hidden="true">{initial}</span>
            <span className="user-email">{label}</span>
          </span>
          <button type="button" className="secondary" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </header>

      <main className="notes-container">
        <NotesDashboard token={auth.token} />
      </main>
    </div>
  );
}