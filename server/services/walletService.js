const crypto = require('node:crypto');
const prisma = require('../prismaClient');

const GENESIS_HASH = 'GENESIS_000000000000000000000000000000000000000000000000000000000000';
const MAX_DEPOSIT_UC = 100000;

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Tính mã băm SHA-256 cho một block trong sổ cái Crypto Ledger.
 */
function computeBlockHash({
  previousHash,
  userId,
  amountUc,
  balanceAfter,
  type,
  description,
  referenceId,
  createdAtIso,
}) {
  const payload = JSON.stringify({
    previousHash,
    userId,
    amountUc,
    balanceAfter,
    type,
    description,
    referenceId: referenceId ?? null,
    createdAt: createdAtIso,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Thêm 1 block giao dịch mới vào sổ cái UcLedger, nối chuỗi previousHash -> hash (SHA-256).
 * Bắt buộc gọi bên trong prisma.$transaction.
 */
async function appendLedgerBlock(
  tx,
  { userId, amountUc, balanceAfter, type, description, referenceId = null }
) {
  const lastBlock = await tx.ucLedger.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true, hash: true },
  });

  const previousHash = lastBlock?.hash || GENESIS_HASH;
  const createdAt = new Date();
  const hash = computeBlockHash({
    previousHash,
    userId: Number(userId),
    amountUc: Number(amountUc),
    balanceAfter: Number(balanceAfter),
    type,
    description,
    referenceId,
    createdAtIso: createdAt.toISOString(),
  });

  return tx.ucLedger.create({
    data: {
      userId: Number(userId),
      amountUc: Number(amountUc),
      balanceAfter: Number(balanceAfter),
      type,
      description,
      referenceId,
      previousHash,
      hash,
      createdAt,
    },
  });
}

/**
 * Kiểm tra tính toàn vẹn của chuỗi block SHA-256 trong sổ cái.
 */
async function verifyLedgerChain() {
  const blocks = await prisma.ucLedger.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      userId: true,
      amountUc: true,
      balanceAfter: true,
      type: true,
      description: true,
      referenceId: true,
      previousHash: true,
      hash: true,
      createdAt: true,
    },
  });

  let hashedBlockCount = 0;
  let lastValidHash = GENESIS_HASH;

  for (const block of blocks) {
    if (!block.hash || !block.previousHash) {
      continue;
    }
    hashedBlockCount += 1;

    if (hashedBlockCount > 1 && block.previousHash !== lastValidHash) {
      return {
        chainValid: false,
        totalBlocks: blocks.length,
        hashedBlocks: hashedBlockCount,
        brokenAtBlockId: block.id,
      };
    }

    const expectedHash = computeBlockHash({
      previousHash: block.previousHash,
      userId: block.userId,
      amountUc: block.amountUc,
      balanceAfter: block.balanceAfter,
      type: block.type,
      description: block.description,
      referenceId: block.referenceId,
      createdAtIso: block.createdAt.toISOString(),
    });

    if (block.hash !== expectedHash) {
      return {
        chainValid: false,
        totalBlocks: blocks.length,
        hashedBlocks: hashedBlockCount,
        brokenAtBlockId: block.id,
      };
    }

    lastValidHash = block.hash;
  }

  return {
    chainValid: true,
    totalBlocks: blocks.length,
    hashedBlocks: hashedBlockCount,
    brokenAtBlockId: null,
  };
}

async function getWalletSummary(userId, filterType = '') {
  const uid = Number(userId);
  const normalizedType = typeof filterType === 'string' ? filterType.trim() : '';

  const [user, allUserLedgers, filteredLedgers, chainStatus] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { id: true, studentId: true, fullName: true, ucBalance: true },
    }),
    prisma.ucLedger.findMany({
      where: { userId: uid },
      select: { amountUc: true },
    }),
    prisma.ucLedger.findMany({
      where: {
        userId: uid,
        ...(normalizedType ? { type: normalizedType } : {}),
      },
      orderBy: { id: 'desc' },
      take: 50,
    }),
    verifyLedgerChain(),
  ]);

  if (!user) {
    throw createHttpError(404, 'Không tìm thấy thông tin ví người dùng.');
  }

  let totalIn = 0;
  let totalOut = 0;
  for (const item of allUserLedgers) {
    if (item.amountUc > 0) totalIn += item.amountUc;
    else totalOut += Math.abs(item.amountUc);
  }

  return {
    user,
    stats: {
      totalIn,
      totalOut,
      transactionCount: allUserLedgers.length,
    },
    transactions: filteredLedgers,
    chainStatus,
  };
}

async function depositUc(userId, { amountUc, note }) {
  const amount = Number(amountUc);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw createHttpError(400, 'Số xu UC nạp phải là số nguyên dương.');
  }
  if (amount > MAX_DEPOSIT_UC) {
    throw createHttpError(
      400,
      `Mỗi lần nạp tối đa ${MAX_DEPOSIT_UC.toLocaleString('vi-VN')} xu UC.`
    );
  }

  const normalizedNote = typeof note === 'string' ? note.trim() : '';
  const description = normalizedNote
    ? `Nạp xu UC: ${normalizedNote}`
    : `Nạp ${amount} xu UC vào ví`;

  return prisma.$transaction(async (tx) => {
    const updatedUser = await tx.user.update({
      where: { id: Number(userId) },
      data: { ucBalance: { increment: amount } },
      select: { id: true, ucBalance: true },
    });

    const block = await appendLedgerBlock(tx, {
      userId,
      amountUc: amount,
      balanceAfter: updatedUser.ucBalance,
      type: 'DEPOSIT',
      description,
    });

    return { ucBalance: updatedUser.ucBalance, block };
  });
}

