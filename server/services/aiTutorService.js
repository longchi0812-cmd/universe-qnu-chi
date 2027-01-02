const prisma = require('../prismaClient');

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const SYSTEM_INSTRUCTION =
  'Bạn là Trợ lý AI Học tập UniVerse QNU (Đại học Quy Nhơn). Hãy trả lời bằng tiếng Việt rõ ràng, chính xác, dễ hiểu. Khi giải bài tập hoặc phân tích ảnh bài toán, hãy trình bày từng bước logic (Tóm tắt đề -> Phương pháp -> Lời giải chi tiết -> Đáp án). Lưu ý định dạng: KHÔNG dùng cú pháp LaTeX ($...$, $$...$$, \\rightarrow, \\frac...); hãy dùng ký hiệu Unicode dễ đọc như →, ≤, ≥, ≠, ×, ÷, √, ∑, O(log n) và chỉ dùng Markdown cơ bản (**in đậm**, tiêu đề ###, gạch đầu dòng, khối code ```).';

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function buildSessionTitle(promptText) {
  const clean = promptText.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Giải bài tập bằng hình ảnh';
  return clean.length > 55 ? `${clean.slice(0, 55)}...` : clean;
}

async function listChatSessions(userId) {
  const sessions = await prisma.aiChatSession.findMany({
    where: { userId: Number(userId) },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: 30,
    include: {
      _count: { select: { messages: true } },
    },
  });
  return {
    sessions,
    configured: Boolean(process.env.GEMINI_API_KEY),
  };
}

async function getSessionMessages(userId, sessionIdInput) {
  const uid = Number(userId);
  const sessionId = Number(sessionIdInput);
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    throw createHttpError(400, 'Mã đoạn chat không hợp lệ.');
  }

  const session = await prisma.aiChatSession.findFirst({
    where: { id: sessionId, userId: uid },
  });
  if (!session) {
    throw createHttpError(404, 'Không tìm thấy đoạn chat.');
  }

  const messages = await prisma.aiChatMessage.findMany({
    where: { sessionId, userId: uid },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  return { session, messages };
}

async function deleteChatSession(userId, sessionIdInput) {
  const uid = Number(userId);
  const sessionId = Number(sessionIdInput);
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    throw createHttpError(400, 'Mã đoạn chat không hợp lệ.');
  }

  const deleted = await prisma.aiChatSession.deleteMany({
    where: { id: sessionId, userId: uid },
  });
  if (deleted.count === 0) {
    throw createHttpError(404, 'Không tìm thấy đoạn chat cần xóa.');
  }

  return { message: 'Đã xóa đoạn chat.' };
}

async function getChatHistory(userId) {
  const messages = await prisma.aiChatMessage.findMany({
    where: { userId: Number(userId) },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 50,
  });
  return {
    messages,
    configured: Boolean(process.env.GEMINI_API_KEY),
  };
}

async function clearChatHistory(userId) {
  const uid = Number(userId);
  await prisma.$transaction([
    prisma.aiChatMessage.deleteMany({ where: { userId: uid } }),
    prisma.aiChatSession.deleteMany({ where: { userId: uid } }),
  ]);
  return { message: 'Đã xóa toàn bộ lịch sử trò chuyện.' };
}

/**
 * Gửi câu hỏi học tập (kèm hình ảnh bài toán nếu có) tới Google Gemini API.
 */
async function sendChatMessage(userId, { sessionId, prompt, imageFile }) {
  const uid = Number(userId);
  const trimmedPrompt = typeof prompt === 'string' ? prompt.trim() : '';

  if (!trimmedPrompt && !imageFile) {
    throw createHttpError(
      400,
      'Vui lòng nhập câu hỏi hoặc đính kèm hình ảnh bài tập.'
    );
  }

  if (trimmedPrompt.length > 4000) {
    throw createHttpError(400, 'Câu hỏi không được vượt quá 4000 ký tự.');
  }

  let parsedSessionId = null;
  if (sessionId !== undefined && sessionId !== null && sessionId !== '') {
    parsedSessionId = Number(sessionId);
    if (!Number.isInteger(parsedSessionId) || parsedSessionId <= 0) {
      throw createHttpError(400, 'Mã đoạn chat không hợp lệ.');
    }
    const existingSession = await prisma.aiChatSession.findFirst({
      where: { id: parsedSessionId, userId: uid },
      select: { id: true },
    });
    if (!existingSession) {
      throw createHttpError(404, 'Không tìm thấy đoạn chat đang chọn.');
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw createHttpError(
      500,
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thêm vào server/.env.'
    );
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const effectivePrompt =
    trimmedPrompt ||
    'Hãy phân tích hình ảnh bài toán này và giải chi tiết từng bước.';

  const recentMessages = parsedSessionId
    ? await prisma.aiChatMessage.findMany({
        where: { userId: uid, sessionId: parsedSessionId },
        orderBy: { id: 'desc' },
        take: 8,
      })
    : [];

  const historyContents = recentMessages.reverse().map((msg) => ({
    role: msg.role === 'model' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const currentParts = [{ text: effectivePrompt }];
  if (imageFile && imageFile.buffer) {
    currentParts.push({
      inlineData: {
        mimeType: imageFile.mimetype,
        data: imageFile.buffer.toString('base64'),
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        ...historyContents,
        {
          role: 'user',
          parts: currentParts,
        },
      ],
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiErrMsg =
      data?.error?.message || 'Không thể nhận phản hồi từ Gemini AI.';
    console.error('Gemini API error:', data);
    throw createHttpError(502, `Lỗi Gemini API: ${apiErrMsg}`);
  }

  const replyText =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join('\n')
      .trim() || '';

  if (!replyText) {
    throw createHttpError(
      502,
      'Gemini AI không trả về nội dung phù hợp. Vui lòng thử diễn đạt lại câu hỏi.'
    );
  }

  return prisma.$transaction(async (tx) => {
    let activeSession;
    if (parsedSessionId) {
      activeSession = await tx.aiChatSession.update({
        where: { id: parsedSessionId },
        data: { updatedAt: new Date() },
      });
    } else {
      activeSession = await tx.aiChatSession.create({
        data: {
          userId: uid,
          title: buildSessionTitle(effectivePrompt),
        },
      });
    }

    const userMessage = await tx.aiChatMessage.create({
      data: {
        userId: uid,
        sessionId: activeSession.id,
        role: 'user',
        content: effectivePrompt,
        hasImage: Boolean(imageFile),
      },
    });

    const assistantMessage = await tx.aiChatMessage.create({
      data: {
        userId: uid,
        sessionId: activeSession.id,
        role: 'model',
        content: replyText,
        hasImage: false,
      },
    });

    return {
      session: activeSession,
      userMessage,
      assistantMessage,
    };
  });
}

module.exports = {
  listChatSessions,
  getSessionMessages,
  deleteChatSession,
  getChatHistory,
  clearChatHistory,
  sendChatMessage,
};
