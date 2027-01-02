import { useEffect, useState } from 'react';
import AdminPage from './pages/AdminPage';
import AiTutorPage from './pages/AiTutorPage';
import CarpoolPage from './pages/CarpoolPage';
import ChatPage from './pages/ChatPage';
import ConductPage from './pages/ConductPage';
import CurriculumPage from './pages/CurriculumPage';
import DashboardPage from './pages/DashboardPage';
import DocumentsPage from './pages/DocumentsPage';
import EnrollmentPage from './pages/EnrollmentPage';
import ErrandsPage from './pages/ErrandsPage';
import FeedPage from './pages/FeedPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import FriendsPage from './pages/FriendsPage';
import GradesPage from './pages/GradesPage';
import LoginPage from './pages/LoginPage';
import MarketPage from './pages/MarketPage';
import ProfilePage from './pages/ProfilePage';
import QuizPage from './pages/QuizPage';
import RegisterPage from './pages/RegisterPage';
import ReputationPage from './pages/ReputationPage';
import SchedulePage from './pages/SchedulePage';
import SecondhandPage from './pages/SecondhandPage';
import SyncPage from './pages/SyncPage';
import TuitionPage from './pages/TuitionPage';
import WalletPage from './pages/WalletPage';
import { getCurrentUser, TOKEN_STORAGE_KEY } from './services/authService';
import {
  createChatSocket,
  fetchNotifications,
  markAllNotificationsRead,
} from './services/chatService';

function App() {
  const [view, setView] = useState('login');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [oauthError, setOauthError] = useState('');

  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [toastNotif, setToastNotif] = useState(null);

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

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!user || !token) {
      setSocket(null);
      return undefined;
    }

    fetchNotifications()
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadNotifCount(data.unreadCount || 0);
      })
      .catch(() => {});

    const s = createChatSocket(token);
    setSocket(s);

    s.on('presence:update', ({ onlineUserIds: ids }) => {
      setOnlineUserIds(ids || []);
    });

    s.on('notification:new', ({ notification }) => {
      setNotifications((prev) => [notification, ...prev].slice(0, 25));
      setUnreadNotifCount((prev) => prev + 1);
      setToastNotif(notification);
      setTimeout(() => {
        setToastNotif((curr) => (curr?.id === notification.id ? null : curr));
      }, 4500);
    });

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [user?.id]);

  const handleOpenNotifications = async () => {
    const nextOpen = !showNotifMenu;
    setShowNotifMenu(nextOpen);
    if (nextOpen && unreadNotifCount > 0) {
      setUnreadNotifCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await markAllNotificationsRead().catch(() => {});
    }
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
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold text-blue-700 text-base">UniVerse QNU</span>
            <nav className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'dashboard'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Tổng quan học vụ
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('curriculum')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'curriculum'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Chương trình đào tạo
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'schedule'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                TKB &amp; Lịch thi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('enrollment')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'enrollment'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Đăng ký học phần
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'grades'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bảng điểm &amp; Nợ môn
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('conduct')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'conduct'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Điểm rèn luyện
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tuition')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'tuition'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Học phí &amp; Ví UC
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'documents'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Thư viện tài liệu
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'feed'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bảng tin
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('friends')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'friends'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bạn bè
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'chat'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Nhắn tin
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('market')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'market'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Chợ tài liệu
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('errands')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'errands'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Nhờ đi hộ
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('secondhand')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'secondhand'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Chợ đồ cũ
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('carpool')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'carpool'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Đi chung xe
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'wallet'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Ví xu UC & Ledger
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ai')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'ai'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Trợ lý AI (Gemini)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sync')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'sync'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Đồng bộ QNU &amp; Classroom
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'quiz'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Ngân hàng Quiz
              </button>
              {user.role === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'admin'
                      ? 'bg-purple-600 text-white'
                      : 'text-purple-700 bg-purple-50 hover:bg-purple-100'
                  }`}
                >
                  Quản trị hệ thống
                </button>
              )}
              <div className="relative">
                <button
                  type="button"
                  onClick={handleOpenNotifications}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Thông báo {unreadNotifCount > 0 ? `(${unreadNotifCount})` : ''}
                </button>
                {showNotifMenu && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
                    <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                      Thông báo tức thì
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 text-center">
                          Chưa có thông báo nào.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setShowNotifMenu(false);
                              if (n.linkTab) setActiveTab(n.linkTab);
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50"
                          >
                            <p className="text-xs font-bold text-slate-900">{n.title}</p>
                            <p className="text-xs text-slate-600 line-clamp-2">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'profile'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Hồ sơ cá nhân
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reputation')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'reputation'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Check-in GPS & Uy tín
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
              >
                Đăng xuất
              </button>
            </nav>
          </div>
        </header>

        {toastNotif && (
          <div className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-blue-200 bg-white p-3.5 shadow-lg">
            <p className="text-xs font-bold text-blue-700">{toastNotif.title}</p>
            <p className="text-xs text-slate-700 mt-0.5">{toastNotif.body}</p>
          </div>
        )}

        {activeTab === 'dashboard' ? (
          <DashboardPage user={user} />
        ) : activeTab === 'curriculum' ? (
          <CurriculumPage user={user} />
        ) : activeTab === 'schedule' ? (
          <SchedulePage />
        ) : activeTab === 'enrollment' ? (
          <EnrollmentPage />
        ) : activeTab === 'grades' ? (
          <GradesPage />
        ) : activeTab === 'conduct' ? (
          <ConductPage />
        ) : activeTab === 'tuition' ? (
          <TuitionPage
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'documents' ? (
          <DocumentsPage user={user} />
        ) : activeTab === 'feed' ? (
          <FeedPage user={user} />
        ) : activeTab === 'friends' ? (
          <FriendsPage />
        ) : activeTab === 'chat' ? (
          <ChatPage user={user} socket={socket} onlineUserIds={onlineUserIds} />
        ) : activeTab === 'market' ? (
          <MarketPage
            user={user}
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'errands' ? (
          <ErrandsPage
            user={user}
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'secondhand' ? (
          <SecondhandPage
            user={user}
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'carpool' ? (
          <CarpoolPage
            user={user}
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'wallet' ? (
          <WalletPage
            onBalanceChange={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'ai' ? (
          <AiTutorPage />
        ) : activeTab === 'sync' ? (
          <SyncPage />
        ) : activeTab === 'quiz' ? (
          <QuizPage
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'admin' && user.role === 'ADMIN' ? (
          <AdminPage currentUser={user} />
        ) : activeTab === 'reputation' ? (
          <ReputationPage />
        ) : (
          <ProfilePage
            initialUser={user}
            onUserUpdated={(updated) => setUser(updated)}
          />
        )}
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
