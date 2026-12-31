import { useEffect, useRef, useState } from 'react';
import ImageCropModal from '../components/ImageCropModal';
import {
  getMyProfile,
  resolveMediaUrl,
  updateMyProfile,
  uploadProfileMedia,
} from '../services/profileService';

function formatDateInput(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatFullName(value) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(
      (w) =>
        w.charAt(0).toLocaleUpperCase('vi-VN') +
        w.slice(1).toLocaleLowerCase('vi-VN')
    )
    .join(' ');
}

export default function ProfilePage({ initialUser, onUserUpdated, onLogout }) {
  const [profile, setProfile] = useState(initialUser);
  const [form, setForm] = useState({
    fullName: initialUser?.fullName || '',
    email: initialUser?.email || '',
    major: initialUser?.major || '',
    hometown: initialUser?.hometown || '',
    dateOfBirth: formatDateInput(initialUser?.dateOfBirth),
    gender: initialUser?.gender || '',
    showEmail: initialUser?.showEmail ?? true,
    showHometown: initialUser?.showHometown ?? true,
    showDateOfBirth: initialUser?.showDateOfBirth ?? true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cropState, setCropState] = useState({ file: null, type: 'avatar' });

  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const syncFormFromUser = (u) => {
    setProfile(u);
    setForm({
      fullName: u.fullName || '',
      email: u.email || '',
      major: u.major || '',
      hometown: u.hometown || '',
      dateOfBirth: formatDateInput(u.dateOfBirth),
      gender: u.gender || '',
      showEmail: u.showEmail ?? true,
      showHometown: u.showHometown ?? true,
      showDateOfBirth: u.showDateOfBirth ?? true,
    });
    if (onUserUpdated) onUserUpdated(u);
  };

  useEffect(() => {
    getMyProfile()
      .then((data) => syncFormFromUser(data.user))
      .catch((err) => {
        setError(
          err?.response?.data?.message || 'Không thể tải dữ liệu hồ sơ cá nhân.'
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const handleFieldChange = (e) => {
    const { name, value, type, checked } = e.target;
    let nextVal = type === 'checkbox' ? checked : value;
    if (name === 'fullName' || name === 'major') {
      nextVal = value.replace(/[^\p{L}\s]/gu, '');
    }
    setForm((prev) => ({ ...prev, [name]: nextVal }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleSelectImage = (type, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.');
      return;
    }
    setError('');
    setSuccess('');
    setCropState({ file, type });
  };

  const handleConfirmCrop = async (blob) => {
    setError('');
    try {
      const data = await uploadProfileMedia(cropState.type, blob);
      syncFormFromUser(data.user);
      setSuccess(data.message);
      setCropState({ file: null, type: 'avatar' });
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải ảnh lên máy chủ.'
      );
      setCropState({ file: null, type: 'avatar' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const formattedName = formatFullName(form.fullName);
    const normalizedMajor = form.major.trim().replace(/\s+/g, ' ');

    if (!formattedName) {
      setError('Họ và tên không được để trống.');
      return;
    }
    if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(formattedName)) {
      setError('Họ và tên chỉ được chứa chữ cái và khoảng trắng.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Địa chỉ email không hợp lệ.');
      return;
    }
    if (normalizedMajor && !/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedMajor)) {
      setError('Ngành học chỉ được chứa chữ cái và khoảng trắng.');
      return;
    }

    setSaving(true);
    try {
      const data = await updateMyProfile({
        fullName: formattedName,
        email: form.email.trim(),
        major: normalizedMajor,
        hometown: form.hometown.trim(),
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || '',
        showEmail: form.showEmail,
        showHometown: form.showHometown,
        showDateOfBirth: form.showDateOfBirth,
      });
      syncFormFromUser(data.user);
      setSuccess(data.message);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể cập nhật thông tin hồ sơ.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải trang cá nhân...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="relative h-44 sm:h-56 bg-gradient-to-r from-blue-600 to-indigo-600">
            {profile?.coverUrl && (
              <img
                src={resolveMediaUrl(profile.coverUrl)}
                alt="Ảnh bìa"
                className="w-full h-full object-cover"
              />
            )}
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleSelectImage('cover', e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="absolute right-4 top-4 z-20 rounded-lg bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900/90 backdrop-blur cursor-pointer"
            >
              Đổi ảnh bìa
            </button>
          </div>

          <div className="px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative">
              <div className="flex items-end gap-4">
                <div className="relative">
                  {profile?.avatarUrl ? (
                    <img
                      src={resolveMediaUrl(profile.avatarUrl)}
                      alt={profile.fullName}
                      className="h-24 w-24 rounded-full object-cover border-4 border-white shadow-md bg-white"
                    />
                  ) : (
                    <div className="h-24 w-24 rounded-full border-4 border-white shadow-md bg-blue-100 text-blue-700 font-bold text-3xl flex items-center justify-center">
                      {profile?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleSelectImage('avatar', e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-blue-700"
                  >
                    Sửa
                  </button>
                </div>

                <div className="pb-1">
                  <h1 className="text-xl font-bold text-slate-900">
                    {profile?.fullName}
                  </h1>
                  <p className="text-xs text-slate-500">
                    MSSV: <strong>{profile?.studentId || 'Chưa cập nhật'}</strong> •{' '}
                    <span className="text-amber-600 font-semibold">
                      {profile?.ucBalance ?? 0} xu UC
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="self-start sm:self-auto rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {success}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          noValidate
        >
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Thông tin cá nhân
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Họ và tên <span className="text-red-500">*</span>
                </label>
                <input
                  name="fullName"
                  type="text"
                  value={form.fullName}
                  onChange={handleFieldChange}
                  onBlur={() =>
                    form.fullName.trim() &&
                    setForm((prev) => ({
                      ...prev,
                      fullName: formatFullName(prev.fullName),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Ngành học
                </label>
                <input
                  name="major"
                  type="text"
                  value={form.major}
                  onChange={handleFieldChange}
                  placeholder="vd: Công nghệ thông tin"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Quê quán
                </label>
                <input
                  name="hometown"
                  type="text"
                  value={form.hometown}
                  onChange={handleFieldChange}
                  placeholder="vd: Bình Định"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Ngày sinh
                </label>
                <input
                  name="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Giới tính
                </label>
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleFieldChange}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">-- Chọn giới tính --</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {saving ? 'Đang lưu thay đổi...' : 'Lưu thông tin hồ sơ'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Quyền riêng tư hiển thị
            </h2>
            <p className="text-xs text-slate-500">
              Chọn các thông tin được phép hiển thị công khai với sinh viên khác.
            </p>

            <label className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 cursor-pointer">
              <span className="text-sm text-slate-700">Hiển thị Email</span>
              <input
                type="checkbox"
                name="showEmail"
                checked={form.showEmail}
                onChange={handleFieldChange}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 cursor-pointer">
              <span className="text-sm text-slate-700">Hiển thị Quê quán</span>
              <input
                type="checkbox"
                name="showHometown"
                checked={form.showHometown}
                onChange={handleFieldChange}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
              <span className="text-sm text-slate-700">Hiển thị Ngày sinh</span>
              <input
                type="checkbox"
                name="showDateOfBirth"
                checked={form.showDateOfBirth}
                onChange={handleFieldChange}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Xem trước công khai:</p>
              <p>Email: {form.showEmail ? form.email || '—' : 'Đã ẩn'}</p>
              <p>Quê quán: {form.showHometown ? form.hometown || '—' : 'Đã ẩn'}</p>
              <p>
                Ngày sinh:{' '}
                {form.showDateOfBirth ? form.dateOfBirth || '—' : 'Đã ẩn'}
              </p>
            </div>
          </div>
        </form>
      </div>

      {cropState.file && (
        <ImageCropModal
          file={cropState.file}
          type={cropState.type}
          onCancel={() => setCropState({ file: null, type: 'avatar' })}
          onConfirm={handleConfirmCrop}
        />
      )}
    </div>
  );
}
