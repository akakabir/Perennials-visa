import React from 'react';

interface CountryFlagProps {
  countryOrPlan?: string;
  flag?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

// [UI COMPONENT] CountryFlag - Universally renders crisp country flags without relying on system emoji fonts (which render as error/missing glyph boxes on certain mobile OSs)
export function CountryFlag({ countryOrPlan = '', flag = '', className = '', size = 'md' }: CountryFlagProps) {
  const norm = `${countryOrPlan} ${flag}`.toLowerCase();

  const sizeClasses = {
    sm: 'w-5 h-3.5 text-xs',
    md: 'w-7 h-5 text-sm',
    lg: 'w-9 h-6 text-base',
    xl: 'w-11 h-7 text-lg'
  };

  const containerClass = `inline-flex items-center justify-center shrink-0 rounded-[4px] shadow-sm overflow-hidden border border-[#D9CFBE]/60 select-none ${sizeClasses[size]} ${className}`;

  // Schengen / European Union
  if (norm.includes('schengen') || norm.includes('europe') || norm.includes('🇪🇺')) {
    return (
      <span className={`${containerClass} bg-[#003399]`} title="Schengen Area (EU)">
        <svg viewBox="0 0 810 540" className="w-full h-full">
          <rect width="810" height="540" fill="#003399"/>
          <g fill="#FFCC00" transform="translate(405,270) scale(45)">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => {
              const rad = (deg * Math.PI) / 180;
              const x = Math.sin(rad) * 4.2;
              const y = -Math.cos(rad) * 4.2;
              return (
                <circle key={deg} cx={x} cy={y} r="0.48" />
              );
            })}
          </g>
        </svg>
      </span>
    );
  }

  // Japan
  if (norm.includes('japan') || norm.includes('🇯🇵')) {
    return (
      <span className={`${containerClass} bg-white`} title="Japan">
        <svg viewBox="0 0 900 600" className="w-full h-full">
          <rect width="900" height="600" fill="#FFFFFF"/>
          <circle cx="450" cy="300" r="180" fill="#BC002D"/>
        </svg>
      </span>
    );
  }

  // United Kingdom / UK
  if (norm.includes('uk') || norm.includes('united kingdom') || norm.includes('britain') || norm.includes('🇬🇧')) {
    return (
      <span className={`${containerClass} bg-[#012169]`} title="United Kingdom">
        <svg viewBox="0 0 60 30" className="w-full h-full">
          <clipPath id="uk-clip"><path d="M0,0 v30 h60 v-30 z"/></clipPath>
          <path d="M0,0 v30 h60 v-30 z" fill="#012169"/>
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6"/>
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="2"/>
          <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10"/>
          <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6"/>
        </svg>
      </span>
    );
  }

  // United States / US
  if (norm.includes('us') || norm.includes('united states') || norm.includes('usa') || norm.includes('america') || norm.includes('🇺🇸')) {
    return (
      <span className={`${containerClass} bg-[#B22234]`} title="United States">
        <svg viewBox="0 0 741 390" className="w-full h-full">
          <rect width="741" height="390" fill="#B22234"/>
          {[30, 90, 150, 210, 270, 330].map(y => (
            <rect key={y} y={y} width="741" height="30" fill="#FFFFFF"/>
          ))}
          <rect width="296" height="210" fill="#3C3B6E"/>
          <g fill="#FFFFFF">
            {[20, 60, 100, 140, 180, 220, 260].map(x => (
              [25, 65, 105, 145, 185].map(y => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="5" />
              ))
            ))}
          </g>
        </svg>
      </span>
    );
  }

  // Canada
  if (norm.includes('canada') || norm.includes('🇨🇦')) {
    return (
      <span className={`${containerClass} bg-white`} title="Canada">
        <svg viewBox="0 0 1000 500" className="w-full h-full">
          <rect width="250" height="500" fill="#FF0000"/>
          <rect x="250" width="500" height="500" fill="#FFFFFF"/>
          <rect x="750" width="250" height="500" fill="#FF0000"/>
          {/* Stylized Maple Leaf */}
          <path
            d="M500,80 L520,200 L580,180 L560,250 L640,270 L600,320 L660,350 L560,380 L550,420 L515,410 L510,460 L490,460 L485,410 L450,420 L440,380 L340,350 L400,320 L360,270 L440,250 L420,180 L480,200 Z"
            fill="#FF0000"
          />
        </svg>
      </span>
    );
  }

  // Australia
  if (norm.includes('australia') || norm.includes('🇦🇺')) {
    return (
      <span className={`${containerClass} bg-[#00008B]`} title="Australia">
        <svg viewBox="0 0 600 300" className="w-full h-full">
          <rect width="600" height="300" fill="#00008B"/>
          {/* Canton UK */}
          <g transform="scale(0.5)">
            <path d="M0,0 v300 h600 v-300 z" fill="#012169"/>
            <path d="M0,0 L600,300 M600,0 L0,300" stroke="#fff" strokeWidth="60"/>
            <path d="M0,0 L600,300 M600,0 L0,300" stroke="#C8102E" strokeWidth="20"/>
            <path d="M300,0 v300 M0,150 h600" stroke="#fff" strokeWidth="100"/>
            <path d="M300,0 v300 M0,150 h600" stroke="#C8102E" strokeWidth="60"/>
          </g>
          {/* Commonwealth Star */}
          <circle cx="150" cy="225" r="32" fill="#FFFFFF"/>
          {/* Southern Cross stars */}
          <circle cx="450" cy="60" r="10" fill="#FFFFFF"/>
          <circle cx="500" cy="110" r="10" fill="#FFFFFF"/>
          <circle cx="500" cy="190" r="10" fill="#FFFFFF"/>
          <circle cx="450" cy="240" r="10" fill="#FFFFFF"/>
          <circle cx="420" cy="140" r="7" fill="#FFFFFF"/>
        </svg>
      </span>
    );
  }

  // Fallback: If flag emoji is a valid non-empty string and not a broken character, show it with graceful styling
  if (flag && flag.trim()) {
    return (
      <span className={`${containerClass} bg-[#FAF8F4] text-center font-emoji leading-none`} aria-label={countryOrPlan || 'Visa Flag'}>
        {flag}
      </span>
    );
  }

  // Universal Golden Globe Badge
  return (
    <span className={`${containerClass} bg-gradient-to-br from-[#FAF8F4] to-[#E6DFD5] text-[#8B6F4E]`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
        <circle cx="12" cy="12" r="10"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
    </span>
  );
}

export default CountryFlag;
