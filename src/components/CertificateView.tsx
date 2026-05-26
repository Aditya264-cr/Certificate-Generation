import React, { useRef, useState, useLayoutEffect } from 'react';
import { Participant } from '../types';

interface CertificateViewProps {
  participant: Participant;
  scale?: number;
  isPreview?: boolean;
  id?: string;
  fixedWidth?: number;
}

// 1. INLINED HIGH-RES CERTIFICATE BACKGROUND SVG (Requirement 1 & 5)
// Fully resolves background image CSS rendering issue under html2canvas.
const backgroundSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" width="1123" height="794">
  <rect x="0" y="0" width="1123" height="794" fill="#ffffff" />
  
  <!-- Outer double border with low-opacity/clean line -->
  <rect x="24" y="24" width="1075" height="746" fill="none" stroke="#1a73e8" stroke-width="3" />
  <rect x="30" y="30" width="1063" height="734" fill="none" stroke="#fbbc05" stroke-width="1.5" opacity="0.8" />
  <rect x="34" y="34" width="1055" height="726" fill="none" stroke="#1a73e8" stroke-width="0.5" opacity="0.3" />
  
  <!-- Elegant corner decorations -->
  <!-- Top Left Corner -->
  <path d="M 24 50 L 50 24 M 24 60 L 60 24 M 24 70 L 70 24" stroke="#1a73e8" stroke-width="1.4" opacity="0.45" />
  <!-- Top Right Corner -->
  <path d="M 1099 50 L 1073 24 M 1099 60 L 1063 24 M 1099 70 L 1053 24" stroke="#1a73e8" stroke-width="1.4" opacity="0.45" />
  <!-- Bottom Left Corner -->
  <path d="M 24 744 L 50 770 M 24 734 L 60 770 M 24 724 L 70 770" stroke="#1a73e8" stroke-width="1.4" opacity="0.45" />
  <!-- Bottom Right Corner -->
  <path d="M 1099 744 L 1073 770 M 1099 734 L 1063 770 M 1099 724 L 1053 770" stroke="#1a73e8" stroke-width="1.4" opacity="0.45" />

  <!-- Central Watermark with very low opacity -->
  <g opacity="0.035" stroke="#0f172a" fill="none" transform="translate(61.5, 43.5)">
    <!-- Hexagonal watermark outline -->
    <polygon points="500,103 850,305 850,707 500,503 150,707 150,305" stroke-width="2" stroke-dasharray="4 4" />
    <polygon points="500,83 870,295 870,727 500,523 130,727 130,295" stroke-width="1" />
    <!-- Concentric diamonds/stars in center -->
    <path d="M 500 150 C 500 240 550 280 640 280 C 550 280 500 320 500 410 C 500 320 450 280 360 280 C 450 280 500 240 500 150 Z" stroke-width="1.5" />
    <path d="M 500 190 C 500 250 530 280 590 280 C 530 280 500 310 500 370 C 500 310 470 280 410 280 C 470 280 500 250 500 190 Z" stroke-width="1" />
  </g>
</svg>
`;

const backgroundImageUrl = `data:image/svg+xml;utf8,${encodeURIComponent(backgroundSvg.trim())}`;

// 2. INLINED GDSC STAR LOGO SVG
// Decouples gradients from XML DOM context so color rendering never fails during clones.
const gdscLogoSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
  <defs>
    <linearGradient id="gdsc-logo-top-left-grad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#4285F4" />
      <stop offset="100%" stop-color="#34A853" />
    </linearGradient>
    <linearGradient id="gdsc-logo-top-right-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#34A853" />
      <stop offset="100%" stop-color="#FBBC05" />
    </linearGradient>
    <linearGradient id="gdsc-logo-bottom-right-grad" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FBBC05" />
      <stop offset="100%" stop-color="#EA4335" />
    </linearGradient>
    <linearGradient id="gdsc-logo-bottom-left-grad" x1="100%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="#EA4335" />
      <stop offset="100%" stop-color="#4285F4" />
    </linearGradient>
  </defs>
  {/* 4-pointed Star */}
  <path d="M 18,42 Q 50,42 50,15" stroke="url(#gdsc-logo-top-left-grad)" stroke-width="12" stroke-linecap="round" />
  <path d="M 50,15 Q 50,42 82,42" stroke="url(#gdsc-logo-top-right-grad)" stroke-width="12" stroke-linecap="round" />
  <path d="M 82,42 Q 50,42 50,69" stroke="url(#gdsc-logo-bottom-right-grad)" stroke-width="12" stroke-linecap="round" />
  <path d="M 50,69 Q 50,42 18,42" stroke="url(#gdsc-logo-bottom-left-grad)" stroke-width="12" stroke-linecap="round" />

  {/* Blue Bracket */}
  <path d="M 22,55 L 22,76 Q 50,98 78,76 L 78,55" stroke="#4285F4" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
</svg>
`;

