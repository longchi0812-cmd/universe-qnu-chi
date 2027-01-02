const prisma = require('../prismaClient');
const { emitToUser } = require('../socket/socketServer');
const { verifyLedgerChain } = require('./walletService');

const ALLOWED_REPORT_STATUS = new Set(['RESOLVED', 'REJECTED']);

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getModerationOverview() {
  const [reports, recentPosts, recentSecondhand] = await Promise.all([
    prisma.postReport.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 40,
      include: {
        reporter: { select: { id: true, fullName: true, studentId: true } },
        post: {
          select: {
            id: true,
            content: true,
            imageUrl: true,
            createdAt: true,
            author: { select: { id: true, fullName: true, studentId: true } },
          },
        },
      },
    }),
    prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        author: { select: { id: true, fullName: true, studentId: true } },
        _count: { select: { reports: true, comments: true } },
      },
    }),
    prisma.secondhandItem.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        seller: { select: { id: true, fullName: true, studentId: true } },
      },
    }),
  ]);

  return { reports, recentPosts, recentSecondhand };
}

async function resolvePostReport(reportIdInput, { status, deletePost = false }) {
  const reportId = Number(reportIdInput);
  const nextStatus = typeof status === 'string' ? status.trim().toUpperCase() : '';

  if (!Number.isInteger(reportId) || reportId <= 0) {
    throw createHttpError(400, 'Mã báo cáo không hợp lệ.');
  }
  if (!ALLOWED_REPORT_STATUS.has(nextStatus)) {
    throw createHttpError(400, 'Trạng thái xử lý chỉ chấp nhận RESOLVED hoặc REJECTED.');
  }

  return prisma.$transaction(async (tx) => {
    const report = await tx.postReport.findUnique({
      where: { id: reportId },
      select: { id: true, postId: true, status: true },
    });

    if (!report) {
      throw createHttpError(404, 'Không tìm thấy báo cáo vi phạm.');
    }

    const updated = await tx.postReport.update({
      where: { id: reportId },
      data: { status: nextStatus },
    });

    if (nextStatus === 'RESOLVED' && deletePost) {
      await tx.post.deleteMany({ where: { id: report.postId } });
    }

    return {
      report: updated,
      deletedPost: nextStatus === 'RESOLVED' && Boolean(deletePost),
    };
  });
}

async function deleteViolatingPost(postIdInput) {
  const postId = Number(postIdInput);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }

  const deleted = await prisma.post.deleteMany({ where: { id: postId } });
  if (deleted.count === 0) {
    throw createHttpError(404, 'Không tìm thấy bài viết cần xóa.');
  }
  return { postId };
}

async function deleteViolatingSecondhandItem(itemIdInput) {
  const itemId = Number(itemIdInput);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createHttpError(400, 'Mã vật phẩm không hợp lệ.');
  }

  const deleted = await prisma.secondhandItem.deleteMany({ where: { id: itemId } });
  if (deleted.count === 0) {
    throw createHttpError(404, 'Không tìm thấy vật phẩm cần xóa.');
  }
  return { itemId };
}

/**
 * Phát thông báo broadcast tới toàn bộ tài khoản trong hệ thống.
 */
async function broadcastNotification({ title, body, category = 'Hệ thống', linkTab = 'dashboard' }) {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanBody = typeof body === 'string' ? body.trim() : '';
  const cleanCategory = typeof category === 'string' && category.trim() ? category.trim() : 'Hệ thống';
  const cleanLinkTab = typeof linkTab === 'string' && linkTab.trim() ? linkTab.trim() : 'dashboard';

  if (!cleanTitle || !cleanBody) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.');
  }
  if (cleanTitle.length > 150) {
    throw createHttpError(400, 'Tiêu đề thông báo tối đa 150 ký tự.');
  }
  if (cleanBody.length > 1000) {
    throw createHttpError(400, 'Nội dung thông báo tối đa 1000 ký tự.');
  }

  const users = await prisma.user.findMany({ select: { id: true } });

  await prisma.$transaction(async (tx) => {
    await tx.academicAnnouncement.create({
      data: {
        title: cleanTitle,
        summary: cleanBody,
        category: cleanCategory,
      },
    });

    if (users.length > 0) {
      await tx.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          title: cleanTitle,
          body: cleanBody,
          type: 'BROADCAST',
          linkTab: cleanLinkTab,
        })),
      });
    }
  });

  for (const u of users) {
    emitToUser(u.id, 'notification:new', {
      title: cleanTitle,
      body: cleanBody,
      type: 'BROADCAST',
      linkTab: cleanLinkTab,
    });
  }

  return { recipientCount: users.length };
}

async function auditCryptoLedger() {
  const [chainStatus, blocks] = await Promise.all([
    verifyLedgerChain(),
    prisma.ucLedger.findMany({
      orderBy: { id: 'desc' },
      take: 40,
      include: {
        user: { select: { id: true, fullName: true, studentId: true } },
      },
    }),
  ]);

  return { chainStatus, blocks };
}

module.exports = {
  getModerationOverview,
  resolvePostReport,
  deleteViolatingPost,
  deleteViolatingSecondhandItem,
  broadcastNotification,
  auditCryptoLedger,
};
