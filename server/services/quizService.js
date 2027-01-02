const prisma = require('../prismaClient');
const { appendLedgerBlock } = require('./walletService');

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getQuizOverview(userId, { q = '', subject = '' } = {}) {
  const uid = Number(userId);
  const keyword = typeof q === 'string' ? q.trim() : '';
  const subjectFilter = typeof subject === 'string' ? subject.trim() : '';

  const where = {
    ...(keyword
      ? {
          OR: [
            { title: { contains: keyword } },
            { subject: { contains: keyword } },
          ],
        }
      : {}),
    ...(subjectFilter ? { subject: subjectFilter } : {}),
  };

  const [user, decks, purchases, attempts, allSubjects] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.quizDeck.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        author: { select: { id: true, fullName: true, studentId: true } },
        _count: { select: { questions: true, attempts: true, purchases: true } },
      },
    }),
    prisma.quizPurchase.findMany({
      where: { buyerId: uid },
      select: { deckId: true },
    }),
    prisma.quizAttempt.findMany({
      where: { userId: uid },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        deck: { select: { id: true, title: true, subject: true } },
      },
    }),
    prisma.quizDeck.findMany({
      distinct: ['subject'],
      select: { subject: true },
    }),
  ]);

  const purchasedIds = new Set(purchases.map((p) => p.deckId));

  const mappedDecks = decks.map((d) => {
    const isOwner = d.authorId === uid;
    const isPurchased = purchasedIds.has(d.id);
    return {
      id: d.id,
      title: d.title,
      subject: d.subject,
      description: d.description,
      priceUc: d.priceUc,
      createdAt: d.createdAt,
      author: d.author,
      questionCount: d._count.questions,
      attemptCount: d._count.attempts,
      purchaseCount: d._count.purchases,
      isOwner,
      isPurchased,
      canTake: isOwner || isPurchased || d.priceUc === 0,
    };
  });

  return {
    ucBalance: user?.ucBalance ?? 0,
    decks: mappedDecks,
    subjects: allSubjects.map((s) => s.subject),
    attempts: attempts.map((a) => ({
      id: a.id,
      deckId: a.deckId,
      deck: a.deck,
      correctCount: a.correctCount,
      totalCount: a.totalCount,
      score10: a.score10,
      durationSeconds: a.durationSeconds,
      createdAt: a.createdAt,
    })),
  };
}

async function createQuizDeck(userId, payload) {
  const uid = Number(userId);
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const description =
    typeof payload.description === 'string' ? payload.description.trim() : '';
  const priceUc =
    payload.priceUc !== undefined && payload.priceUc !== null && payload.priceUc !== ''
      ? Number(payload.priceUc)
      : 0;
  const rawQuestions = Array.isArray(payload.questions) ? payload.questions : [];

  if (!title || !subject) {
    throw createHttpError(400, 'Vui lòng nhập tiêu đề bộ đề và môn học.');
  }
  if (!Number.isInteger(priceUc) || priceUc < 0 || priceUc > 10000) {
    throw createHttpError(400, 'Giá bán phải là số nguyên từ 0 đến 10.000 xu UC.');
  }
  if (rawQuestions.length === 0 || rawQuestions.length > 50) {
    throw createHttpError(400, 'Bộ đề phải có từ 1 đến 50 câu hỏi.');
  }

  const normalizedQuestions = rawQuestions.map((q, idx) => {
    const content = typeof q.content === 'string' ? q.content.trim() : '';
    const optionA = typeof q.optionA === 'string' ? q.optionA.trim() : '';
    const optionB = typeof q.optionB === 'string' ? q.optionB.trim() : '';
    const optionC = typeof q.optionC === 'string' ? q.optionC.trim() : '';
    const optionD = typeof q.optionD === 'string' ? q.optionD.trim() : '';
    const correctOption =
      typeof q.correctOption === 'string' ? q.correctOption.trim().toUpperCase() : '';
    const explanation =
      typeof q.explanation === 'string' ? q.explanation.trim() : '';

    if (!content || !optionA || !optionB || !optionC || !optionD) {
      throw createHttpError(
        400,
        `Câu hỏi số ${idx + 1} cần điền đầy đủ nội dung và 4 đáp án A, B, C, D.`
      );
    }
    if (!VALID_OPTIONS.has(correctOption)) {
      throw createHttpError(
        400,
        `Đáp án đúng của câu hỏi số ${idx + 1} phải là A, B, C hoặc D.`
      );
    }

    return {
      content,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      explanation: explanation || null,
    };
  });

  return prisma.$transaction(async (tx) =>
    tx.quizDeck.create({
      data: {
        authorId: uid,
        title,
        subject,
        description: description || null,
        priceUc,
        questions: {
          create: normalizedQuestions,
        },
      },
      include: {
        _count: { select: { questions: true } },
      },
    })
  );
}

