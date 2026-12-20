import React, { useState } from 'react';
import { Bike, Building2, Car, Package } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  category?: 'cars' | 'bikes' | 'properties' | 'accessories';
  className?: string;
  loading?: 'lazy' | 'eager';
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  category = 'cars',
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon =
      category === 'bikes'
        ? Bike
        : category === 'properties'
          ? Building2
          : category === 'accessories'
            ? Package
            : Car;

    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#edf8f1] via-slate-50 to-slate-100 text-[#0f7640]/60 p-4 text-center">
        <Icon className="w-10 h-10 stroke-[1.5]" />
        <span className="text-xs font-medium text-slate-500 line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
