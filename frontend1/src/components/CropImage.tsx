import { useState } from 'react';
import { Sprout } from 'lucide-react';

interface CropImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function CropImage({ src, alt, className = '' }: CropImageProps) {
  const [failed, setFailed] = useState(false);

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
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
