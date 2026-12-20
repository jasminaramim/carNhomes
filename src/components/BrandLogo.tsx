import React from 'react';

interface BrandLogoProps {
  variant?: 'default' | 'boxed';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'default' }) => {
  const logoImg = (
    <img
      src="/assets/CarNhomesLogo.jpeg"
      alt="CarNhomes"
      className={
        variant === 'boxed'
          ? 'h-16 sm:h-[70px] w-auto object-contain select-none'
          : 'h-[58px] sm:h-[68px] w-auto object-contain mix-blend-multiply select-none'
      }
      draggable={false}
    />
  );

  if (variant === 'boxed') {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white shadow-sm shrink-0">
        {logoImg}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap shrink-0">
      {logoImg}
    </span>
  );
};
