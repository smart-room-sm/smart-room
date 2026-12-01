import React, { useState, useRef, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, Move, Check, RotateCcw } from 'lucide-react';

/**
 * Interactive 1:1 Image Cropper Modal (Drag/Reposition + Zoom In/Out)
 * Outputs a compressed 240x240 JPEG Data URL suitable for Firestore storage.
 */
export default function ImageCropperModal({
  isOpen,
  imageFile,
  title = 'Crop Profile Photo',
  onClose,
  onSave
}) {
  const [imageSrc, setImageSrc] = useState(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0, startX: 0, startY: 0 });
  const imgRef = useRef(null);
  const CROP_VIEW_SIZE = 260;

  useEffect(() => {
    if (!isOpen || !imageFile) {
      setImageSrc(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result);
      setZoom(1.1);
      setOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(imageFile);
  }, [isOpen, imageFile]);

  const handleImageLoad = (e) => {
    const img = e.target;
    setNaturalSize({
      width: img.naturalWidth || 1,
      height: img.naturalHeight || 1
    });
  };

  if (!isOpen || !imageSrc) return null;

  // Base scale so shorter edge covers CROP_VIEW_SIZE
  const baseScale =
    naturalSize.width && naturalSize.height
      ? Math.max(CROP_VIEW_SIZE / naturalSize.width, CROP_VIEW_SIZE / naturalSize.height)
      : 1;
  const effectiveScale = baseScale * zoom;
  const displayWidth = naturalSize.width * effectiveScale;
  const displayHeight = naturalSize.height * effectiveScale;

  const clampOffset = (nextX, nextY) => {
    const maxX = Math.max(0, (displayWidth - CROP_VIEW_SIZE) / 2);
    const maxY = Math.max(0, (displayHeight - CROP_VIEW_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY))
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: offset.x,
      startY: offset.y
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.startX + dx, dragStartRef.current.startY + dy));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleZoomChange = (newZoom) => {
    const clampedZoom = Math.min(3.5, Math.max(1, Number(newZoom)));
    setZoom(clampedZoom);
    // Re-clamp offset at new zoom
    const nextScale = baseScale * clampedZoom;
    const nextW = naturalSize.width * nextScale;
    const nextH = naturalSize.height * nextScale;
    const maxX = Math.max(0, (nextW - CROP_VIEW_SIZE) / 2);
    const maxY = Math.max(0, (nextH - CROP_VIEW_SIZE) / 2);
    setOffset(prev => ({
      x: Math.min(maxX, Math.max(-maxX, prev.x)),
      y: Math.min(maxY, Math.max(-maxY, prev.y))
    }));
  };

  const handleCropAndSave = async () => {
    if (!imgRef.current) return;
    setSaving(true);
    try {
      const OUTPUT_SIZE = 240;
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');

      // White background behind transparent images
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      // Map crop view coordinates back to source image coordinates
      const viewToOut = OUTPUT_SIZE / CROP_VIEW_SIZE;
      const drawW = displayWidth * viewToOut;
      const drawH = displayHeight * viewToOut;
      const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * viewToOut;
      const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * viewToOut;

      ctx.drawImage(imgRef.current, drawX, drawY, drawW, drawH);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      await onSave(dataUrl);
      onClose();
    } catch (err) {
      console.error('Crop error:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-black text-slate-900 text-base">{title}</h3>
            <p className="text-[11px] text-slate-500">Drag to center face & use slider to zoom</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Cropper Viewport */}
        <div className="my-5 flex flex-col items-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
            className="relative overflow-hidden rounded-2xl bg-slate-900 cursor-grab active:cursor-grabbing touch-none select-none shadow-inner border-2 border-emerald-500/40"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop Preview"
              onLoad={handleImageLoad}
              draggable={false}
              style={{
                width: displayWidth || 'auto',
                height: displayHeight || 'auto',
                maxWidth: 'none',
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`
              }}
            />

            {/* Circular face-guide mask overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className="w-[220px] h-[220px] rounded-full border-2 border-[#22C55E] shadow-[0_0_0_9999px_rgba(7,19,38,0.52)]"
              />
            </div>

            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold flex items-center gap-1">
              <Move className="w-3 h-3 text-[#22C55E]" />
              <span>Drag to adjust</span>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="w-full mt-4 flex items-center gap-2.5 px-1">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.2)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min="1"
              max="3.5"
              step="0.05"
              value={zoom}
              onChange={(e) => handleZoomChange(e.target.value)}
              className="flex-1 accent-[#064E3B] cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.2)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1.1);
                setOffset({ x: 0, y: 0 });
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              title="Reset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleCropAndSave}
            className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4 text-[#22C55E]" />
            <span>{saving ? 'Saving...' : 'Save Photo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
