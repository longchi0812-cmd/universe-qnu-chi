import { useEffect, useState } from 'react';
import {
  addPostComment,
  createPost,
  deletePost,
  fetchFeedPosts,
  hidePost,
  reactToPost,
  reportPost,
  resolveMediaUrl,
  toggleCommentLike,
} from '../services/postService';

const REACTIONS = [
  { type: 'LIKE', label: 'Thích', icon: '👍' },
  { type: 'HAHA', label: 'Haha', icon: '😂' },
  { type: 'SAD', label: 'Buồn', icon: '😢' },
  { type: 'ANGRY', label: 'Phẫn nộ', icon: '😡' },
];

function CommentNode({
  comment,
  postId,
  depth = 0,
  onReplySubmit,
  onToggleLike,
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await onReplySubmit(postId, replyText.trim(), comment.id);
      setReplyText('');
      setReplyOpen(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={depth > 0 ? 'ml-6 pl-3 border-l-2 border-slate-200 mt-2.5' : 'mt-3'}>
      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">
            {comment.author?.fullName || 'Sinh viên QNU'}
          </span>
          <span className="text-[11px] text-slate-400">
            {new Date(comment.createdAt).toLocaleString('vi-VN')}
          </span>
        </div>
        <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{comment.content}</p>
        <div className="mt-1.5 flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => onToggleLike(comment.id)}
            className={`font-semibold transition-colors ${
              comment.isLikedByMe ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {comment.isLikedByMe ? 'Đã thích' : 'Thích'} ({comment.likeCount})
          </button>
          <button
            type="button"
            onClick={() => setReplyOpen((prev) => !prev)}
            className="font-semibold text-slate-500 hover:text-slate-800"
          >
            Trả lời
          </button>
        </div>

        {replyOpen && (
          <form onSubmit={handleSendReply} className="mt-2 flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Trả lời ${comment.author?.fullName || ''}...`}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              Gửi
            </button>
          </form>
        )}
      </div>

      {comment.replies?.map((child) => (
        <CommentNode
          key={child.id}
          comment={child}
          postId={postId}
          depth={depth + 1}
          onReplySubmit={onReplySubmit}
          onToggleLike={onToggleLike}
        />
      ))}
    </div>
  );
}