async function withdrawUc(userId, { amountUc, bankInfo }) {
  const amount = Number(amountUc);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw createHttpError(400, 'Số xu UC rút phải là số nguyên dương.');
  }

  const normalizedBank = typeof bankInfo === 'string' ? bankInfo.trim() : '';
  if (!normalizedBank) {
    throw createHttpError(400, 'Vui lòng nhập thông tin tài khoản nhận tiền khi rút xu.');
  }

  return prisma.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: { id: Number(userId) },
      select: { id: true, ucBalance: true },
    });

    if (!currentUser) {
      throw createHttpError(404, 'Không tìm thấy tài khoản.');
    }
    if (currentUser.ucBalance < amount) {
      throw createHttpError(
        400,
        `Số dư không đủ (hiện có ${currentUser.ucBalance} xu UC).`
      );
    }

    const updatedUser = await tx.user.update({
      where: { id: Number(userId) },
      data: { ucBalance: { decrement: amount } },
      select: { id: true, ucBalance: true },
    });

    const block = await appendLedgerBlock(tx, {
      userId,
      amountUc: -amount,
      balanceAfter: updatedUser.ucBalance,
      type: 'WITHDRAW',
      description: `Rút ${amount} xu UC về ${normalizedBank}`,
    });

    return { ucBalance: updatedUser.ucBalance, block };
  });
}

async function transferUc(senderId, { recipientIdentifier, amountUc, note }) {
  const identifier =
    typeof recipientIdentifier === 'string' ? recipientIdentifier.trim() : '';
  const amount = Number(amountUc);

  if (!identifier) {
    throw createHttpError(400, 'Vui lòng nhập mã sinh viên hoặc email người nhận.');
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    throw createHttpError(400, 'Số xu UC chuyển phải là số nguyên dương.');
  }

  const normalizedNote = typeof note === 'string' ? note.trim() : '';

  return prisma.$transaction(async (tx) => {
    const [sender, recipient] = await Promise.all([
      tx.user.findUnique({
        where: { id: Number(senderId) },
        select: { id: true, fullName: true, studentId: true, ucBalance: true },
      }),
      tx.user.findFirst({
        where: {
          OR: [{ studentId: identifier }, { email: identifier.toLowerCase() }],
        },
        select: { id: true, fullName: true, studentId: true, ucBalance: true },
      }),
    ]);

    if (!sender) {
      throw createHttpError(404, 'Không tìm thấy tài khoản người gửi.');
    }
    if (!recipient) {
      throw createHttpError(404, 'Không tìm thấy người nhận với mã sinh viên hoặc email này.');
    }
    if (sender.id === recipient.id) {
      throw createHttpError(400, 'Không thể tự chuyển xu UC cho chính mình.');
    }
    if (sender.ucBalance < amount) {
      throw createHttpError(
        400,
        `Số dư không đủ để chuyển (hiện có ${sender.ucBalance} xu UC).`
      );
    }

    const updatedSender = await tx.user.update({
      where: { id: sender.id },
      data: { ucBalance: { decrement: amount } },
      select: { id: true, ucBalance: true },
    });

    const updatedRecipient = await tx.user.update({
      where: { id: recipient.id },
      data: { ucBalance: { increment: amount } },
      select: { id: true, ucBalance: true },
    });

    const suffix = normalizedNote ? ` (${normalizedNote})` : '';
    const outBlock = await appendLedgerBlock(tx, {
      userId: sender.id,
      amountUc: -amount,
      balanceAfter: updatedSender.ucBalance,
      type: 'TRANSFER_OUT',
      description: `Chuyển ${amount} xu UC tới ${recipient.fullName}${suffix}`,
      referenceId: recipient.id,
    });

    await appendLedgerBlock(tx, {
      userId: recipient.id,
      amountUc: amount,
      balanceAfter: updatedRecipient.ucBalance,
      type: 'TRANSFER_IN',
      description: `Nhận ${amount} xu UC từ ${sender.fullName}${suffix}`,
      referenceId: sender.id,
    });

    return {
      ucBalance: updatedSender.ucBalance,
      block: outBlock,
      recipientName: recipient.fullName,
    };
  });
}

async function getCryptoLedger() {
  const [blocks, chainStatus] = await Promise.all([
    prisma.ucLedger.findMany({
      orderBy: { id: 'desc' },
      take: 40,
      include: {
        user: {
          select: { id: true, fullName: true, studentId: true },
        },
      },
    }),
    verifyLedgerChain(),
  ]);

  return { blocks, chainStatus };
}

module.exports = {
  appendLedgerBlock,
  verifyLedgerChain,
  getWalletSummary,
  depositUc,
  withdrawUc,
  transferUc,
  getCryptoLedger,
};
