// 統一 24×24 純內聯向量 SVG 圖示庫（嚴格零 Emoji 規範 · v1.3.0）。

import type { SVGProps } from 'react';

export type IconName =
  | 'key'
  | 'typewriter'
  | 'compass'
  | 'book'
  | 'gear'
  | 'vault'
  | 'cube'
  | 'keyboard'
  | 'trophy'
  | 'clock'
  | 'wave'
  | 'shield'
  | 'grid'
  | 'star'
  | 'starFilled'
  | 'bolt'
  | 'sliders'
  | 'light'
  | 'eye'
  | 'pen'
  | 'terminal'
  | 'volume'
  | 'mute'
  | 'home'
  | 'map'
  | 'help'
  | 'close'
  | 'check'
  | 'arrowRight'
  | 'lock'
  | 'unlock'
  | 'play'
  | 'refresh'
  | 'delete'
  | 'settings'
  | 'observatory'
  | 'door'
  | 'walk'
  | 'lamp'
  | 'teletype'
  | 'quantum'
  | 'layers'
  | 'radar'
  | 'award'
  | 'filter'
  | 'spark'
  | 'hologram'
  | 'share'
  | 'timer'
  | 'wrench'
  | 'copy';

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 18, className, style, ...rest }: IconProps) {
  const filled = name === 'starFilled';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
      {...rest}
    >
      {renderPaths(name)}
    </svg>
  );
}