export default function FeedPage({ user }) {
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [commentInputs, setCommentInputs] = useState({});
  const [reportingPostId, setReportingPostId] = useState(null);
  const [reportReason, setReportReason] = useState('Nội dung không phù hợp');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchFeedPosts()
      .then((data) => {
        if (!active) return;
        setPosts(data.posts || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải bảng tin.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearSelectedImage = () => {
    setImageFile(null);
    setImagePreview('');
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const data = await createPost({ content, imageFile });
      setPosts((prev) => [data.post, ...prev]);
      setContent('');
      clearSelectedImage();
      setSuccessMsg(data.message || 'Đăng bài viết thành công!');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đăng bài viết.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (postId, type) => {
    setError('');
    try {
      const res = await reactToPost(postId, type);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                reactionCounts: res.reactionCounts,
                totalReactions: res.totalReactions,
                myReaction: res.myReaction,
              }
            : p
        )
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thả cảm xúc.');
    }
  };

  const handleCommentSubmit = async (postId, text, parentId = null) => {
    setError('');
    try {
      const res = await addPostComment(postId, { content: text, parentId });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, comments: res.comments, totalComments: res.totalComments }
            : p
        )
      );
      if (!parentId) {
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đăng bình luận.');
    }
  };

  const handleToggleCommentLike = async (commentId) => {
    setError('');
    try {
      const res = await toggleCommentLike(commentId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === res.postId
            ? { ...p, comments: res.comments, totalComments: res.totalComments }
            : p
        )
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thích bình luận.');
    }
  };

  const handleHidePost = async (postId) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await hidePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setSuccessMsg(res.message || 'Đã ẩn bài viết.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể ẩn bài viết.');
    }
  };

  const handleReportSubmit = async (postId) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await reportPost(postId, reportReason);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isReportedByMe: true } : p))
      );
      setReportingPostId(null);
      setSuccessMsg(res.message || 'Đã gửi báo cáo vi phạm.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi báo cáo.');
    }
  };

  const handleDeletePost = async (postId) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setSuccessMsg(res.message || 'Đã xóa bài viết.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa bài viết.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Composer */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h1 className="text-lg font-bold text-slate-900 mb-3">
          Bảng tin cộng đồng UniVerse QNU
        </h1>

        {error && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
          >
            {successMsg}
          </div>
        )}

        <form onSubmit={handleCreatePost} className="space-y-3">
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Bạn muốn chia sẻ điều gì với sinh viên QNU hôm nay? (Từ ngữ thô tục sẽ tự động được lọc)"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />

          {imagePreview && (
            <div className="relative inline-block">
              <img
                src={imagePreview}
                alt="Xem trước"
                className="max-h-56 rounded-xl border border-slate-200 object-cover"
              />
              <button
                type="button"
                onClick={clearSelectedImage}
                className="absolute top-2 right-2 rounded-full bg-slate-900/75 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900"
              >
                Bỏ ảnh
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              + Đính kèm hình ảnh
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Đang đăng...' : 'Đăng bài viết'}
            </button>
          </div>
        </form>
      </div>

      {/* Feed List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải bảng tin...
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có bài viết nào. Hãy là người đầu tiên chia sẻ trên bảng tin!
        </div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => {
            const canDelete =
              post.authorId === user?.id || user?.role === 'ADMIN';

            return (
              <article
                key={post.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {post.author?.avatarUrl ? (
                      <img
                        src={resolveMediaUrl(post.author.avatarUrl)}
                        alt={post.author.fullName}
                        className="h-10 w-10 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center">
                        {post.author?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {post.author?.fullName || 'Sinh viên QNU'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {new Date(post.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleHidePost(post.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Ẩn bài
                    </button>
                    {!post.isReportedByMe ? (
                      <button
                        type="button"
                        onClick={() =>
                          setReportingPostId((prev) =>
                            prev === post.id ? null : post.id
                          )
                        }
                        className="rounded-lg border border-amber-200 px-2.5 py-1 font-medium text-amber-700 hover:bg-amber-50"
                      >
                        Báo cáo
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-amber-600">
                        Đã báo cáo
                      </span>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="rounded-lg border border-red-200 px-2.5 py-1 font-medium text-red-600 hover:bg-red-50"
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>

                {/* Report inline box */}
                {reportingPostId === post.id && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex flex-wrap items-center gap-2">
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="Nội dung không phù hợp">Nội dung không phù hợp</option>
                      <option value="Ngôn từ thô tục / xúc phạm">Ngôn từ thô tục / xúc phạm</option>
                      <option value="Spam / Quảng cáo">Spam / Quảng cáo</option>
                      <option value="Thông tin sai sự thật">Thông tin sai sự thật</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleReportSubmit(post.id)}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Gửi báo cáo
                    </button>
                  </div>
                )}

                {/* Content & Image */}
                {post.content && (
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {post.content}
                  </p>
                )}

                {post.imageUrl && (
                  <img
                    src={resolveMediaUrl(post.imageUrl)}
                    alt="Hình ảnh bài viết"
                    className="w-full max-h-96 rounded-xl border border-slate-200 object-cover"
                  />
                )}

                {/* 4 Reactions Bar */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {REACTIONS.map((r) => {
                      const active = post.myReaction === r.type;
                      const count = post.reactionCounts?.[r.type] || 0;
                      return (
                        <button
                          key={r.type}
                          type="button"
                          onClick={() => handleReact(post.id, r.type)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {r.icon} {r.label} {count > 0 ? `(${count})` : ''}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs text-slate-500">
                    {post.totalComments} bình luận
                  </span>
                </div>

                {/* Comment Composer & Tree */}
                <div className="pt-2 border-t border-slate-100">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = commentInputs[post.id] || '';
                      if (text.trim()) {
                        handleCommentSubmit(post.id, text.trim(), null);
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                      placeholder="Viết bình luận..."
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
                    >
                      Bình luận
                    </button>
                  </form>

                  {post.comments?.map((comment) => (
                    <CommentNode
                      key={comment.id}
                      comment={comment}
                      postId={post.id}
                      onReplySubmit={handleCommentSubmit}
                      onToggleLike={handleToggleCommentLike}
                    />
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
