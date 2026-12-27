import { useEffect, useState } from 'react';
import { Sprout } from 'lucide-react';

interface CropImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function CropImage({ src, alt, className = '' }: CropImageProps) {
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(Boolean(src));

  useEffect(() => {
    setFailed(false);
    setLoading(Boolean(src));
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F241B] via-[#0D1619] to-[#090D10] text-emerald-500/50 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sprout className="w-6 h-6" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {loading && (
        <div
          className="absolute inset-0 bg-slate-200/70 dark:bg-white/[0.06] animate-pulse"
          aria-hidden="true"
        />
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setFailed(true);
        }}
        className={className}
      />
    </div>
  );
}
