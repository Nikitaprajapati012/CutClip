import React from 'react';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

export type StudioIconName =
  | 'create'
  | 'editor'
  | 'social'
  | 'export'
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'rewind'
  | 'forward'
  | 'split'
  | 'copy'
  | 'paste'
  | 'speed'
  | 'animate'
  | 'filter'
  | 'crop'
  | 'text'
  | 'sticker'
  | 'audio'
  | 'sun'
  | 'moon'
  | 'settings'
  | 'undo'
  | 'redo'
  | 'sound'
  | 'mute'
  | 'shield'
  | 'plus'
  | 'folder'
  | 'camera'
  | 'chevronDown'
  | 'chevronUp'
  | 'refresh'
  | 'clock'
  | 'film'
  | 'share'
  | 'save'
  | 'check'
  | 'doubleCheck'
  | 'close'
  | 'mask'
  | 'rotateCw'
  | 'rotateCcw'
  | 'sparkles'
  | 'arrowLeft'
  | 'arrowRight'
  | 'trash'
  | 'sliders'
  | 'eye'
  | 'eyeOff'
  | 'flipH'
  | 'flipV'
  | 'minimize'
  | 'maximize'
  | 'canvas'
  | 'freeze'
  | 'duplicate'
  | 'reverse'
  | 'mic'
  | 'image'
  | 'smile';

interface Props {
  name: StudioIconName;
  size?: number;
  color?: string;
}

