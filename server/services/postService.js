const fs = require('node:fs');
const path = require('node:path');
const prisma = require('../prismaClient');

const ALLOWED_REACTIONS = ['LIKE', 'HAHA', 'SAD', 'ANGRY'];
const BADWORDS_PATH = path.join(__dirname, '..', 'data', 'badwords.json');

let cachedBadWords = null;

function getBadWords() {
  if (cachedBadWords) return cachedBadWords;
  try {
    const raw = fs.readFileSync(BADWORDS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    cachedBadWords = Array.isArray(parsed)
      ? parsed.filter((w) => typeof w === 'string' && w.trim().length > 0)
      : [];
  } catch {
    cachedBadWords = [];
  }
  return cachedBadWords;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function filterBadWords(text) {
  if (typeof text !== 'string') return '';
  let result = text.trim();
  const words = getBadWords();

  for (const word of words) {
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(word)}(?=$|\\s|[.,!?;:])`, 'giu');
    result = result.replace(pattern, (match, prefix) => `${prefix}***`);
  }
  return result;
}

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function buildCommentTree(flatComments, currentUserId) {
  const nodeMap = new Map();
  const roots = [];

  for (const c of flatComments) {
    nodeMap.set(c.id, {
      id: c.id,
      postId: c.postId,
      parentId: c.parentId,
      content: c.content,
      createdAt: c.createdAt,
      author: c.author,
      likeCount: c.likes.length,
      isLikedByMe: c.likes.some((l) => l.userId === currentUserId),
      replies: [],
    });
  }

  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function formatPost(post, currentUserId) {
  const reactionCounts = { LIKE: 0, HAHA: 0, SAD: 0, ANGRY: 0 };
  let myReaction = null;

  for (const r of post.reactions) {
    if (Object.hasOwn(reactionCounts, r.type)) {
      reactionCounts[r.type] += 1;
    }
    if (r.userId === currentUserId) {
      myReaction = r.type;
    }
  }

  return {
    id: post.id,
    authorId: post.authorId,
    author: post.author,
    content: post.content,
    imageUrl: post.imageUrl,
    createdAt: post.createdAt,
    reactionCounts,
    totalReactions: post.reactions.length,
    myReaction,
    comments: buildCommentTree(post.comments, currentUserId),
    totalComments: post.comments.length,
    reportCount: post.reports.length,
    isReportedByMe: post.reports.some((rep) => rep.reporterId === currentUserId),
  };
}

async function listFeedPosts(userId) {
  const uid = Number(userId);
  const hiddenRows = await prisma.hiddenPost.findMany({
    where: { userId: uid },
    select: { postId: true },
  });
  const hiddenIds = hiddenRows.map((h) => h.postId);

  const posts = await prisma.post.findMany({
    where: hiddenIds.length > 0 ? { id: { notIn: hiddenIds } } : undefined,
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          studentId: true,
          avatarUrl: true,
        },
      },
      reactions: {
        select: { userId: true, type: true },
      },
      comments: {
        include: {
          author: {
            select: {
              id: true,
              fullName: true,
              studentId: true,
              avatarUrl: true,
            },
          },
          likes: {
            select: { userId: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      reports: {
        select: { reporterId: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return posts.map((post) => formatPost(post, uid));
}

async function createPost(userId, { content, imageUrl }) {
  const cleanedContent = filterBadWords(content);
  if (!cleanedContent && !imageUrl) {
    throw createHttpError(400, 'Vui lòng nhập nội dung bài viết hoặc chọn hình ảnh.');
  }

  const created = await prisma.post.create({
    data: {
      authorId: Number(userId),
      content: cleanedContent,
      imageUrl: imageUrl || null,
    },
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          studentId: true,
          avatarUrl: true,
        },
      },
      reactions: { select: { userId: true, type: true } },
      comments: {
        include: {
          author: {
            select: { id: true, fullName: true, studentId: true, avatarUrl: true },
          },
          likes: { select: { userId: true } },
        },
      },
      reports: { select: { reporterId: true } },
    },
  });

  return formatPost(created, Number(userId));
}

async function togglePostReaction(userId, postIdInput, typeInput) {
  const uid = Number(userId);
  const postId = Number(postIdInput);
  const type = typeof typeInput === 'string' ? typeInput.trim().toUpperCase() : '';

  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }
  if (!ALLOWED_REACTIONS.includes(type)) {
    throw createHttpError(400, 'Loại cảm xúc phải là LIKE, HAHA, SAD hoặc ANGRY.');
  }

  await prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId }, select: { id: true } });
    if (!post) {
      throw createHttpError(404, 'Không tìm thấy bài viết.');
    }

    const existing = await tx.postReaction.findUnique({
      where: { postId_userId: { postId, userId: uid } },
    });

    if (existing && existing.type === type) {
      await tx.postReaction.delete({ where: { id: existing.id } });
    } else if (existing) {
      await tx.postReaction.update({
        where: { id: existing.id },
        data: { type },
      });
    } else {
      await tx.postReaction.create({
        data: { postId, userId: uid, type },
      });
    }
  });

  const allReactions = await prisma.postReaction.findMany({
    where: { postId },
    select: { userId: true, type: true },
  });

  const reactionCounts = { LIKE: 0, HAHA: 0, SAD: 0, ANGRY: 0 };
  let myReaction = null;
  for (const r of allReactions) {
    if (Object.hasOwn(reactionCounts, r.type)) reactionCounts[r.type] += 1;
    if (r.userId === uid) myReaction = r.type;
  }

  return { postId, reactionCounts, totalReactions: allReactions.length, myReaction };
}

async function addComment(userId, postIdInput, { content, parentId }) {
  const uid = Number(userId);
  const postId = Number(postIdInput);
  const cleanedContent = filterBadWords(content);

  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }
  if (!cleanedContent) {
    throw createHttpError(400, 'Vui lòng nhập nội dung bình luận.');
  }

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) {
    throw createHttpError(404, 'Không tìm thấy bài viết.');
  }

  let validParentId = null;
  if (parentId !== undefined && parentId !== null && parentId !== '') {
    const parsedParentId = Number(parentId);
    if (!Number.isInteger(parsedParentId) || parsedParentId <= 0) {
      throw createHttpError(400, 'Mã bình luận cha không hợp lệ.');
    }
    const parentComment = await prisma.postComment.findUnique({
      where: { id: parsedParentId },
      select: { id: true, postId: true },
    });
    if (!parentComment || parentComment.postId !== postId) {
      throw createHttpError(404, 'Không tìm thấy bình luận cần trả lời.');
    }
    validParentId = parsedParentId;
  }

  await prisma.postComment.create({
    data: {
      postId,
      authorId: uid,
      parentId: validParentId,
      content: cleanedContent,
    },
  });

  const flatComments = await prisma.postComment.findMany({
    where: { postId },
    include: {
      author: {
        select: { id: true, fullName: true, studentId: true, avatarUrl: true },
      },
      likes: { select: { userId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return {
    postId,
    comments: buildCommentTree(flatComments, uid),
    totalComments: flatComments.length,
  };
}

async function toggleCommentLike(userId, commentIdInput) {
  const uid = Number(userId);
  const commentId = Number(commentIdInput);

  if (!Number.isInteger(commentId) || commentId <= 0) {
    throw createHttpError(400, 'Mã bình luận không hợp lệ.');
  }

  const comment = await prisma.postComment.findUnique({
    where: { id: commentId },
    select: { id: true, postId: true },
  });
  if (!comment) {
    throw createHttpError(404, 'Không tìm thấy bình luận.');
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.commentLike.findUnique({
      where: { commentId_userId: { commentId, userId: uid } },
    });

    if (existing) {
      await tx.commentLike.delete({ where: { id: existing.id } });
    } else {
      await tx.commentLike.create({ data: { commentId, userId: uid } });
    }
  });

  const flatComments = await prisma.postComment.findMany({
    where: { postId: comment.postId },
    include: {
      author: {
        select: { id: true, fullName: true, studentId: true, avatarUrl: true },
      },
      likes: { select: { userId: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return {
    postId: comment.postId,
    comments: buildCommentTree(flatComments, uid),
    totalComments: flatComments.length,
  };
}

async function hidePostForUser(userId, postIdInput) {
  const uid = Number(userId);
  const postId = Number(postIdInput);

  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) {
    throw createHttpError(404, 'Không tìm thấy bài viết.');
  }

  await prisma.hiddenPost.upsert({
    where: { userId_postId: { userId: uid, postId } },
    update: {},
    create: { userId: uid, postId },
  });
}

async function reportPost(userId, postIdInput, reasonInput) {
  const uid = Number(userId);
  const postId = Number(postIdInput);
  const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';

  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }
  if (!reason) {
    throw createHttpError(400, 'Vui lòng nhập hoặc chọn lý do báo cáo vi phạm.');
  }

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) {
    throw createHttpError(404, 'Không tìm thấy bài viết.');
  }

  const existing = await prisma.postReport.findUnique({
    where: { postId_reporterId: { postId, reporterId: uid } },
  });
  if (existing) {
    throw createHttpError(409, 'Bạn đã báo cáo bài viết này trước đó rồi.');
  }

  await prisma.postReport.create({
    data: {
      postId,
      reporterId: uid,
      reason,
    },
  });
}

async function deletePost(userId, userRole, postIdInput) {
  const postId = Number(postIdInput);
  if (!Number.isInteger(postId) || postId <= 0) {
    throw createHttpError(400, 'Mã bài viết không hợp lệ.');
  }

  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) {
    throw createHttpError(404, 'Không tìm thấy bài viết.');
  }

  if (post.authorId !== Number(userId) && userRole !== 'ADMIN') {
    throw createHttpError(403, 'Bạn chỉ có thể xóa bài viết của chính mình.');
  }

  await prisma.post.delete({ where: { id: postId } });
}

module.exports = {
  listFeedPosts,
  createPost,
  togglePostReaction,
  addComment,
  toggleCommentLike,
  hidePostForUser,
  reportPost,
  deletePost,
};
