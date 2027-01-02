const prisma = require('../prismaClient');
const { appendLedgerBlock } = require('./walletService');

const UC_TO_VND_RATE = 10000;

const SAMPLE_TUITION_INVOICES = [
  {
    semester: 'HK1 2025-2026',
    description: 'Học phí học kỳ 1 năm học 2025-2026 (18 tín chỉ)',
    totalAmountVnd: 5400000,
    paidAmountVnd: 5400000,
    status: 'PAID',
    dueDate: new Date('2025-10-15T00:00:00.000Z'),
  },
  {
    semester: 'HK2 2025-2026',
    description: 'Học phí học kỳ 2 năm học 2025-2026 (16 tín chỉ)',
    totalAmountVnd: 4800000,
    paidAmountVnd: 4000000,
    status: 'PARTIAL',
    dueDate: new Date('2026-03-20T00:00:00.000Z'),
  },
  {
    semester: 'HK1 2026-2027',
    description: 'Học phí học kỳ 1 năm học 2026-2027 (12 tín chỉ)',
    totalAmountVnd: 1500000,
    paidAmountVnd: 0,
    status: 'UNPAID',
    dueDate: new Date('2027-01-30T00:00:00.000Z'),
  },
];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function ensureSampleInvoices(userId) {
  const uid = Number(userId);
  const count = await prisma.tuitionInvoice.count({ where: { userId: uid } });
  if (count > 0) return;

  await prisma.$transaction(async (tx) => {
    const countInTx = await tx.tuitionInvoice.count({ where: { userId: uid } });
    if (countInTx > 0) return;

    await tx.tuitionInvoice.createMany({
      data: SAMPLE_TUITION_INVOICES.map((inv) => ({
        userId: uid,
        ...inv,
      })),
    });
  });
}

async function getTuitionOverview(userId) {
  const uid = Number(userId);
  await ensureSampleInvoices(uid);

  const [user, invoices, ledger] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.tuitionInvoice.findMany({
      where: { userId: uid },
      orderBy: { dueDate: 'desc' },
    }),
    prisma.ucLedger.findMany({
      where: { userId: uid },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  if (!user) {
    throw createHttpError(404, 'Không tìm thấy tài khoản sinh viên.');
  }

  let totalVnd = 0;
  let paidVnd = 0;
  let debtVnd = 0;

  const formattedInvoices = invoices.map((inv) => {
    const remainingAmountVnd = Math.max(0, inv.totalAmountVnd - inv.paidAmountVnd);
    totalVnd += inv.totalAmountVnd;
    paidVnd += inv.paidAmountVnd;
    debtVnd += remainingAmountVnd;
    return {
      ...inv,
      remainingAmountVnd,
      requiredUc: Math.ceil(remainingAmountVnd / UC_TO_VND_RATE),
    };
  });

  return {
    ucBalance: user.ucBalance,
    rateVndPerUc: UC_TO_VND_RATE,
    summary: {
      totalVnd,
      paidVnd,
      debtVnd,
    },
    invoices: formattedInvoices,
    ledger,
  };
}

async function payTuitionWithUc(userId, { invoiceId, ucAmount }) {
  const uid = Number(userId);
  const targetInvoiceId = Number(invoiceId);

  if (!Number.isInteger(targetInvoiceId) || targetInvoiceId <= 0) {
    throw createHttpError(400, 'Mã hóa đơn học phí không hợp lệ.');
  }

  await prisma.$transaction(async (tx) => {
    const invoice = await tx.tuitionInvoice.findUnique({
      where: { id: targetInvoiceId },
    });

    if (!invoice || invoice.userId !== uid) {
      throw createHttpError(404, 'Không tìm thấy hóa đơn học phí.');
    }

    const remainingVnd = invoice.totalAmountVnd - invoice.paidAmountVnd;
    if (remainingVnd <= 0 || invoice.status === 'PAID') {
      throw createHttpError(400, 'Hóa đơn học phí này đã được thanh toán đủ.');
    }

    const maxPayableUc = Math.ceil(remainingVnd / UC_TO_VND_RATE);
    let ucToPay = maxPayableUc;

    if (ucAmount !== undefined && ucAmount !== null && ucAmount !== '') {
      const parsedUc = Number(ucAmount);
      if (!Number.isInteger(parsedUc) || parsedUc <= 0) {
        throw createHttpError(400, 'Số xu UC thanh toán phải là số nguyên dương.');
      }
      if (parsedUc > maxPayableUc) {
        throw createHttpError(
          400,
          `Số xu UC thanh toán tối đa cho hóa đơn này là ${maxPayableUc} UC.`
        );
      }
      ucToPay = parsedUc;
    }

    const debitResult = await tx.user.updateMany({
      where: {
        id: uid,
        ucBalance: { gte: ucToPay },
      },
      data: {
        ucBalance: { decrement: ucToPay },
      },
    });

    if (debitResult.count === 0) {
      throw createHttpError(
        400,
        `Số dư ví UC không đủ (cần ${ucToPay} UC để thanh toán).`
      );
    }

    const updatedUser = await tx.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    });

    const paidVndDelta = Math.min(remainingVnd, ucToPay * UC_TO_VND_RATE);
    const newPaidAmountVnd = invoice.paidAmountVnd + paidVndDelta;
    const newStatus = newPaidAmountVnd >= invoice.totalAmountVnd ? 'PAID' : 'PARTIAL';

    await tx.tuitionInvoice.update({
      where: { id: invoice.id },
      data: {
        paidAmountVnd: newPaidAmountVnd,
        status: newStatus,
      },
    });

    await appendLedgerBlock(tx, {
      userId: uid,
      amountUc: -ucToPay,
      balanceAfter: updatedUser.ucBalance,
      type: 'TUITION_PAYMENT',
      description: `Đóng học phí ${invoice.semester} (${paidVndDelta.toLocaleString('vi-VN')} VNĐ)`,
      referenceId: invoice.id,
    });
  });

  return getTuitionOverview(uid);
}

module.exports = {
  getTuitionOverview,
  payTuitionWithUc,
};
