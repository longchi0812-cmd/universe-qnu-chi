const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');
const {
  getAdminOverview,
  createUserByAdmin,
  updateUserRole,
  deleteUserAccount,
} = require('../services/adminService');
const {
  getAdminScheduleOverview,
  autoScheduleAllClasses,
} = require('../services/autoScheduleService');
const {
  getAdminGradeRecords,
  importGradesBatch,
} = require('../services/adminGradesService');
const {
  getModerationOverview,
  resolvePostReport,
  deleteViolatingPost,
  deleteViolatingSecondhandItem,
  broadcastNotification,
  auditCryptoLedger,
} = require('../services/adminModerationService');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', async (req, res) => {
  try {
    const data = await getAdminOverview(req.query.q);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Admin overview error:', error);
    return res.status(500).json({ message: 'Không thể tải thống kê quản trị.' });
  }
});

router.post('/users', async (req, res) => {
  try {
    const user = await createUserByAdmin(req.body || {});
    return res.status(201).json({
      message: `Đã thêm tài khoản ${user.fullName} thành công.`,
      user,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Admin create user error:', error);
    return res.status(500).json({ message: 'Không thể thêm tài khoản mới.' });
  }
});

router.patch('/users/:id/role', async (req, res) => {
  try {
    const user = await updateUserRole(req.user.sub, req.params.id, req.body?.role);
    return res.status(200).json({
      message: `Đã cập nhật quyền tài khoản ${user.fullName} thành ${user.role}.`,
      user,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Admin update role error:', error);
    return res.status(500).json({ message: 'Không thể cập nhật quyền tài khoản.' });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    const result = await deleteUserAccount(req.user.sub, req.params.id);
    return res.status(200).json({
      message: `Đã xóa tài khoản ${result.deletedName}.`,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Admin delete user error:', error);
    return res.status(500).json({ message: 'Không thể xóa tài khoản.' });
  }
});

router.get('/schedule', async (req, res) => {
  try {
    const data = await getAdminScheduleOverview();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get admin schedule error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách lớp học phần.' });
  }
});

router.post('/schedule/auto', async (req, res) => {
  try {
    const result = await autoScheduleAllClasses();
    return res.status(200).json({
      message: `Đã xếp thời khóa biểu tự động cho ${result.scheduledCount} lớp học phần (${result.conflicts.length} xung đột).`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Auto schedule error:', error);
    return res.status(500).json({ message: 'Không thể xếp thời khóa biểu tự động.' });
  }
});

router.get('/grades/records', async (req, res) => {
  try {
    const data = await getAdminGradeRecords();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get admin grade records error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách điểm.' });
  }
});

router.post('/grades/import', async (req, res) => {
  try {
    const result = await importGradesBatch(req.body?.rows);
    return res.status(201).json({
      message: `Đã import thành công ${result.importedCount} dòng điểm và tự động quy đổi hệ 4 / điểm chữ.`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Import grades error:', error);
    return res.status(500).json({ message: 'Không thể import danh sách điểm.' });
  }
});

router.get('/moderation', async (req, res) => {
  try {
    const data = await getModerationOverview();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get moderation overview error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu kiểm duyệt.' });
  }
});

router.patch('/moderation/reports/:id', async (req, res) => {
  try {
    const result = await resolvePostReport(req.params.id, req.body || {});
    return res.status(200).json({
      message: result.deletedPost
        ? 'Đã xử lý báo cáo (RESOLVED) và xóa bài viết vi phạm.'
        : `Đã cập nhật trạng thái báo cáo thành ${result.report.status}.`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Resolve post report error:', error);
    return res.status(500).json({ message: 'Không thể xử lý báo cáo vi phạm.' });
  }
});

router.delete('/moderation/posts/:id', async (req, res) => {
  try {
    await deleteViolatingPost(req.params.id);
    return res.status(200).json({ message: 'Đã xóa bài viết vi phạm.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete violating post error:', error);
    return res.status(500).json({ message: 'Không thể xóa bài viết.' });
  }
});

router.delete('/moderation/secondhand/:id', async (req, res) => {
  try {
    await deleteViolatingSecondhandItem(req.params.id);
    return res.status(200).json({ message: 'Đã xóa vật phẩm vi phạm.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete violating secondhand item error:', error);
    return res.status(500).json({ message: 'Không thể xóa vật phẩm.' });
  }
});

router.post('/notifications/broadcast', async (req, res) => {
  try {
    const result = await broadcastNotification(req.body || {});
    return res.status(201).json({
      message: `Đã phát thông báo broadcast tới ${result.recipientCount} tài khoản.`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Broadcast notification error:', error);
    return res.status(500).json({ message: 'Không thể phát thông báo broadcast.' });
  }
});

router.get('/ledger/audit', async (req, res) => {
  try {
    const data = await auditCryptoLedger();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Audit crypto ledger error:', error);
    return res.status(500).json({ message: 'Không thể kiểm toán sổ cái Crypto Ledger.' });
  }
});

module.exports = router;
