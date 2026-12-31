import { useMemo, useState } from 'react';
import { registerStudent } from '../services/authService';

const PASSWORD_RULES = [
  { id: 'length', label: 'Ít nhất 8 ký tự', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'Ít nhất 1 chữ in hoa (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'Ít nhất 1 chữ thường (a-z)', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'Ít nhất 1 chữ số (0-9)', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'Ít nhất 1 ký tự đặc biệt (!@#$...)', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

const INITIAL_FORM = {
  studentId: '',
  email: '',
  fullName: '',
  major: '',
  password: '',
  confirmPassword: '',
};

function formatFullName(value) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(
      (word) =>
        word.charAt(0).toLocaleUpperCase('vi-VN') +
        word.slice(1).toLocaleLowerCase('vi-VN')
    )
    .join(' ');
}

export default function RegisterPage({ onSwitchToLogin }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [registeredUser, setRegisteredUser] = useState(null);

  const ruleResults = useMemo(
    () => PASSWORD_RULES.map((rule) => ({ ...rule, passed: rule.test(form.password) })),
    [form.password]
  );

  const strengthCount = useMemo(
    () => ruleResults.filter((r) => r.passed).length,
    [ruleResults]
  );

  const strengthMeta = useMemo(() => {
    if (!form.password) return { label: 'Chưa nhập', color: 'bg-slate-200', textColor: 'text-slate-500' };
    if (strengthCount <= 2) return { label: 'Yếu', color: 'bg-red-500', textColor: 'text-red-600' };
    if (strengthCount <= 4) return { label: 'Trung bình', color: 'bg-amber-500', textColor: 'text-amber-600' };
    return { label: 'Mạnh', color: 'bg-emerald-500', textColor: 'text-emerald-600' };
  }, [form.password, strengthCount]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let nextValue = value;

    if (name === 'studentId') {
      nextValue = value.replace(/\D/g, '').slice(0, 10);
    } else if (name === 'fullName' || name === 'major') {
      nextValue = value.replace(/[^\p{L}\s]/gu, '');
    }

    setForm((prev) => ({ ...prev, [name]: nextValue }));
    if (error) setError('');
  };

  const handleFullNameBlur = () => {
    if (!form.fullName.trim()) return;
    setForm((prev) => ({ ...prev, fullName: formatFullName(prev.fullName) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setRegisteredUser(null);

    const formattedFullName = formatFullName(form.fullName);
    const normalizedMajor = form.major.trim().replace(/\s+/g, ' ');

    if (
      !form.studentId.trim() ||
      !form.email.trim() ||
      !formattedFullName ||
      !normalizedMajor ||
      !form.password
    ) {
      setError('Vui lòng điền đầy đủ tất cả thông tin bắt buộc.');
      return;
    }

    if (!/^\d{10}$/.test(form.studentId.trim())) {
      setError('Mã sinh viên phải gồm đúng 10 chữ số.');
      return;
    }

    if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(formattedFullName)) {
      setError('Họ và tên chỉ được chứa chữ cái và khoảng trắng.');
      return;
    }

    if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedMajor)) {
      setError('Ngành học chỉ được chứa chữ cái và khoảng trắng.');
      return;
    }

    if (strengthCount < PASSWORD_RULES.length) {
      setError('Mật khẩu chưa đủ mạnh. Vui lòng đáp ứng đầy đủ 5 tiêu chí bên dưới.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      const data = await registerStudent({
        studentId: form.studentId.trim(),
        email: form.email.trim(),
        fullName: formattedFullName,
        major: form.major.trim(),
        password: form.password,
      });
      setRegisteredUser(data.user);
      setForm(INITIAL_FORM);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 mb-2">
            UniVerse QNU • Sinh viên
          </span>
          <h1 className="text-2xl font-bold text-slate-900">Đăng ký tài khoản mới</h1>
          <p className="text-sm text-slate-600 mt-1">
            Nhận ngay <strong className="text-amber-600">250 xu UC</strong> khởi tạo khi hoàn tất đăng ký.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {registeredUser && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <p className="font-semibold">Đăng ký tài khoản thành công!</p>
            <ul className="mt-2 space-y-1 text-emerald-700">
              <li>Họ tên: <strong>{registeredUser.fullName}</strong></li>
              <li>Mã sinh viên: <strong>{registeredUser.studentId}</strong></li>
              <li>Ngành học: <strong>{registeredUser.major}</strong></li>
              <li>Số dư ví: <strong>{registeredUser.ucBalance} xu UC</strong></li>
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="studentId" className="block text-sm font-medium text-slate-700 mb-1">
                Mã sinh viên <span className="text-red-500">*</span>
              </label>
              <input
                id="studentId"
                name="studentId"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.studentId}
                onChange={handleChange}
                placeholder="vd: 4551050001"
                autoComplete="username"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="vd: sinhvien@qnu.edu.vn"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-slate-700 mb-1">
              Họ và tên <span className="text-red-500">*</span>
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              value={form.fullName}
              onChange={handleChange}
              onBlur={handleFullNameBlur}
              placeholder="vd: Nguyễn Văn An"
              autoComplete="name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label htmlFor="major" className="block text-sm font-medium text-slate-700 mb-1">
              Ngành học <span className="text-red-500">*</span>
            </label>
            <input
              id="major"
              name="major"
              type="text"
              value={form.major}
              onChange={handleChange}
              placeholder="vd: Công nghệ thông tin"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Mật khẩu <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                {showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              </button>
            </div>
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={handleChange}
              placeholder="Nhập mật khẩu mạnh"
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />

            <div className="mt-2">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-500">Độ mạnh mật khẩu:</span>
                <span className={`font-semibold ${strengthMeta.textColor}`}>{strengthMeta.label}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${strengthMeta.color}`}
                  style={{ width: `${(strengthCount / PASSWORD_RULES.length) * 100}%` }}
                />
              </div>
              <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
                {ruleResults.map((rule) => (
                  <li
                    key={rule.id}
                    className={rule.passed ? 'text-emerald-600 font-medium' : 'text-slate-500'}
                  >
                    {rule.passed ? '✓' : '•'} {rule.label}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-1">
              Xác nhận mật khẩu <span className="text-red-500">*</span>
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Nhập lại mật khẩu"
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Đang tạo tài khoản...' : 'Đăng ký ngay'}
          </button>
        </form>

        {onSwitchToLogin && (
          <p className="mt-6 text-center text-sm text-slate-600">
            Đã có tài khoản?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Đăng nhập ngay
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
