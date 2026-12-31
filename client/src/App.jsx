import { useEffect, useState } from 'react';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-12 w-12 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-lg">
                  {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
              <div>
                <h1 className="text-lg font-bold text-slate-900">{user.fullName}</h1>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Đăng xuất
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm text-slate-700">
            <div className="flex justify-between">
              <span className="text-slate-500">Mã sinh viên:</span>
              <strong>{user.studentId || 'Chưa cập nhật (Google)'}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Ngành học:</span>
              <strong>{user.major || 'Chưa cập nhật'}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vai trò:</span>
              <strong>{user.role}</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-500">Số dư ví UC:</span>
              <strong className="text-amber-600">{user.ucBalance} xu UC</strong>
            </div>
          </div>
        </div>
      </div>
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