async function buyQuizDeck(userId, deckIdInput) {
  const buyerId = Number(userId);
  const deckId = Number(deckIdInput);
  if (!Number.isInteger(deckId) || deckId <= 0) {
    throw createHttpError(400, 'Mã bộ đề không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const deck = await tx.quizDeck.findUnique({
      where: { id: deckId },
      include: { author: { select: { id: true, fullName: true } } },
    });

    if (!deck) {
      throw createHttpError(404, 'Không tìm thấy bộ đề.');
    }
    if (deck.authorId === buyerId) {
      throw createHttpError(400, 'Bạn là tác giả của bộ đề này.');
    }

    const existingPurchase = await tx.quizPurchase.findUnique({
      where: { deckId_buyerId: { deckId, buyerId } },
    });
    if (existingPurchase) {
      throw createHttpError(409, 'Bạn đã sở hữu bộ đề này rồi.');
    }

    let buyerBalance = null;
    if (deck.priceUc > 0) {
      const debit = await tx.user.updateMany({
        where: { id: buyerId, ucBalance: { gte: deck.priceUc } },
        data: { ucBalance: { decrement: deck.priceUc } },
      });
      if (debit.count === 0) {
        throw createHttpError(
          400,
          `Số dư không đủ để mua bộ đề này (cần ${deck.priceUc} xu UC).`
        );
      }

      const [updatedBuyer, updatedSeller] = await Promise.all([
        tx.user.findUnique({ where: { id: buyerId }, select: { ucBalance: true } }),
        tx.user.update({
          where: { id: deck.authorId },
          data: { ucBalance: { increment: deck.priceUc } },
          select: { ucBalance: true },
        }),
      ]);

      buyerBalance = updatedBuyer.ucBalance;

      await appendLedgerBlock(tx, {
        userId: buyerId,
        amountUc: -deck.priceUc,
        balanceAfter: updatedBuyer.ucBalance,
        type: 'QUIZ_BUY',
        description: `Mua bộ đề Quiz: ${deck.title}`,
        referenceId: deck.id,
      });

      await appendLedgerBlock(tx, {
        userId: deck.authorId,
        amountUc: deck.priceUc,
        balanceAfter: updatedSeller.ucBalance,
        type: 'QUIZ_SELL',
        description: `Bán bộ đề Quiz: ${deck.title}`,
        referenceId: deck.id,
      });
    } else {
      const buyer = await tx.user.findUnique({
        where: { id: buyerId },
        select: { ucBalance: true },
      });
      buyerBalance = buyer?.ucBalance ?? 0;
    }

    await tx.quizPurchase.create({
      data: {
        deckId,
        buyerId,
        priceUc: deck.priceUc,
      },
    });

    return { ucBalance: buyerBalance, deckTitle: deck.title };
  });
}

async function getDeckForTaking(userId, deckIdInput) {
  const uid = Number(userId);
  const deckId = Number(deckIdInput);
  if (!Number.isInteger(deckId) || deckId <= 0) {
    throw createHttpError(400, 'Mã bộ đề không hợp lệ.');
  }

  const deck = await prisma.quizDeck.findUnique({
    where: { id: deckId },
    include: {
      author: { select: { id: true, fullName: true } },
      questions: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          content: true,
          optionA: true,
          optionB: true,
          optionC: true,
          optionD: true,
        },
      },
    },
  });

  if (!deck) {
    throw createHttpError(404, 'Không tìm thấy bộ đề.');
  }

  if (deck.authorId !== uid && deck.priceUc > 0) {
    const purchased = await prisma.quizPurchase.findUnique({
      where: { deckId_buyerId: { deckId, buyerId: uid } },
    });
    if (!purchased) {
      throw createHttpError(403, 'Bạn cần mua bộ đề này trước khi làm bài.');
    }
  }

  return deck;
}