export function StudioIcon({ name, size = 18, color = '#f8fafc' }: Props): React.JSX.Element {
  const strokeProps = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'create' && (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="3" {...strokeProps} />
          <Line x1="12" y1="8" x2="12" y2="16" {...strokeProps} />
          <Line x1="8" y1="12" x2="16" y2="12" {...strokeProps} />
        </>
      )}
      {name === 'editor' && (
        <>
          <Rect x="2" y="4" width="20" height="16" rx="2.5" {...strokeProps} />
          <Line x1="7" y1="4" x2="7" y2="20" {...strokeProps} />
          <Line x1="17" y1="4" x2="17" y2="20" {...strokeProps} />
          <Line x1="12" y1="2" x2="12" y2="22" {...strokeProps} />
        </>
      )}
      {name === 'social' && (
        <>
          <Path d="M4 11v2a2 2 0 0 0 2 2h2l5 4V5L8 9H6a2 2 0 0 0-2 2z" {...strokeProps} />
          <Path d="M16.5 8.5a5 5 0 0 1 0 7" {...strokeProps} />
          <Path d="M19 6a8.5 8.5 0 0 1 0 12" {...strokeProps} />
        </>
      )}
      {name === 'export' && (
        <>
          <Path d="M12 3v12" {...strokeProps} />
          <Polyline points="7 8 12 3 17 8" {...strokeProps} />
          <Path d="M4 15v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3" {...strokeProps} />
        </>
      )}
      {name === 'play' && <Polygon points="6 4 20 12 6 20 6 4" fill={color} />}
      {name === 'pause' && (
        <>
          <Rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
          <Rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
        </>
      )}
      {name === 'prev' && (
        <>
          <Line x1="5" y1="5" x2="5" y2="19" {...strokeProps} />
          <Polygon points="18 5 9 12 18 19 18 5" fill={color} />
        </>
      )}
      {name === 'next' && (
        <>
          <Line x1="19" y1="5" x2="19" y2="19" {...strokeProps} />
          <Polygon points="6 5 15 12 6 19 6 5" fill={color} />
        </>
      )}
      {name === 'rewind' && (
        <>
          <Polygon points="11 6 4 12 11 18 11 6" {...strokeProps} />
          <Polygon points="19 6 12 12 19 18 19 6" {...strokeProps} />
        </>
      )}
      {name === 'forward' && (
        <>
          <Polygon points="5 6 12 12 5 18 5 6" {...strokeProps} />
          <Polygon points="13 6 20 12 13 18 13 6" {...strokeProps} />
        </>
      )}
      {name === 'split' && (
        <>
          <Circle cx="6" cy="6" r="3" {...strokeProps} />
          <Circle cx="6" cy="18" r="3" {...strokeProps} />
          <Line x1="20" y1="4" x2="8.12" y2="15.88" {...strokeProps} />
          <Line x1="14.47" y1="14.48" x2="20" y2="20" {...strokeProps} />
          <Line x1="8.12" y1="8.12" x2="12" y2="12" {...strokeProps} />
        </>
      )}
      {name === 'copy' && (
        <>
          <Rect x="9" y="9" width="11" height="11" rx="2" {...strokeProps} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...strokeProps} />
        </>
      )}
      {name === 'paste' && (
        <>
          <Rect x="8" y="2" width="8" height="4" rx="1" {...strokeProps} />
          <Path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" {...strokeProps} />
        </>
      )}
      {name === 'speed' && <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" {...strokeProps} />}
      {name === 'animate' && (
        <>
          <Path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" {...strokeProps} />
        </>
      )}
      {name === 'filter' && (
        <>
          <Circle cx="12" cy="12" r="9" {...strokeProps} />
          <Circle cx="9" cy="10" r="1.5" fill={color} />
          <Circle cx="14.5" cy="9" r="1.5" fill={color} />
          <Circle cx="15" cy="14" r="1.5" fill={color} />
        </>
      )}
      {name === 'crop' && (
        <>
          <Path d="M6 2v14a2 2 0 0 0 2 2h14" {...strokeProps} />
          <Path d="M18 22V8a2 2 0 0 0-2-2H2" {...strokeProps} />
        </>
      )}
      {name === 'text' && (
        <>
          <Polyline points="4 7 4 4 20 4 20 7" {...strokeProps} />
          <Line x1="9" y1="20" x2="15" y2="20" {...strokeProps} />
          <Line x1="12" y1="4" x2="12" y2="20" {...strokeProps} />
        </>
      )}
      {name === 'sticker' && (
        <>
          <Circle cx="12" cy="12" r="9" {...strokeProps} />
          <Path d="M8 14s1.5 2 4 2 4-2 4-2" {...strokeProps} />
          <Circle cx="9" cy="9.5" r="1" fill={color} />
          <Circle cx="15" cy="9.5" r="1" fill={color} />
        </>
      )}
      {name === 'audio' && (
        <>
          <Path d="M9 18V5l12-2v13" {...strokeProps} />
          <Circle cx="6" cy="18" r="3" {...strokeProps} />
          <Circle cx="18" cy="16" r="3" {...strokeProps} />
        </>
      )}
      {name === 'sun' && (
        <>
          <Circle cx="12" cy="12" r="4" {...strokeProps} />
          <Path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" {...strokeProps} />
        </>
      )}
      {name === 'moon' && (
        <Path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" {...strokeProps} />
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...strokeProps} />
          <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15.17.04.34.05.51.05H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" {...strokeProps} />
        </>
      )}
      {name === 'undo' && (
        <>
          <Polyline points="9 14 4 9 9 4" {...strokeProps} />
          <Path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" {...strokeProps} />
        </>
      )}
      {name === 'redo' && (
        <>
          <Polyline points="15 14 20 9 15 4" {...strokeProps} />
          <Path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13" {...strokeProps} />
        </>
      )}
      {name === 'sound' && (
        <>
          <Polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" {...strokeProps} />
          <Path d="M15.54 8.46a5 5 0 0 1 0 7.07" {...strokeProps} />
        </>
      )}
      {name === 'mute' && (
        <>
          <Polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" {...strokeProps} />
          <Line x1="22" y1="9" x2="16" y2="15" {...strokeProps} />
          <Line x1="16" y1="9" x2="22" y2="15" {...strokeProps} />
        </>
      )}
      {name === 'shield' && <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...strokeProps} />}
      {name === 'plus' && (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" {...strokeProps} />
          <Line x1="5" y1="12" x2="19" y2="12" {...strokeProps} />
        </>
      )}
      {name === 'folder' && (
        <Path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" {...strokeProps} />
      )}
      {name === 'camera' && (
        <>
          <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" {...strokeProps} />
          <Circle cx="12" cy="13" r="4" {...strokeProps} />
        </>
      )}
      {name === 'chevronDown' && <Polyline points="6 9 12 15 18 9" {...strokeProps} />}
      {name === 'chevronUp' && <Polyline points="18 15 12 9 6 15" {...strokeProps} />}
      {name === 'refresh' && (
        <>
          <Polyline points="23 4 23 10 17 10" {...strokeProps} />
          <Polyline points="1 20 1 14 7 14" {...strokeProps} />
          <Path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" {...strokeProps} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...strokeProps} />
          <Polyline points="12 7 12 12 15 14" {...strokeProps} />
        </>
      )}
      {name === 'film' && (
        <>
          <Rect x="2" y="2" width="20" height="20" rx="2.18" {...strokeProps} />
          <Line x1="7" y1="2" x2="7" y2="22" {...strokeProps} />
          <Line x1="17" y1="2" x2="17" y2="22" {...strokeProps} />
          <Line x1="2" y1="12" x2="22" y2="12" {...strokeProps} />
        </>
      )}
      {name === 'share' && (
        <>
          <Circle cx="18" cy="5" r="3" {...strokeProps} />
          <Circle cx="6" cy="12" r="3" {...strokeProps} />
          <Circle cx="18" cy="19" r="3" {...strokeProps} />
          <Line x1="8.59" y1="13.51" x2="15.42" y2="17.49" {...strokeProps} />
          <Line x1="15.41" y1="6.51" x2="8.59" y2="10.49" {...strokeProps} />
        </>
      )}
      {name === 'save' && (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...strokeProps} />
          <Polyline points="7 10 12 15 17 10" {...strokeProps} />
          <Line x1="12" y1="15" x2="12" y2="3" {...strokeProps} />
        </>
      )}
      {name === 'check' && <Polyline points="20 6 9 17 4 12" {...strokeProps} />}
      {name === 'doubleCheck' && (
        <>
          <Polyline points="18 6 7 17 2 12" {...strokeProps} />
          <Polyline points="22 10 13 19 10.5 16.5" {...strokeProps} />
        </>
      )}
      {name === 'close' && (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...strokeProps} />
          <Line x1="6" y1="6" x2="18" y2="18" {...strokeProps} />
        </>
      )}
      {name === 'rotateCw' && (
        <>
          <Polyline points="23 4 23 10 17 10" {...strokeProps} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...strokeProps} />
        </>
      )}
      {name === 'rotateCcw' && (
        <>
          <Polyline points="1 4 1 10 7 10" {...strokeProps} />
          <Path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" {...strokeProps} />
        </>
      )}
      {name === 'sparkles' && (
        <>
          <Path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z" {...strokeProps} />
          <Path d="M19 16l.8 1.8L21.5 18.5l-1.7.7L19 21l-.8-1.8-1.7-.7 1.7-.7L19 16z" {...strokeProps} />
        </>
      )}
      {name === 'arrowLeft' && <Polyline points="15 18 9 12 15 6" {...strokeProps} />}
      {name === 'arrowRight' && <Polyline points="9 18 15 12 9 6" {...strokeProps} />}
      {name === 'trash' && (
        <>
          <Polyline points="3 6 5 6 21 6" {...strokeProps} />
          <Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" {...strokeProps} />
        </>
      )}
      {name === 'sliders' && (
        <>
          <Line x1="4" y1="21" x2="4" y2="14" {...strokeProps} />
          <Line x1="4" y1="10" x2="4" y2="3" {...strokeProps} />
          <Line x1="12" y1="21" x2="12" y2="12" {...strokeProps} />
          <Line x1="12" y1="8" x2="12" y2="3" {...strokeProps} />
          <Line x1="20" y1="21" x2="20" y2="16" {...strokeProps} />
          <Line x1="20" y1="12" x2="20" y2="3" {...strokeProps} />
          <Line x1="1" y1="14" x2="7" y2="14" {...strokeProps} />
          <Line x1="9" y1="8" x2="15" y2="8" {...strokeProps} />
          <Line x1="17" y1="16" x2="23" y2="16" {...strokeProps} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" {...strokeProps} />
          <Circle cx="12" cy="12" r="3" {...strokeProps} />
        </>
      )}
      {name === 'eyeOff' && (
        <>
          <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" {...strokeProps} />
          <Line x1="1" y1="1" x2="23" y2="23" {...strokeProps} />
        </>
      )}
      {name === 'flipH' && (
        <>
          <Line x1="12" y1="3" x2="12" y2="21" {...strokeProps} />
          <Polygon points="8 7 3 12 8 17 8 7" {...strokeProps} />
          <Polygon points="16 7 21 12 16 17 16 7" fill={color} />
        </>
      )}
      {name === 'flipV' && (
        <>
          <Line x1="3" y1="12" x2="21" y2="12" {...strokeProps} />
          <Polygon points="7 8 12 3 17 8 7 8" {...strokeProps} />
          <Polygon points="7 16 12 21 17 16 7 16" fill={color} />
        </>
      )}
      {name === 'minimize' && (
        <>
          <Polyline points="4 14 10 14 10 20" {...strokeProps} />
          <Polyline points="20 10 14 10 14 4" {...strokeProps} />
          <Line x1="14" y1="10" x2="21" y2="3" {...strokeProps} />
          <Line x1="3" y1="21" x2="10" y2="14" {...strokeProps} />
        </>
      )}
      {name === 'maximize' && (
        <>
          <Polyline points="15 3 21 3 21 9" {...strokeProps} />
          <Polyline points="9 21 3 21 3 15" {...strokeProps} />
          <Line x1="21" y1="3" x2="14" y2="10" {...strokeProps} />
          <Line x1="3" y1="21" x2="10" y2="14" {...strokeProps} />
        </>
      )}
      {name === 'canvas' && (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="2" {...strokeProps} />
          <Rect x="7" y="6" width="10" height="12" rx="1" {...strokeProps} />
        </>
      )}
      {name === 'freeze' && (
        <>
          <Line x1="12" y1="2" x2="12" y2="22" {...strokeProps} />
          <Line x1="2" y1="12" x2="22" y2="12" {...strokeProps} />
          <Line x1="5" y1="5" x2="19" y2="19" {...strokeProps} />
          <Line x1="19" y1="5" x2="5" y2="19" {...strokeProps} />
        </>
      )}
      {name === 'duplicate' && (
        <>
          <Rect x="9" y="9" width="12" height="12" rx="2" {...strokeProps} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...strokeProps} />
        </>
      )}
      {name === 'reverse' && (
        <>
          <Polyline points="1 4 1 10 7 10" {...strokeProps} />
          <Path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" {...strokeProps} />
        </>
      )}
      {name === 'mic' && (
        <>
          <Rect x="9" y="2" width="6" height="11" rx="3" {...strokeProps} />
          <Path d="M5 10a7 7 0 0 0 14 0" {...strokeProps} />
          <Line x1="12" y1="17" x2="12" y2="22" {...strokeProps} />
          <Line x1="8" y1="22" x2="16" y2="22" {...strokeProps} />
        </>
      )}
      {name === 'mask' && (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="3" {...strokeProps} />
          <Circle cx="12" cy="12" r="4.5" {...strokeProps} />
        </>
      )}
      {name === 'image' && (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="2.5" {...strokeProps} />
          <Circle cx="8.5" cy="9.5" r="1.5" fill={color} />
          <Path d="M21 15l-4.5-4.5L6 20" {...strokeProps} />
        </>
      )}
      {name === 'smile' && (
        <>
          <Circle cx="12" cy="12" r="9.5" {...strokeProps} />
          <Circle cx="9" cy="10" r="1" fill={color} />
          <Circle cx="15" cy="10" r="1" fill={color} />
          <Path d="M8.5 14.5a4 4 0 0 0 7 0" {...strokeProps} />
        </>
      )}
    </Svg>
  );
}
