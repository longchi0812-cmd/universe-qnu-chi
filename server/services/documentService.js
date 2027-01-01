const prisma = require('../prismaClient');

const ALLOWED_CATEGORIES = [
  'Đề cương',
  'Slide bài giảng',
  'Đề thi mẫu',
  'Tài liệu tham khảo',
];

const SAMPLE_DOCUMENTS = [
  {
    title: 'Đề cương ôn tập cuối kỳ Công nghệ Phần mềm (UML & Kiểm thử)',
    courseCode: 'IT3080',
    subjectName: 'Công nghệ Phần mềm',
    category: 'Đề cương',
    fileUrl: 'https://drive.google.com/drive/folders/sample-it3080',
    description: 'Tổng hợp câu hỏi lý thuyết, sơ đồ Use-Case, Class Diagram và bài tập mẫu.',
  },
  {
    title: 'Slide bài giảng Cấu trúc dữ liệu & Giải thuật (Cây & Đồ thị)',
    courseCode: 'IT2010',
    subjectName: 'Cấu trúc dữ liệu & Giải thuật',
    category: 'Slide bài giảng',
    fileUrl: 'https://drive.google.com/drive/folders/sample-it2010',
    description: 'Slide đầy đủ từ chương 1 đến chương 6 kèm code minh họa C++.',
  },
  {
    title: 'Tổng hợp đề thi mẫu Cơ sở dữ liệu QNU 2024-2026',
    courseCode: 'IT2030',
    subjectName: 'Cơ sở dữ liệu',
    category: 'Đề thi mẫu',
    fileUrl: 'https://drive.google.com/drive/folders/sample-it2030',
    description: 'Gồm 5 đề thi có đáp án phần đại số quan hệ và truy vấn SQL.',
  },
  {
    title: 'Tài liệu tham khảo Phát triển Ứng dụng Web (React & Express)',
    courseCode: 'IT3110',
    subjectName: 'Phát triển Ứng dụng Web',
    category: 'Tài liệu tham khảo',
    fileUrl: 'https://react.dev/learn',
    description: 'Hướng dẫn thực hành REST API, Prisma ORM và React Hooks.',
  },
];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function ensureSampleDocuments(fallbackAuthorId) {
  const count = await prisma.sharedDocument.count();
  if (count > 0) return;

  await prisma.$transaction(async (tx) => {
    const countInTx = await tx.sharedDocument.count();
    if (countInTx > 0) return;

    await tx.sharedDocument.createMany({
      data: SAMPLE_DOCUMENTS.map((doc) => ({
        authorId: Number(fallbackAuthorId),
        ...doc,
      })),
    });
  });
}

async function listSharedDocuments(userId, { search, category } = {}) {
  await ensureSampleDocuments(userId);

  const docs = await prisma.sharedDocument.findMany({
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          studentId: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const keyword = typeof search === 'string' ? search.trim().toLowerCase() : '';
  const catFilter = typeof category === 'string' ? category.trim() : '';

  const filtered = docs.filter((doc) => {
    const matchCategory = !catFilter || catFilter === 'ALL' || doc.category === catFilter;
    const matchSearch =
      !keyword ||
      doc.title.toLowerCase().includes(keyword) ||
      doc.courseCode.toLowerCase().includes(keyword) ||
      doc.subjectName.toLowerCase().includes(keyword) ||
      (doc.description && doc.description.toLowerCase().includes(keyword));
    return matchCategory && matchSearch;
  });

  return {
    categories: ALLOWED_CATEGORIES,
    documents: filtered,
  };
}

async function createSharedDocument(userId, payload) {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const courseCode =
    typeof payload.courseCode === 'string' ? payload.courseCode.trim().toUpperCase() : '';
  const subjectName = typeof payload.subjectName === 'string' ? payload.subjectName.trim() : '';
  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  const fileUrl = typeof payload.fileUrl === 'string' ? payload.fileUrl.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';

  if (!title || !courseCode || !subjectName || !category || !fileUrl) {
    throw createHttpError(
      400,
      'Vui lòng nhập đầy đủ tiêu đề, mã học phần, tên môn học, phân loại và liên kết tài liệu.'
    );
  }

  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw createHttpError(400, 'Phân loại tài liệu không hợp lệ.');
  }

  if (!isValidHttpUrl(fileUrl)) {
    throw createHttpError(
      400,
      'Liên kết tài liệu phải là URL hợp lệ bắt đầu bằng http:// hoặc https://.'
    );
  }

  return prisma.sharedDocument.create({
    data: {
      authorId: Number(userId),
      title,
      courseCode,
      subjectName,
      category,
      fileUrl,
      description: description || null,
    },
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          studentId: true,
        },
      },
    },
  });
}

async function deleteSharedDocument(userId, userRole, docIdInput) {
  const id = Number(docIdInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Mã tài liệu không hợp lệ.');
  }

  const doc = await prisma.sharedDocument.findUnique({ where: { id } });
  if (!doc) {
    throw createHttpError(404, 'Không tìm thấy tài liệu.');
  }

  if (doc.authorId !== Number(userId) && userRole !== 'ADMIN') {
    throw createHttpError(403, 'Bạn chỉ có thể xóa tài liệu do chính mình chia sẻ.');
  }

  await prisma.sharedDocument.delete({ where: { id } });
}

module.exports = {
  listSharedDocuments,
  createSharedDocument,
  deleteSharedDocument,
};
