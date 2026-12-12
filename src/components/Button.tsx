import React from 'react';
import { cn } from '../lib/utils';
import SpecularButton from './SpecularButton';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
};

// [UI COMPONENT] Button - Renders the Button view with React Bits Specular effect
export function Button({ variant = 'primary', size = 'md', className, children, ...props }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const isOutline = variant === 'outline';
  const isSecondary = variant === 'secondary';
  
  if (variant === 'ghost') {
    const baseStyles = "relative inline-flex items-center justify-center font-semibold overflow-hidden rounded-full transition-all duration-300 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#E2B87C] active:scale-[0.98]";
    const sizes = { sm: "text-sm px-4 py-2 min-h-[38px]", md: "text-base px-6 py-2.5 min-h-[48px]", lg: "text-base px-8 py-3.5 min-h-[54px]" };
    return (
      <button 
        className={cn(baseStyles, sizes[size], "bg-transparent text-[#7A7369] hover:text-[#3E3A35] hover:bg-[#F0EEE9]/80 border border-transparent shadow-none", className)}
        {...props}
      >
        <span className="relative z-10 flex items-center justify-center gap-2 w-full tracking-wide drop-shadow-sm">{children}</span>
      </button>
    );
  }

  // Perennial Visa colors derived directly from call button:
  // Primary: call button gold #E2B87C with deep contrast text #0A0A31 and shining polished silver ring
  // Secondary: soft warm background #F0EEE9 with dark text #3E3A35
  // Outline: warm gold-accented background with call button gold rim #E2B87C and gold text
  const getTint = () => {
    if (isPrimary) return '#E2B87C'; // Exact gold from call button
    if (isSecondary) return '#F0EEE9';
    return '#E2B87C'; // Warm gold tint
  };

  const getTextColor = () => {
    if (isPrimary) return '#0A0A31'; // Deep contrast navy from call button
    if (isSecondary) return '#3E3A35';
    return '#7A4D0E'; // Rich deep gold text
  };
  
  const getBaseColor = () => {
    if (isPrimary) return '#D8DEE4'; // Bright polished metallic silver ring
    if (isSecondary) return '#D9CFBE';
    return '#D8DEE4'; // Shining silver ring
  };
  
  const getLineColor = () => {
    return '#FFFFFF'; // Pure brilliant shining silver-white specular highlight
  };

  const getTintOpacity = () => {
    if (isPrimary) return 1;
    if (isSecondary) return 1;
    return 0.15; // Soft gold tint so outline buttons never render as plain white
  };

  return (
    <SpecularButton
      size={size}
      radius={9999}
      className={className}
      tint={getTint()}
      tintOpacity={getTintOpacity()}
      textColor={getTextColor()}
      lineColor={getLineColor()}
      baseColor={getBaseColor()}
      intensity={1.2}
      idleIntensity={0.65}
      shineSize={8}
      shineFade={22}
      thickness={1.6}
      glow={0.95}
      speed={0.14}
      autoAnimate={true}
      followMouse={true}
      proximity={85}
      data-variant={variant}
      {...props}
    >
      {children}
    </SpecularButton>
  );
}
