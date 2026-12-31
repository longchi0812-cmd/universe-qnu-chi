const { verifyToken } = require('../utils/jwt');

function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Bạn cần đăng nhập để thực hiện thao tác này.' });
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyToken(token);
    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ message: error.message || 'Phiên đăng nhập không hợp lệ.' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ message: 'Bạn không có quyền truy cập chức năng quản trị.' });
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin,
};