function renderPaths(name: IconName) {
  switch (name) {
    case 'key':
      return (
        <>
          <circle cx="7.5" cy="15.5" r="4.5" />
          <path d="M21 2l-9.6 9.6" />
          <path d="M15.5 7.5l3 3L22 7l-3-3" />
        </>
      );
    case 'typewriter':
      return (
        <>
          <rect x="3" y="10" width="18" height="10" rx="2" />
          <path d="M7 10V4h10v6" />
          <line x1="7" y1="14" x2="7.01" y2="14" />
          <line x1="12" y1="14" x2="12.01" y2="14" />
          <line x1="17" y1="14" x2="17.01" y2="14" />
          <line x1="9" y1="17" x2="15" y2="17" />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </>
      );
    case 'book':
      return (
        <>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </>
      );
    case 'gear':
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
      );
    case 'vault':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" rx="2.5" />
          <circle cx="12" cy="12" r="4.5" />
          <line x1="12" y1="7.5" x2="12" y2="16.5" />
          <line x1="7.5" y1="12" x2="16.5" y2="12" />
        </>
      );
    case 'cube':
      return (
        <>
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </>
      );
    case 'keyboard':
      return (
        <>
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <line x1="6" y1="10" x2="6.01" y2="10" />
          <line x1="10" y1="10" x2="10.01" y2="10" />
          <line x1="14" y1="10" x2="14.01" y2="10" />
          <line x1="18" y1="10" x2="18.01" y2="10" />
          <line x1="7" y1="14" x2="17" y2="14" />
        </>
      );
    case 'trophy':
      return (
        <>
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2z" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <polyline points="12 6.5 12 12 15.5 14" />
        </>
      );
    case 'wave':
      return <path d="M2 12h3l2-6 4 12 3-9 2 3h6" />;
    case 'shield':
      return <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />;
    case 'grid':
      return (
        <>
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </>
      );
    case 'star':
    case 'starFilled':
      return <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />;
    case 'bolt':
      return <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />;
    case 'sliders':
      return (
        <>
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </>
      );
    case 'light':
      return (
        <>
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z" />
        </>
      );
    case 'eye':
      return (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      );
    case 'pen':
      return (
        <>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </>
      );
    case 'terminal':
      return (
        <>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </>
      );
    case 'volume':
      return (
        <>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      );
    case 'mute':
      return (
        <>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </>
      );
    case 'home':
      return (
        <>
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </>
      );
    case 'map':
      return (
        <>
          <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
          <line x1="8" y1="2" x2="8" y2="18" />
          <line x1="16" y1="6" x2="16" y2="22" />
        </>
      );
    case 'help':
      return (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      );
    case 'close':
      return (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      );
    case 'check':
      return <polyline points="20 6 9 17 4 12" />;
    case 'arrowRight':
      return (
        <>
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </>
      );
    case 'unlock':
      return (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
        </>
      );
    case 'play':
      return <polygon points="6 4 20 12 6 20 6 4" />;
    case 'refresh':
      return (
        <>
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </>
      );
    case 'delete':
      return (
        <>
          <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
          <line x1="18" y1="9" x2="12" y2="15" />
          <line x1="12" y1="9" x2="18" y2="15" />
        </>
      );
    case 'observatory':
      return (
        <>
          <circle cx="12" cy="10.5" r="7.5" />
          <ellipse cx="12" cy="10.5" rx="7.5" ry="3" transform="rotate(-24 12 10.5)" />
          <ellipse cx="12" cy="10.5" rx="3" ry="7.5" transform="rotate(24 12 10.5)" />
          <circle cx="12" cy="10.5" r="1.25" />
          <line x1="12" y1="18" x2="12" y2="21.5" />
          <line x1="8" y1="21.5" x2="16" y2="21.5" />
        </>
      );
    case 'door':
      return (
        <>
          <path d="M5 21V10a7 7 0 0 1 14 0v11" />
          <line x1="3" y1="21" x2="21" y2="21" />
          <path d="M9 21V10.5a3.5 3.5 0 0 1 5.5-2.8L14.5 21" />
          <line x1="12.2" y1="14" x2="12.21" y2="14" />
        </>
      );
    case 'walk':
      return (
        <>
          <path d="M4 20l4-16" />
          <path d="M20 20l-4-16" />
          <line x1="12" y1="19" x2="12" y2="7" />
          <polyline points="8.5 10.5 12 7 15.5 10.5" />
        </>
      );
    case 'lamp':
      return (
        <>
          <path d="M8 16v-3a4 4 0 0 1 8 0v3" />
          <rect x="6" y="16" width="12" height="3.5" rx="1" />
          <line x1="12" y1="4" x2="12" y2="6" />
          <line x1="5.2" y1="7.2" x2="6.6" y2="8.6" />
          <line x1="18.8" y1="7.2" x2="17.4" y2="8.6" />
          <line x1="3.5" y1="13" x2="5.5" y2="13" />
          <line x1="18.5" y1="13" x2="20.5" y2="13" />
        </>
      );
    case 'teletype':
      return (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <polyline points="6 10 9 7.5 12 12.5 15 8.5 18 10" />
          <line x1="6" y1="20" x2="18" y2="20" />
          <line x1="9" y1="16" x2="9" y2="20" />
          <line x1="15" y1="16" x2="15" y2="20" />
        </>
      );
    case 'quantum':
      return (
        <>
          <polygon points="12 2.5 20.5 7.5 20.5 16.5 12 21.5 3.5 16.5 3.5 7.5" />
          <circle cx="12" cy="12" r="2.2" />
          <ellipse cx="12" cy="12" rx="8.5" ry="3.2" transform="rotate(30 12 12)" />
          <ellipse cx="12" cy="12" rx="8.5" ry="3.2" transform="rotate(-30 12 12)" />
        </>
      );
    case 'layers':
      return (
        <>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 12 12 17 22 12" />
          <polyline points="2 17 12 22 22 17" />
        </>
      );
    case 'radar':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" />
          <line x1="12" y1="12" x2="18.5" y2="6.5" />
          <circle cx="12" cy="12" r="1.2" />
        </>
      );
    case 'award':
      return (
        <>
          <circle cx="12" cy="8.5" r="5.5" />
          <polyline points="8.5 13 7 22 12 19 17 22 15.5 13" />
        </>
      );
    case 'filter':
      return <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />;
    case 'spark':
      return (
        <>
          <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" />
        </>
      );
    case 'hologram':
      return (
        <>
          <polygon points="12 2.5 21 18.5 3 18.5" />
          <polygon points="12 8 16.5 16 7.5 16" />
          <line x1="12" y1="2.5" x2="12" y2="21.5" />
          <circle cx="12" cy="13.5" r="1.4" />
        </>
      );
    case 'share':
      return (
        <>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </>
      );
    case 'timer':
      return (
        <>
          <line x1="10" y1="2" x2="14" y2="2" />
          <line x1="12" y1="14" x2="15" y2="11" />
          <circle cx="12" cy="14" r="8" />
        </>
      );
    case 'wrench':
      return (
        <>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </>
      );
    case 'copy':
      return (
        <>
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      );
  }
}

export function MuseumEmblem({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="#d9a441" strokeWidth="1.5" strokeOpacity="0.55" />
      <circle cx="32" cy="32" r="23" stroke="#d9a441" strokeWidth="1.2" strokeDasharray="3 4" strokeOpacity="0.7" />
      <polygon points="32,8 37,27 56,32 37,37 32,56 27,37 8,32 27,27" stroke="#f0c869" strokeWidth="1.6" fill="rgba(217,164,65,0.14)" />
      <circle cx="32" cy="32" r="5" fill="#d9a441" />
    </svg>
  );
}