async function submitQuizAttempt(userId, deckIdInput, { answers = {}, durationSeconds = 0 }) {
  const uid = Number(userId);
  const deckId = Number(deckIdInput);
  if (!Number.isInteger(deckId) || deckId <= 0) {
    throw createHttpError(400, 'Mã bộ đề không hợp lệ.');
  }

  const deck = await prisma.quizDeck.findUnique({
    where: { id: deckId },
    include: {
      questions: { orderBy: { id: 'asc' } },
    },
  });

  if (!deck) {
    throw createHttpError(404, 'Không tìm thấy bộ đề.');
  }

  if (deck.authorId !== uid && deck.priceUc > 0) {
    const purchased = await prisma.quizPurchase.findUnique({
      where: { deckId_buyerId: { deckId, buyerId: uid } },
    });
    if (!purchased) {
      throw createHttpError(403, 'Bạn chưa sở hữu bộ đề này.');
    }
  }

  const totalCount = deck.questions.length;
  if (totalCount === 0) {
    throw createHttpError(400, 'Bộ đề chưa có câu hỏi nào.');
  }

  let correctCount = 0;
  const details = deck.questions.map((q) => {
    const rawSelected = answers?.[q.id] ?? answers?.[String(q.id)] ?? null;
    const selectedOption =
      typeof rawSelected === 'string' && VALID_OPTIONS.has(rawSelected.toUpperCase())
        ? rawSelected.toUpperCase()
        : null;
    const isCorrect = selectedOption === q.correctOption;
    if (isCorrect) correctCount += 1;

    return {
      questionId: q.id,
      content: q.content,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      selectedOption,
      correctOption: q.correctOption,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const score10 = Number(((correctCount / totalCount) * 10).toFixed(2));
  const safeDuration = Math.max(0, Math.round(Number(durationSeconds) || 0));

  const attempt = await prisma.$transaction(async (tx) =>
    tx.quizAttempt.create({
      data: {
        deckId,
        userId: uid,
        correctCount,
        totalCount,
        score10,
        durationSeconds: safeDuration,
        answersJson: JSON.stringify(details),
      },
      include: {
        deck: { select: { id: true, title: true, subject: true } },
      },
    })
  );

  return {
    attempt: {
      id: attempt.id,
      deckId: attempt.deckId,
      deck: attempt.deck,
      correctCount: attempt.correctCount,
      totalCount: attempt.totalCount,
      score10: attempt.score10,
      durationSeconds: attempt.durationSeconds,
      createdAt: attempt.createdAt,
    },
    details,
  };
}

async function getAttemptDetail(userId, attemptIdInput) {
  const uid = Number(userId);
  const attemptId = Number(attemptIdInput);
  if (!Number.isInteger(attemptId) || attemptId <= 0) {
    throw createHttpError(400, 'Mã lần thi không hợp lệ.');
  }

  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, userId: uid },
    include: {
      deck: { select: { id: true, title: true, subject: true } },
    },
  });

  if (!attempt) {
    throw createHttpError(404, 'Không tìm thấy lịch sử bài thi.');
  }

  let details = [];
  try {
    details = JSON.parse(attempt.answersJson);
  } catch {
    details = [];
  }

  return {
    attempt: {
      id: attempt.id,
      deckId: attempt.deckId,
      deck: attempt.deck,
      correctCount: attempt.correctCount,
      totalCount: attempt.totalCount,
      score10: attempt.score10,
      durationSeconds: attempt.durationSeconds,
      createdAt: attempt.createdAt,
    },
    details,
  };
}

module.exports = {
  getQuizOverview,
  createQuizDeck,
  buyQuizDeck,
  getDeckForTaking,
  submitQuizAttempt,
  getAttemptDetail,
};
