const prisma = require('../prismaClient');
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

async function requireAdmin(req, res, next) {
  try {
    if (!req.user?.sub) {
      return res.status(401).json({ message: 'Bạn cần đăng nhập.' });
    }
    const dbUser = await prisma.user.findUnique({
      where: { id: Number(req.user.sub) },
      select: { role: true },
    });
    if (!dbUser || dbUser.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Bạn không có quyền truy cập chức năng quản trị.' });
    }
    return next();
  } catch (error) {
    console.error('Admin auth check error:', error);
    return res.status(500).json({ message: 'Không thể xác thực quyền quản trị.' });
  }
}

module.exports = {
  requireAuth,
  requireAdmin,
};