const gdscLogoUrl = `data:image/svg+xml;utf8,${encodeURIComponent(gdscLogoSvg.trim())}`;

// 3. INLINED GEMINI LOGO SVG
// Encapsulates complex color gradients safely in an immutable base64 img src.
const geminiSparkleSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="geminiSparkleGrad" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#9BC5FF" />
      <stop offset="25%" stop-color="#2B66FF" />
      <stop offset="65%" stop-color="#AB3FFF" />
      <stop offset="100%" stop-color="#FF99BB" />
    </linearGradient>
  </defs>
  <path 
    d="M50,15 C50,29.4 61.6,41 76,41 C61.6,41 50,52.6 50,67 C50,52.6 38.4,41 24,41 C38.4,41 50,29.4 50,15 Z" 
    fill="url(#geminiSparkleGrad)" 
  />
  <path 
    d="M74,47 C74,54.2 79.8,60 87,60 C79.8,60 74,65.8 74,73 C74,65.8 68.2,60 61,60 C68.2,60 74,54.2 74,47 Z" 
    fill="url(#geminiSparkleGrad)" 
  />
</svg>
`;

const geminiSparkleUrl = `data:image/svg+xml;utf8,${encodeURIComponent(geminiSparkleSvg.trim())}`;

export const CertificateView: React.FC<CertificateViewProps> = ({
  participant,
  isPreview = false,
  id = 'certificate-render-container',
  fixedWidth,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(1123); // Default standard desktop base width

  useLayoutEffect(() => {
    if (fixedWidth) return;
    if (!containerRef.current) return;

    // Measure initial width
    setMeasuredWidth(containerRef.current.offsetWidth);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect && entry.contentRect.width) {
          setMeasuredWidth(entry.contentRect.width);
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [fixedWidth]);

  // W is either the fixedWidth for export or measuredWidth for responsive preview
  const W = fixedWidth || measuredWidth || 1123;
  const printedDate = '26/06/2026';

  // Styles for the Outer Wrapper Div
  const outerWrapperStyles: React.CSSProperties = fixedWidth
    ? {
        width: `${fixedWidth}px`,
        height: `${fixedWidth * 794 / 1123}px`,
        position: 'relative',
        backgroundColor: '#ffffff',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }
    : {
        width: '100%',
        aspectRatio: '1123/794',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)',
        transform: 'none',
      };

  const innerTheme = (
    <div 
      className="relative bg-white border border-gray-200 overflow-hidden select-none w-full h-full"
      style={{
        boxSizing: 'border-box',
      }}
      data-testid="certificate-container"
    >
      {/* ================= HARDWARE-RENDERED BACKGROUND DESIGN ================= */}
      {/* Prevents typical HTML2Canvas CSS background rendering / CORS failures entirely */}
      <img 
        src={backgroundImageUrl} 
        className="absolute inset-0 w-full h-full object-cover z-0" 
        crossOrigin="anonymous"
        alt="Certificate Background"
      />

      {/* ================= CORNER VECTOR SPARKLES ================= */}
      <div 
        className="absolute z-10" 
        style={{ left: '23.8%', top: '14.5%', width: '6.4%' }}
      >
        <svg viewBox="0 0 71 71" className="w-full text-amber-500 fill-current">
          <path d="M 35.5 0 C 35.5 19.6 51.4 35.5 71 35.5 C 51.4 35.5 35.5 51.4 35.5 71 C 35.5 51.4 19.6 35.5 0 35.5 C 19.6 35.5 35.5 19.6 35.5 0 Z" />
        </svg>
      </div>

      {/* ================= TOP LEVEL ABSOLUTE EMBEDDED LOGOS ================= */}
      {/* Complete avoidance of flexbox container query drift bugs during 3508px scaled canvas renders */}
      
      {/* Google Logo (Original Colors - Top Left) */}
      <div 
        className="absolute z-10" 
        style={{ 
          left: '5%', 
          top: '8%', 
          width: '13%', 
          minWidth: `${W * 0.13}px` 
        }}
      >
        <svg viewBox="0 0 272 92" className="w-full h-auto select-none">
          <g>
            <path fill="#EA4335" d="M115.75 47.18c0 12.77-9.99 22.18-22.25 22.18s-22.25-9.41-22.25-22.18C71.25 34.32 81.24 25 93.5 25s22.25 9.32 22.25 22.18zm-9.74 0c0-7.98-5.79-13.44-12.51-13.44S80.99 39.2 80.99 47.18c0 7.9 5.79 13.44 12.51 13.44s12.51-5.55 12.51-13.44z"/>
            <path fill="#FBBC05" d="M163.75 47.18c0 12.77-9.99 22.18-22.25 22.18s-22.25-9.41-22.25-22.18c0-12.85 9.99-22.18 22.25-22.18s22.25 9.32 22.25 22.18zm-9.74 0c0-7.98-5.79-13.44-12.51-13.44s-12.51 5.46-12.51 13.44c0 7.9 5.79 13.44 12.51 13.44s12.51-5.55 12.51-13.44z"/>
            <path fill="#4285F4" d="M209.75 26.34v39.82c0 16.38-9.66 23.07-21.08 23.07-10.75 0-17.22-7.19-19.66-13.07l8.48-3.53c1.51 3.61 5.21 7.87 11.17 7.87 7.31 0 11.84-4.51 11.84-13v-3.19h-.34c-2.18 2.69-6.38 5.04-11.68 5.04-11.09 0-21.25-9.66-21.25-22.09 0-12.52 10.16-22.26 21.25-22.26 5.29 0 9.49 2.35 11.68 4.96h.34v-3.61h9.25zm-8.56 20.92c0-7.81-5.21-13.52-11.84-13.52-6.72 0-12.35 5.71-12.35 13.52 0 7.73 5.63 13.36 12.35 13.36 6.63 0 11.84-5.63 11.84-13.36z"/>
            <path fill="#34A853" d="M225 3v65h-9.5V3h9.5z"/>
            <path fill="#EA4335" d="M262.02 54.48l7.56 5.04c-2.44 3.61-8.32 9.83-18.48 9.83-12.6 0-22.01-9.74-22.01-22.18 0-13.19 9.49-22.18 20.92-22.18 11.51 0 17.14 9.16 18.98 14.11l1.01 2.52-29.65 12.28c2.27 4.45 5.8 6.72 10.75 6.72 4.96 0 8.4-2.44 10.92-6.14zm-23.27-7.98l19.82-8.23c-1.09-2.77-4.37-4.7-8.23-4.7-4.95 0-11.84 4.37-11.59 12.93z"/>
            <path fill="#4285F4" d="M35.29 41.41V32H67c.31 1.64.47 3.58.47 5.68 0 7.06-1.93 15.79-8.15 22.01-6.05 6.3-13.78 9.66-24.02 9.66C16.32 69.35.36 53.89.36 34.91.36 15.93 16.32.47 35.3.47c10.5 0 17.98 4.12 23.6 9.49l-6.64 6.64c-4.03-3.78-9.49-6.72-16.97-6.72-13.86 0-24.7 11.17-24.7 25.03 0 13.86 10.84 25.03 24.7 25.03 8.99 0 14.11-3.61 17.39-6.89 2.66-2.66 4.41-6.46 5.1-11.65l-22.49.01z"/>
          </g>
        </svg>
      </div>

      {/* Google Student Ambassador Program Logo (Top Right - Custom Pixel-Grid Layout) */}
      <div 
        className="absolute z-10 select-none" 
        style={{ 
          right: '5%', 
          top: '6.5%', 
          width: `${W * 0.18}px`, 
          height: `${W * 0.045}px` 
        }}
      >
        <img 
          src={gdscLogoUrl} 
          style={{ 
            position: 'absolute',
            left: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            width: `${W * 0.035}px`, 
            height: `${W * 0.035}px`
          }} 
          alt="GDSC Logo" 
          crossOrigin="anonymous"
        />
        <div 
          className="text-left font-sans select-none leading-none" 
          style={{ 
            position: 'absolute',
            left: `${W * 0.043}px`,
            top: '50%',
            transform: 'translateY(-50%)',
            whiteSpace: 'nowrap' 
          }}
        >
          <div className="font-bold text-gray-800 tracking-tight leading-tight" style={{ fontSize: `${W * 0.012}px`, whiteSpace: 'nowrap' }}>Google Student</div>
          <div className="font-semibold text-gray-600 leading-tight-slightly mt-0.5" style={{ fontSize: `${W * 0.01}px`, whiteSpace: 'nowrap' }}>Ambassador Program</div>
        </div>
      </div>

      {/* ================= CERTIFICATE OF PARTICIPATION BADGE ================= */}
      {/* Overriding high-res centering via plain text alignments over flexboxes */}
      <div 
        className="absolute left-0 right-0 w-full text-center z-10 animate-fadeIn"
        style={{ top: '15.2%' }}
      >
        <span 
          className="inline-block bg-[#1a73e8] text-white font-sans font-semibold rounded-md tracking-wider shadow-sm border-b border-blue-700"
          style={{ 
            letterSpacing: '0.07em',
            fontSize: `${W * 0.018}px`,
            padding: `${W * 0.01}px ${W * 0.02}px`,
            whiteSpace: 'nowrap'
          }}
        >
          Certificate of Participation
        </span>
      </div>

      {/* ================= CERTIFICATE MAIN TEXTS ================= */}
      <div 
        className="absolute left-0 right-0 w-full text-center text-gray-800 font-sans z-10"
        style={{ 
          top: '32.8%',
          fontSize: `${W * 0.016}px`,
          fontWeight: 500,
          letterSpacing: '0.01em',
          whiteSpace: 'nowrap'
        }}
      >
        This is to certify that
      </div>

      {/* Participant Name - Pinned with non-wrapping bounds */}
      <div 
        className="absolute left-0 right-0 w-full text-center font-sans font-bold z-10 select-all text-[#1a73e8] transition-all duration-300 participant-name-container"
        style={{ 
          top: '38.6%',
          fontSize: `${W * 0.036}px`,
          letterSpacing: '-0.022em',
          lineHeight: 1.15,
          whiteSpace: 'nowrap'
        }}
      >
        {participant.name}
      </div>

      <div 
        className="absolute left-0 right-0 w-full text-center text-gray-800 font-sans z-10"
        style={{ 
          top: '51.8%',
          fontSize: `${W * 0.015}px`,
          fontWeight: 500,
          whiteSpace: 'nowrap'
        }}
      >
        Has successfully participated in
      </div>

      {/* Event Title - Pinned with non-wrapping bounds */}
      <div 
        className="absolute left-0 right-0 w-full text-center font-sans font-extrabold text-black z-10"
        style={{ 
          top: '57.8%',
          fontSize: `${W * 0.032}px`,
          letterSpacing: '-0.02em',
          fontWeight: 800,
          whiteSpace: 'nowrap'
        }}
      >
        {participant.event}
      </div>

      {/* Detailed description text */}
      <div 
        className="absolute text-center text-gray-600 font-sans z-10 leading-[1.62] font-normal"
        style={{ 
          top: '67.2%',
          fontSize: `${W * 0.0111}px`,
          left: '12.5%',
          right: '12.5%',
          textAlign: 'center',
          lineHeight: 1.62,
        }}
      >
        Organised by the <span className="text-gray-900 font-semibold">Google Student Ambassador Program</span>, at <span className="text-gray-900 font-semibold">Virtual Event</span> in recognition of active
        participation and meaningful contribution towards AI learning and community engagement.
      </div>

      {/* ================= BOTTOM ROW CONTROLS ================= */}

      {/* Gemini Logo on bottom-left - Robust non-flex absolute pixel layout */}
      <div 
        className="absolute select-none text-black z-10"
        style={{ 
          left: '8%', 
          bottom: '10.2%', 
          width: `${W * 0.15}px`, 
          height: `${W * 0.045}px` 
        }}
      >
        <img 
          src={geminiSparkleUrl} 
          style={{ 
            position: 'absolute',
            left: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            width: `${W * 0.036}px`, 
            height: `${W * 0.036}px`
          }} 
          alt="Gemini Sparkle" 
          crossOrigin="anonymous"
        />
        <span 
          className="font-sans font-bold text-gray-900 tracking-tight"
          style={{ 
            position: 'absolute',
            left: `${W * 0.042}px`,
            top: '50%',
            transform: 'translateY(-50%)',
            fontSize: `${W * 0.025}px`, 
            lineHeight: 1,
            whiteSpace: 'nowrap' 
          }}
        >
          Gemini
        </span>
      </div>

      {/* Metadata section (centered-bottom) - Robust standard block nesting */}
      <div 
        className="absolute left-0 right-0 w-full text-center z-10 font-sans tracking-tight"
        style={{ bottom: '7.8%' }}
      >
        {/* ISSUED ON info */}
        <div 
          className="text-gray-900 font-bold uppercase"
          style={{ fontSize: `${W * 0.0085}px`, letterSpacing: '0.04em', whiteSpace: 'nowrap' }}
        >
          ISSUED ON {printedDate}
        </div>

        {/* Legal tiny disclaimer */}
        <div 
          className="text-gray-500 font-normal leading-normal text-center inline-block"
          style={{ 
            fontSize: `${W * 0.007}px`, 
            marginTop: `${W * 0.003}px`, 
            maxWidth: '55%',
            lineHeight: 1.25,
          }}
        >
          This certificate is issued exclusively by the Google Student Ambassador Program to recognize contribution toward AI literacy
        </div>

        {/* Verification IDs */}
        <div 
          className="text-gray-400 font-mono"
          style={{ fontSize: `${W * 0.0067}px`, marginTop: `${W * 0.004}px`, whiteSpace: 'nowrap' }}
        >
          GID: 899 &nbsp;|&nbsp; VERIFICATION ID: {participant.verificationId}
        </div>
      </div>

      {/* Signature Box (bottom-right) - Absolute block positions for perfect alignment */}
      <div 
        className="absolute z-10 text-center select-none"
        style={{ 
          right: '5.8%', 
          bottom: '10.5%', 
          width: `${W * 0.22}px`, 
        }}
      >
        {/* Cursive Handwriting Signature */}
        <div className="w-full text-center select-none" style={{ marginBottom: `${W * 0.002}px`, height: `${W * 0.05}px` }}>
          <svg 
            viewBox="0 0 200 80" 
            className="inline-block select-none opacity-95"
            style={{
              maxHeight: `${W * 0.06}px`,
              transform: `rotate(-4deg) translateY(${-W * 0.004}px)`,
              filter: 'drop-shadow(0.5px 1px 1px rgba(0,0,0,0.15))'
            }}
          >
            <g>
              <path 
                d="M 28 52 C 20 30, 42 12, 58 15 C 70 17, 65 42, 42 52 C 22 61, 16 68, 32 66 C 48 64, 68 46, 82 32" 
                stroke="black" 
                strokeWidth="2" 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                fill="none" 
              />
              <path 
                d="M 80 34 C 88 24, 95 24, 93 34 C 90 44, 102 28, 109 26 C 117 24, 115 38, 107 42 C 99 46, 115 28, 123 26 C 131 24, 135 34, 129 38 C 123 42, 137 28, 145 26 C 153 24, 155 32, 151 38" 
                stroke="black" 
                strokeWidth="1.8" 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                fill="none" 
              />
              <path 
                d="M 148 36 C 160 26, 175 22, 170 36 C 163 50, 105 66, 58 66 C 32 66, 12 64, 18 56 C 24 48, 78 44, 128 42" 
                stroke="black" 
                strokeWidth="1.9" 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                fill="none" 
              />
            </g>
          </svg>
        </div>

        {/* Line separator */}
        <div style={{ width: '100%', height: '1.5px', backgroundColor: '#9ca3af', marginBottom: `${W * 0.006}px`, opacity: 0.8 }}></div>

        {/* Label under line */}
        <div 
          className="text-gray-800 font-medium font-sans select-none tracking-tight leading-tight text-center"
          style={{ fontSize: `${W * 0.0092}px`, whiteSpace: 'nowrap' }}
        >
          Google Student Ambassador
        </div>
      </div>

      {/* ================= PREVIEW WATERMARK SYSTEM ================= */}
      {isPreview && (
        <div 
          className="absolute select-none pointer-events-none z-50 flex items-center justify-center bg-black animate-fadeIn"
          style={{
            position: 'absolute',
            top: '50%',
            left: '0px',
            right: '0px',
            width: '100%',
            height: `${W * 0.085}px`,
            backgroundColor: '#000000',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            userSelect: 'none',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.4), 0 8px 10px -6px rgba(0,0,0,0.4)',
          }}
        >
          <span 
            className="text-white font-sans font-black uppercase tracking-[0.5em] text-center"
            style={{
              fontSize: `${W * 0.024}px`,
            }}
          >
            PREVIEW
          </span>
        </div>
      )}
    </div>
  );

  // Return structure optimized depending on whether exporting with a fixed px size or layout-adaptive preview
  if (fixedWidth) {
    return (
      <div 
        id={id}
        style={outerWrapperStyles}
      >
        {innerTheme}
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto flex justify-center items-center overflow-visible">
      <div 
        ref={containerRef}
        id={id}
        style={outerWrapperStyles}
      >
        {innerTheme}
      </div>
    </div>
  );
};
