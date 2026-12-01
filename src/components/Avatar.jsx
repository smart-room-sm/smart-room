import React from 'react';
import { Camera } from 'lucide-react';

/**
 * Reusable Avatar component supporting cropped profile photo (photo_url) or initial letter fallback,
 * with an optional camera edit button overlay.
 */
export default function Avatar({
  src,
  name = 'User',
  sizeClass = 'w-12 h-12',
  textClass = 'text-lg',
  roundedClass = 'rounded-2xl',
  bgClass = 'bg-[#22C55E]/20 border border-[#22C55E]/40 text-[#22C55E]',
  onEditClick,
  editLabel = 'Upload Photo'
}) {
  const initial = (name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className={`relative inline-flex shrink-0 ${sizeClass}`}>
      <div
        className={`w-full h-full ${roundedClass} overflow-hidden flex items-center justify-center font-black ${textClass} ${
          src ? 'bg-slate-900 border border-white/20' : bgClass
        }`}
      >
        {src ? (
          <img
            src={src}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initial}</span>
        )}
      </div>

      {onEditClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditClick();
          }}
          title={editLabel}
          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] border-2 border-[#042F24] flex items-center justify-center shadow-md transition cursor-pointer"
        >
          <Camera className="w-3 h-3 stroke-[2.5]" />
        </button>
      )}
    </div>
  );
}
