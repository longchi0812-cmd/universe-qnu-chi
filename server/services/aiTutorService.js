const prisma = require('../prismaClient');

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const SYSTEM_INSTRUCTION =
  'Bạn là Trợ lý AI Học tập UniVerse QNU (Đại học Quy Nhơn). Hãy trả lời bằng tiếng Việt rõ ràng, chính xác, dễ hiểu. Khi giải bài tập hoặc phân tích ảnh bài toán, hãy trình bày từng bước logic (Tóm tắt đề -> Phương pháp -> Lời giải chi tiết -> Đáp án).';

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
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
  await prisma.aiChatMessage.deleteMany({
    where: { userId: Number(userId) },
  });
  return { message: 'Đã xóa lịch sử trò chuyện và bắt đầu phiên mới.' };
}

/**
 * Gửi câu hỏi học tập (kèm hình ảnh bài toán nếu có) tới Google Gemini API.
 */
async function sendChatMessage(userId, { prompt, imageFile }) {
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw createHttpError(
      500,
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thêm vào server/.env.'
    );
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const effectivePrompt =
    trimmedPrompt || 'Hãy phân tích hình ảnh bài toán này và giải chi tiết từng bước.';

  const recentMessages = await prisma.aiChatMessage.findMany({
    where: { userId: uid },
    orderBy: { id: 'desc' },
    take: 8,
  });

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

  const [userMessage, assistantMessage] = await prisma.$transaction([
    prisma.aiChatMessage.create({
      data: {
        userId: uid,
        role: 'user',
        content: effectivePrompt,
        hasImage: Boolean(imageFile),
      },
    }),
    prisma.aiChatMessage.create({
      data: {
        userId: uid,
        role: 'model',
        content: replyText,
        hasImage: false,
      },
    }),
  ]);

  return { userMessage, assistantMessage };
}

module.exports = {
  getChatHistory,
  clearChatHistory,
  sendChatMessage,
};
