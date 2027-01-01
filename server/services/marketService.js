const fs = require('node:fs');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const prisma = require('../prismaClient');

const PREVIEW_DIR = path.join(__dirname, '..', 'uploads', 'market', 'previews');
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

const PUBLIC_USER_SELECT = {
  id: true,
  fullName: true,
  studentId: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Tạo file PDF xem trước (tối đa 2 trang đầu) bằng pdf-lib.
 */
async function generatePdfPreview(sourceFilePath, originalFilename) {
  const sourceBytes = fs.readFileSync(sourceFilePath);
  const srcDoc = await PDFDocument.load(sourceBytes);
  const totalPages = srcDoc.getPageCount();
  const previewPageCount = Math.min(2, totalPages);

  const previewDoc = await PDFDocument.create();
  if (previewPageCount > 0) {
    const indices = Array.from({ length: previewPageCount }, (_, i) => i);
    const copiedPages = await previewDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      previewDoc.addPage(page);
    }
  }

  const previewBytes = await previewDoc.save();
  const previewFilename = `preview-${originalFilename}`;
  const previewPath = path.join(PREVIEW_DIR, previewFilename);
  fs.writeFileSync(previewPath, previewBytes);

  return `/uploads/market/previews/${previewFilename}`;
}

async function listMarketOverview(currentUserId, { type, search } = {}) {
  const uid = Number(currentUserId);

  const [user, documents, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.marketDocument.findMany({
      include: {
        author: { select: PUBLIC_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.marketOrder.findMany({
      where: {
        OR: [{ buyerId: uid }, { sellerId: uid }],
      },
      include: {
        document: {
          select: {
            id: true,
            title: true,
            courseCode: true,
            type: true,
            fileUrl: true,
            previewUrl: true,
          },
        },
        buyer: { select: PUBLIC_USER_SELECT },
        seller: { select: PUBLIC_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const typeFilter = typeof type === 'string' ? type.trim().toUpperCase() : '';
  const keyword = typeof search === 'string' ? search.trim().toLowerCase() : '';

  const filteredDocs = documents.filter((doc) => {
    const matchType =
      !typeFilter || typeFilter === 'ALL' || doc.type === typeFilter;
    const matchSearch =
      !keyword ||
      doc.title.toLowerCase().includes(keyword) ||
      doc.courseCode.toLowerCase().includes(keyword) ||
      (doc.description && doc.description.toLowerCase().includes(keyword));
    return matchType && matchSearch;
  });

  return {
    ucBalance: user?.ucBalance ?? 0,
    documents: filteredDocs,
    myOrders: orders,
  };
}

async function createMarketDocument(
  userId,
  { type, title, courseCode, description, priceUc, filePath, filename }
) {
  const uid = Number(userId);
  const normalizedType =
    typeof type === 'string' && type.trim().toUpperCase() === 'BOUNTY'
      ? 'BOUNTY'
      : 'SELL';
  const normalizedTitle = typeof title === 'string' ? title.trim() : '';
  const normalizedCode =
    typeof courseCode === 'string' ? courseCode.trim().toUpperCase() : '';
  const normalizedDesc = typeof description === 'string' ? description.trim() : '';
  const parsedPrice = Number(priceUc);

  if (!normalizedTitle || !normalizedCode) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ tiêu đề và mã học phần.');
  }

  if (!Number.isInteger(parsedPrice) || parsedPrice <= 0) {
    throw createHttpError(400, 'Giá / mức thưởng xu UC phải là số nguyên dương.');
  }

  let fileUrl = null;
  let previewUrl = null;

  if (filePath && filename) {
    fileUrl = `/uploads/market/${filename}`;
    try {
      previewUrl = await generatePdfPreview(filePath, filename);
    } catch {
      throw createHttpError(
        400,
        'Tệp PDF không hợp lệ hoặc bị mã hóa, không thể tạo bản xem trước.'
      );
    }
  } else if (normalizedType === 'SELL') {
    throw createHttpError(400, 'Tin đăng bán tài liệu (SELL) cần đính kèm tệp PDF.');
  }

  return prisma.marketDocument.create({
    data: {
      authorId: uid,
      type: normalizedType,
      title: normalizedTitle,
      courseCode: normalizedCode,
      description: normalizedDesc || null,
      priceUc: parsedPrice,
      fileUrl,
      previewUrl,
    },
    include: {
      author: { select: PUBLIC_USER_SELECT },
    },
  });
}

async function purchaseMarketDocument(buyerIdInput, documentIdInput) {
  const buyerId = Number(buyerIdInput);
  const documentId = Number(documentIdInput);

  if (!Number.isInteger(documentId) || documentId <= 0) {
    throw createHttpError(400, 'Mã tài liệu không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const doc = await tx.marketDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc) {
      throw createHttpError(404, 'Không tìm thấy tài liệu trên chợ.');
    }
    if (doc.type !== 'SELL') {
      throw createHttpError(400, 'Chỉ có thể mua trực tiếp các tài liệu đăng bán (SELL).');
    }
    if (doc.authorId === buyerId) {
      throw createHttpError(400, 'Bạn không thể tự mua tài liệu của chính mình.');
    }

    const existingOrder = await tx.marketOrder.findFirst({
      where: {
        documentId,
        buyerId,
        status: { in: ['ESCROW', 'COMPLETED'] },
      },
    });
    if (existingOrder) {
      throw createHttpError(409, 'Bạn đã tạo giao dịch cho tài liệu này rồi.');
    }

    const debit = await tx.user.updateMany({
      where: {
        id: buyerId,
        ucBalance: { gte: doc.priceUc },
      },
      data: {
        ucBalance: { decrement: doc.priceUc },
      },
    });

    if (debit.count === 0) {
      throw createHttpError(
        400,
        `Số dư ví UC không đủ (cần ${doc.priceUc} UC để mua tài liệu).`
      );
    }

    const buyerUser = await tx.user.findUnique({
      where: { id: buyerId },
      select: { ucBalance: true },
    });

    const order = await tx.marketOrder.create({
      data: {
        documentId,
        buyerId,
        sellerId: doc.authorId,
        amountUc: doc.priceUc,
        status: 'ESCROW',
      },
    });

    await tx.ucLedger.create({
      data: {
        userId: buyerId,
        amountUc: -doc.priceUc,
        balanceAfter: buyerUser.ucBalance,
        type: 'MARKET_PURCHASE',
        description: `Mua tài liệu chợ: ${doc.title} (giữ tạm chờ bàn giao)`,
        referenceId: order.id,
      },
    });

    return order;
  });
}

async function confirmOrderHandover(userIdInput, orderIdInput) {
  const uid = Number(userIdInput);
  const orderId = Number(orderIdInput);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw createHttpError(400, 'Mã đơn giao dịch không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.marketOrder.findUnique({
      where: { id: orderId },
      include: { document: true },
    });

    if (!order) {
      throw createHttpError(404, 'Không tìm thấy đơn giao dịch.');
    }
    if (order.buyerId !== uid && order.sellerId !== uid) {
      throw createHttpError(403, 'Bạn không thuộc giao dịch này.');
    }
    if (order.status === 'COMPLETED') {
      throw createHttpError(400, 'Giao dịch này đã hoàn tất trước đó.');
    }

    const nextBuyerConfirmed = order.buyerConfirmed || order.buyerId === uid;
    const nextSellerConfirmed = order.sellerConfirmed || order.sellerId === uid;
    const bothConfirmed = nextBuyerConfirmed && nextSellerConfirmed;

    const updatedOrder = await tx.marketOrder.update({
      where: { id: orderId },
      data: {
        buyerConfirmed: nextBuyerConfirmed,
        sellerConfirmed: nextSellerConfirmed,
        status: bothConfirmed ? 'COMPLETED' : 'ESCROW',
      },
    });

    if (bothConfirmed) {
      const updatedSeller = await tx.user.update({
        where: { id: order.sellerId },
        data: { ucBalance: { increment: order.amountUc } },
        select: { ucBalance: true },
      });

      await tx.ucLedger.create({
        data: {
          userId: order.sellerId,
          amountUc: order.amountUc,
          balanceAfter: updatedSeller.ucBalance,
          type: 'MARKET_SALE',
          description: `Bán tài liệu hoàn tất: ${order.document.title}`,
          referenceId: order.id,
        },
      });
    }

    return {
      order: updatedOrder,
      completed: bothConfirmed,
    };
  });
}

module.exports = {
  listMarketOverview,
  createMarketDocument,
  purchaseMarketDocument,
  confirmOrderHandover,
};
