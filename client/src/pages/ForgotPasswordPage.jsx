import { useMemo, useState } from 'react';
import {
  requestPasswordOtp,
  resetPasswordWithOtp,
  verifyResetOtp,
} from '../services/authService';

const PASSWORD_RULES = [
  { id: 'length', label: 'Ít nhất 8 ký tự', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'Ít nhất 1 chữ in hoa (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'Ít nhất 1 chữ thường (a-z)', test: (v) => /[a-z]/.test(v) },
  { id: 'digit', label: 'Ít nhất 1 chữ số (0-9)', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'Ít nhất 1 ký tự đặc biệt (!@#$...)', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export default function ForgotPasswordPage({ onSwitchToLogin }) {
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: new password, 4: done
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const ruleResults = useMemo(
    () => PASSWORD_RULES.map((rule) => ({ ...rule, passed: rule.test(newPassword) })),
    [newPassword]
  );

  const strengthCount = useMemo(
    () => ruleResults.filter((r) => r.passed).length,
    [ruleResults]
  );

  const strengthMeta = useMemo(() => {
    if (!newPassword) return { label: 'Chưa nhập', color: 'bg-slate-200', textColor: 'text-slate-500' };
    if (strengthCount <= 2) return { label: 'Yếu', color: 'bg-red-500', textColor: 'text-red-600' };
    if (strengthCount <= 4) return { label: 'Trung bình', color: 'bg-amber-500', textColor: 'text-amber-600' };
    return { label: 'Mạnh', color: 'bg-emerald-500', textColor: 'text-emerald-600' };
  }, [newPassword, strengthCount]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    setLoading(true);
    try {
      const data = await requestPasswordOtp(normalizedEmail);
      setInfoMessage(data.message);
      setStep(2);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Không thể gửi mã OTP lúc này. Vui lòng thử lại sau.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }

    setLoading(true);
    try {
      const data = await verifyResetOtp({
        email: email.trim(),
        otp: otp.trim(),
      });
      setInfoMessage(data.message);
      setStep(3);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Mã OTP không hợp lệ hoặc đã hết hạn.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (strengthCount < PASSWORD_RULES.length) {
      setError('Mật khẩu mới chưa đủ mạnh. Vui lòng đáp ứng đủ 5 tiêu chí.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      const data = await resetPasswordWithOtp({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      setInfoMessage(data.message);
      setStep(4);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể đặt lại mật khẩu. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 mb-2">
            UniVerse QNU • Khôi phục mật khẩu
          </span>
          <h1 className="text-2xl font-bold text-slate-900">Quên mật khẩu</h1>
          <p className="text-sm text-slate-600 mt-1">
            {step === 1 && 'Nhập email đã đăng ký để nhận mã OTP 6 chữ số.'}
            {step === 2 && `Nhập mã OTP 6 chữ số đã gửi tới ${email.trim()}.`}
            {step === 3 && 'Thiết lập mật khẩu mới cho tài khoản của bạn.'}
            {step === 4 && 'Mật khẩu của bạn đã được cập nhật thành công.'}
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

        {infoMessage && step !== 4 && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800"
          >
            {infoMessage}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
            <div>
              <label htmlFor="resetEmail" className="block text-sm font-medium text-slate-700 mb-1">
                Email đăng ký <span className="text-red-500">*</span>
              </label>
              <input
                id="resetEmail"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="vd: sinhvien@qnu.edu.vn"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Đang gửi mã OTP...' : 'Gửi mã OTP'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
            <div>
              <label htmlFor="otpCode" className="block text-sm font-medium text-slate-700 mb-1">
                Mã OTP (6 chữ số) <span className="text-red-500">*</span>
              </label>
              <input
                id="otpCode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (error) setError('');
                }}
                placeholder="Nhập 6 chữ số OTP"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-lg tracking-widest font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Đang xác minh...' : 'Xác minh OTP'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleRequestOtp}
              className="w-full rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Gửi lại mã OTP mới
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="newPassword" className="block text-sm font-medium text-slate-700">
                  Mật khẩu mới <span className="text-red-500">*</span>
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
                id="newPassword"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Nhập mật khẩu mới"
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
                <ul className="mt-2 grid grid-cols-1 gap-1 text-xs">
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
              <label htmlFor="confirmNewPassword" className="block text-sm font-medium text-slate-700 mb-1">
                Xác nhận mật khẩu mới <span className="text-red-500">*</span>
              </label>
              <input
                id="confirmNewPassword"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 text-center"
            >
              {infoMessage}
            </div>
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
            >
              Quay lại đăng nhập
            </button>
          </div>
        )}

        {step !== 4 && onSwitchToLogin && (
          <p className="mt-6 text-center text-sm text-slate-600">
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              ← Quay lại đăng nhập
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
