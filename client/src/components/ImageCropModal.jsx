import { useEffect, useRef, useState } from 'react';

export default function ImageCropModal({ file, type, onCancel, onConfirm }) {
  const isCover = type === 'cover';
  const frameWidth = isCover ? 480 : 280;
  const frameHeight = isCover ? 150 : 280;
  const outputWidth = isCover ? 1280 : 400;
  const outputHeight = isCover ? 400 : 400;

  const [imageEl, setImageEl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const getDrawMetrics = (img, targetW, targetH, currentZoom, currentOffset) => {
    const baseScale = Math.max(targetW / img.width, targetH / img.height);
    const scale = baseScale * currentZoom;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const maxOffsetX = Math.max(0, (drawW - targetW) / 2);
    const maxOffsetY = Math.max(0, (drawH - targetH) / 2);
    const clampedX = Math.min(maxOffsetX, Math.max(-maxOffsetX, currentOffset.x));
    const clampedY = Math.min(maxOffsetY, Math.max(-maxOffsetY, currentOffset.y));
    const dx = (targetW - drawW) / 2 + clampedX;
    const dy = (targetH - drawH) / 2 + clampedY;
    return { dx, dy, drawW, drawH, clampedX, clampedY };
  };

  useEffect(() => {
    if (!imageEl || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, frameWidth, frameHeight);
    const { dx, dy, drawW, drawH } = getDrawMetrics(
      imageEl,
      frameWidth,
      frameHeight,
      zoom,
      offset
    );
    ctx.drawImage(imageEl, dx, dy, drawW, drawH);
  }, [imageEl, zoom, offset, frameWidth, frameHeight]);

  const handlePointerDown = (e) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging || !imageEl) return;
    const nextOffset = {
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    };
    const { clampedX, clampedY } = getDrawMetrics(
      imageEl,
      frameWidth,
      frameHeight,
      zoom,
      nextOffset
    );
    setOffset({ x: clampedX, y: clampedY });
  };

  const handlePointerUp = () => setDragging(false);

  const handleSaveCrop = () => {
    if (!imageEl) return;
    setSubmitting(true);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outputWidth;
    outCanvas.height = outputHeight;
    const ctx = outCanvas.getContext('2d');

    const ratio = outputWidth / frameWidth;
    const { dx, dy, drawW, drawH } = getDrawMetrics(
      imageEl,
      frameWidth,
      frameHeight,
      zoom,
      offset
    );
    ctx.drawImage(imageEl, dx * ratio, dy * ratio, drawW * ratio, drawH * ratio);

    outCanvas.toBlob(
      async (blob) => {
        try {
          if (blob) {
            await onConfirm(blob);
          }
        } finally {
          setSubmitting(false);
        }
      },
      'image/jpeg',
      0.9
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">
          {isCover ? 'Cắt ảnh bìa' : 'Cắt ảnh đại diện'}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Kéo ảnh để căn chỉnh vị trí và dùng thanh trượt để phóng to/thu nhỏ.
        </p>

        <div className="mt-4 flex justify-center bg-slate-100 rounded-xl p-4 overflow-hidden">
          <canvas
            ref={canvasRef}
            width={frameWidth}
            height={frameHeight}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`border-2 border-blue-500 cursor-move touch-none bg-slate-200 max-w-full ${
              isCover ? 'rounded-lg' : 'rounded-full'
            }`}
          />
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Thu phóng</span>
            <span>{zoom.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="1"
            max="3"
            step="0.1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={submitting || !imageEl}
            onClick={handleSaveCrop}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? 'Đang tải lên...' : 'Cắt & Lưu ảnh'}
          </button>
        </div>
      </div>
    </div>
  );
}
