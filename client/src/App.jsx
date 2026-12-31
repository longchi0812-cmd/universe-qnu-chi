import { useEffect, useState } from 'react';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import { getCurrentUser, TOKEN_STORAGE_KEY } from './services/authService';

function App() {
  const [view, setView] = useState('login');
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [oauthError, setOauthError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenFromUrl = params.get('token');
    const errorFromUrl = params.get('error');

    if (tokenFromUrl) {
      localStorage.setItem(TOKEN_STORAGE_KEY, tokenFromUrl);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (errorFromUrl) {
      setOauthError(errorFromUrl);
      window.history.replaceState({}, '', window.location.pathname);
    }

    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      setCheckingSession(false);
      return;
    }

    getCurrentUser()
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const handleLoginSuccess = (token, loggedInUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    setOauthError('');
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setView('login');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (user) {
    return (
      <ProfilePage
        initialUser={user}
        onUserUpdated={(updated) => setUser(updated)}
        onLogout={handleLogout}
      />
    );
  }

  if (view === 'register') {
    return <RegisterPage onSwitchToLogin={() => setView('login')} />;
  }

  if (view === 'forgot-password') {
    return <ForgotPasswordPage onSwitchToLogin={() => setView('login')} />;
  }

  return (
    <LoginPage
      oauthError={oauthError}
      onLoginSuccess={handleLoginSuccess}
      onSwitchToRegister={() => setView('register')}
      onSwitchToForgotPassword={() => setView('forgot-password')}
    />
  );
}

export default App;
