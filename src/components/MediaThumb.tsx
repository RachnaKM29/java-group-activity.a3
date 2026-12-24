import { useState } from 'react';
import { MonitorPlay, Image as ImageIcon } from 'lucide-react';

interface MediaThumbProps {
  src?: string;
  alt: string;
  mediaType?: 'BANNER' | 'VIDEO' | string;
  className?: string;
}

export function MediaThumb({ src, alt, mediaType = 'BANNER', className = '' }: MediaThumbProps) {
  const [failed, setFailed] = useState(false);
  const isVideoFile =
    mediaType === 'VIDEO' && src && /\.(mp4|webm)(\?|$)/i.test(src);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        {mediaType === 'VIDEO' ? (
          <MonitorPlay className="w-7 h-7 mb-1.5 opacity-70" />
        ) : (
          <ImageIcon className="w-7 h-7 mb-1.5 opacity-70" />
        )}
        <span className="text-xs font-medium px-3 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  if (isVideoFile) {
    return (
      <video
        src={src}
        controls
        muted
        className={`w-full h-full object-cover bg-slate-900 ${className}`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
