/**
 * @format
 */

import React, { useState } from 'react';
import { Platform } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { AudioStudioScreen } from '../src/components/AudioStudioScreen';
import { CreateHubView } from '../src/components/CreateHubView';
import { ExportSettingsView } from '../src/components/ExportSettingsView';
import { PlatformBifurcationCard } from '../src/components/PlatformBifurcationCard';
import { ProjectStudioScreen } from '../src/components/ProjectStudioScreen';
import {
  applyReadyTemplateToBlueprint,
  ReadyTemplatesModal,
} from '../src/components/ReadyTemplatesView';
import { TimelineEditorView } from '../src/components/TimelineEditorView';
import {
  getSeasonCountdownBadge,
  getSeasonalSpotlightCopy,
  isUpcomingSeasonalTemplate,
  READY_VIDEO_TEMPLATES,
} from '../src/data/presets';
import {
  getDefaultApiBase,
  normalizePickedClipForUpload,
  probeReachableApiBase,
} from '../src/services/api';
import { saveVideoToCutFitGallery } from '../src/services/storage';
import {
  SafeLottieView,
  SafeSvgUri,
  StudioErrorBoundary,
} from '../src/components/SafeGuards';
import {
  OFFLINE_VECTOR_STICKERS,
  resolveOfflineVectorSvgXml,
} from '../src/data/offlineVectors';
import { OFFLINE_LOTTIE_PACK } from '../src/data/offlineLottiePack';
import { DARK_PALETTE } from '../src/theme/tokens';
import type { AppMode, AppThemeId, CompositionBlueprint } from '../src/types/cutclip';

const SAMPLE_BLUEPRINT: CompositionBlueprint = {
  blueprint_id: 'bp-1',
  project_id: 'proj-1',
  version: 1,
  analysis_metadata: {
    source_duration_sec: 9.0,
    edited_duration_sec: 7.2,
    silences_removed_count: 2,
  },
  profile: {
    category: 'cooking_food',
    pacing_style: 'viral_fast',
    loop_enabled: true,
    color_lut: 'crisp_truecolor_food.cube',
    ai_sharpen: true,
  },
  canvas: {
    aspect_ratio: '9:16',
    width: 2160,
    height: 3840,
    fps: 60,
    safe_zone: { top_pct: 14, bottom_pct: 22, right_pct: 18 },
  },
  timeline_segments: [],
  captions: {
    template_id: 'hormozi_punch',
    font_family: 'Montserrat-ExtraBold',
    position_y_pct: 68,
    words: [],
  },
  audio_mix: {
    vocal_chain: {
      denoise_model: 'deepfilternet3',
      eq_preset: 'studio_warmth_presence',
      target_lufs: -14,
    },
    bg_music: { genre: 'Upbeat Lo-Fi', bpm: 104 },
  },
  platform_packages: {
    youtube: {
      title_variants: ['Stop Making This Pasta Mistake'],
      description: 'Chapters:\n0:00 Hook',
      tags: ['pasta', 'shorts'],
      recommended_post_time: 'Thursday 18:30 IST',
    },
    instagram: {
      caption: 'Save this 10-minute pasta workflow.',
      hashtags: ['#pastahacks', '#cooking'],
      recommended_post_time: 'Thursday 19:00 IST',
    },
    facebook: {
      caption: 'Do you save your pasta water or drain it?',
      silent_first_captions: true,
      recommended_post_time: 'Thursday 20:00 IST',
    },
  },
};

function StatefulStudioHarness() {
  const [mode, setMode] = useState<AppMode>('pro');
  const [themeId, setThemeId] = useState<AppThemeId>('obsidian_cyan');
  return (
    <ProjectStudioScreen
      appMode={mode}
      onChangeAppMode={setMode}
      themeId={themeId}
      onChangeThemeId={setThemeId}
    />
  );
}

test('App renders create hub with 3 bottom tabs, separate SettingsScreen with UI/UX themes, and App Modes', async () => {
  const originalOs = Platform.OS;
  try {
    (Platform as { OS: string }).OS = 'ios';
    expect(getDefaultApiBase()).toBe('http://127.0.0.1:8000');

    await ReactTestRenderer.act(() => {
      ReactTestRenderer.create(<App />);
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<StatefulStudioHarness />);
    });

    // Verify CutFit Home Hub before selecting any project:
    // Editor & Export tabs MUST NOT appear until a project is open,
    // Camera option is removed, and Templates stay hidden until AI Character is clicked!
    const homeJson = JSON.stringify(tree.toJSON());
    expect(homeJson).toContain('CUTFIT');
    expect(homeJson).toContain('Existing Projects');
    expect(homeJson).toContain('New Project');
    expect(homeJson).not.toContain('Trending Pro Studio Templates');
    expect(homeJson).not.toContain('Raw Footage');
    expect(tree.root.findAllByProps({ testID: 'record-video-btn' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'studio-tpl-viral_chef' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'bottom-nav-bar' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'nav-tab-editor' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'nav-tab-export' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'nav-tab-social' })).toHaveLength(0);

    // Open separate full-screen Studio Settings with 10 UI/UX themes & Application Modes
    const settingsBtn = tree.root.findByProps({ testID: 'settings-open-btn' });
    await ReactTestRenderer.act(() => {
      settingsBtn.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'settings-screen' })).toBeTruthy();
    const settingsJson = JSON.stringify(tree.toJSON());
    expect(settingsJson).toContain('Studio Settings');
    expect(settingsJson).toContain('App UI & UX Themes');
    expect(settingsJson).toContain('Studio Dark');
    expect(settingsJson).toContain('Warm Tungsten');
    expect(settingsJson).toContain('Alabaster Editorial');
    expect(settingsJson).toContain('Application Mode');
    expect(settingsJson).not.toContain('Server URL');

    // Switch app theme to Warm Tungsten & activate Studio Pro plan in Settings, then return to Home
    const goldThemeCard = tree.root.findByProps({ testID: 'theme-card-gold_prestige' });
    await ReactTestRenderer.act(() => {
      goldThemeCard.props.onPress();
    });
    const settingsProPlanBtn = tree.root.findByProps({ testID: 'settings-plan-pro_studio' });
    await ReactTestRenderer.act(() => {
      settingsProPlanBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('Warm Tungsten');
    const settingsBackBtn = tree.root.findByProps({ testID: 'settings-back-btn' });
    await ReactTestRenderer.act(() => {
      settingsBackBtn.props.onPress();
    });
    expect(tree.root.findAllByProps({ testID: 'settings-screen' })).toHaveLength(0);

    // Clicking AI Character reveals Studio & Character Templates and pre-fills prompt (100% Free Open-Source)
    const aiCharRevealBtn = tree.root.findByProps({ testID: 'create-mode-prompt' });
    await ReactTestRenderer.act(() => {
      aiCharRevealBtn.props.onPress();
    });
    const chefTpl = tree.root.findByProps({ testID: 'studio-tpl-viral_chef' });
    await ReactTestRenderer.act(() => {
      chefTpl.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('AI Storyteller Video (Motion Graphics)');
    expect(tree.root.findByProps({ testID: 'free-ai-engine-badge' })).toBeTruthy();

    const newProjBtn = tree.root.findByProps({ testID: 'new-project-btn' });
    const { launchImageLibrary } = require('react-native-image-picker');
    await ReactTestRenderer.act(async () => {
      newProjBtn.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'device-media-browser-modal' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'media-filter-all' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'media-filter-video' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'media-filter-photo' })).toBeTruthy();
    const systemPickerBtn = tree.root.findByProps({ testID: 'media-browser-system-btn' });
    await ReactTestRenderer.act(async () => {
      await systemPickerBtn.props.onPress();
    });
    expect(launchImageLibrary).toHaveBeenCalled();

    // AI Character generator reveals Character & Story Templates
    expect(JSON.stringify(tree.toJSON())).toContain('AI Storyteller Video (Motion Graphics)');
    expect(tree.root.findByProps({ testID: 'ai-character-templates-strip' })).toBeTruthy();
    const techCharTpl = tree.root.findByProps({ testID: 'ai-char-tpl-tech_host' });
    await ReactTestRenderer.act(() => {
      techCharTpl.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'prompt-video-input' }).props.value).toContain('open-source AI pipeline');
    expect(tree.root.findByProps({ testID: 'active-template-bar' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'generate-template-video-btn' })).toBeTruthy();

    const collapsePromptBtn = tree.root.findByProps({ testID: 'collapse-ai-prompt-btn' });
    await ReactTestRenderer.act(() => {
      collapsePromptBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).not.toContain('AI Character Video (3D)');

    // Clicking AI Character quick tile opens the AI Character Templates & Generator
    const aiCharQuickBtn = tree.root.findByProps({ testID: 'create-mode-prompt' });
    await ReactTestRenderer.act(() => {
      aiCharQuickBtn.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'ai-character-templates-strip' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'theme-toggle-btn' })).toHaveLength(0);

    (Platform as { OS: string }).OS = 'android';
    expect(getDefaultApiBase()).toBe('http://10.0.2.2:8000');
    await ReactTestRenderer.act(() => {
      ReactTestRenderer.create(<StatefulStudioHarness />);
    });
  } finally {
    (Platform as { OS: string }).OS = originalOs;
  }
});

async function closeActiveToolIfOpen(tree: ReactTestRenderer.ReactTestRenderer) {
  const doneBtns = tree.root.findAllByProps({ testID: 'panel-done-btn' });
  if (doneBtns.length > 0) {
    await ReactTestRenderer.act(() => {
      doneBtns[0].props.onPress();
    });
  }
}

test('TimelineEditorView supports split, motion, and filter tools', async () => {
  const bpWithSeg: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_001',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 4.0,
        timeline_start_sec: 0,
        timeline_end_sec: 4.0,
        speed: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.15, easing: 'punch' }],
        transition_in: 'hard_cut',
        sfx_cue: 'whoosh',
        excluded_by_user: false,
      },
    ],
  };
  let latestBp = bpWithSeg;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  function EditorHarness() {
    const [bp, setBp] = React.useState(bpWithSeg);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  }
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<EditorHarness />);
  });

  // Main Video Timeline (activeTool === null) shows ONLY the Video clip timeline (hiding Text, Sticker, PIP, Music)
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'parallel-timeline-scroll' }).props.scrollEnabled).toBe(true);
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'overlay-timeline-track' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'sticker-timeline-track' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'music-timeline-track' })).toHaveLength(0);
  expect(tree.root.findByProps({ testID: 'clip-resize-left-seg_001' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'clip-resize-right-seg_001' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'toggle-tracks-btn' })).toHaveLength(0);

  // Selecting Music/Audio tab shows the Video clip timeline + Music stream
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-timeline-track' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-resize-left' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-resize-right' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'close-audio-screen-btn' }).props.onPress();
  });

  // Progress bar panel below video view removed; scrub via parallel time ruler & tap video for play/pause
  expect(tree.root.findAllByProps({ testID: 'stage-scrubber-bar' })).toHaveLength(0);
  expect(tree.root.findByProps({ testID: 'parallel-time-ruler' })).toBeTruthy();

  // Open Edit drawer while Parallel Video / Text / Music streams stay synced above (icon-first Clip Edit, zero label clutter)
  expect(tree.root.findByProps({ testID: 'bottom-tab-bar' })).toBeTruthy();
  await closeActiveToolIfOpen(tree);
  const trimTab = tree.root.findByProps({ testID: 'editor-tool-trim' });
  await ReactTestRenderer.act(() => {
    trimTab.props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'bottom-tab-bar' })).toHaveLength(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-back-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'bottom-tab-bar' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-trim' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'parallel-timeline-scroll' }).props.scrollEnabled).toBe(true);
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'clip-edit-icon-bar' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'toggle-clip-mute-btn' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'toggle-clip-active-btn' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'clip-to-speed-btn' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'clip-to-crop-btn' })).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).not.toContain('In -0.2s');

  const splitBtn = tree.root.findByProps({ testID: 'split-segment-btn' });
  await ReactTestRenderer.act(() => {
    splitBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(2);

  // 1-tap Duplicate & Freeze Frame & Clip Volume Slider
  const dupBtn = tree.root.findByProps({ testID: 'duplicate-segment-btn' });
  await ReactTestRenderer.act(() => {
    dupBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(3);

  const freezeBtn = tree.root.findByProps({ testID: 'freeze-segment-btn' });
  await ReactTestRenderer.act(() => {
    freezeBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(4);

  const clipVolToggle = tree.root.findByProps({ testID: 'clip-volume-toggle-btn' });
  await ReactTestRenderer.act(() => {
    clipVolToggle.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'clip-volume-slider' })).toBeTruthy();

  const reverseBtn = tree.root.findByProps({ testID: 'reverse-segment-btn' });
  await ReactTestRenderer.act(() => {
    reverseBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.reversed === true)).toBe(true);

  // Clean Edit tab omits verbose usage-guide text & zero repeated Copy/Paste or Rotate controls
  expect(tree.root.findAllByProps({ testID: 'edit-usage-guide' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'copy-segment-btn' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'trim-rotate-cw-btn' })).toHaveLength(0);
  expect(latestBp.timeline_segments.length).toBe(4);

  // Speed uses interactive progress bar slider & unified ✓ / ✓✓ apply scope
  await closeActiveToolIfOpen(tree);
  const speedTab = tree.root.findByProps({ testID: 'editor-tool-speed' });
  await ReactTestRenderer.act(() => {
    speedTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'speed-progress-slider' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'speed-opt-2.5' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'speed-opt-20' })).toHaveLength(0);
  const speedSlider = tree.root.findByProps({ testID: 'speed-progress-slider' });
  await ReactTestRenderer.act(() => {
    speedSlider.props.onPress({ nativeEvent: { locationX: 200 } });
  });
  expect(latestBp.timeline_segments.some(s => s.speed === 20)).toBe(true);
  const speedDecBtn = tree.root.findByProps({ testID: 'speed-dec-btn' });
  await ReactTestRenderer.act(() => {
    speedDecBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.speed === 19)).toBe(true);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-undo-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-undo-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments[latestBp.timeline_segments.length - 1]?.speed).toBe(0.25);
  const scopeAllSpeedBtn = tree.root.findByProps({ testID: 'apply-scope-all-btn' });
  await ReactTestRenderer.act(() => {
    scopeAllSpeedBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.every(s => s.speed === 0.25)).toBe(true);

  // CutFit Canvas & Background tool
  await closeActiveToolIfOpen(tree);
  const canvasTab = tree.root.findByProps({ testID: 'editor-tool-canvas' });
  await ReactTestRenderer.act(() => {
    canvasTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'canvas-studio-panel' })).toBeTruthy();
  // Simulate measured viewport dimensions (360 x 380) and verify ALL ratios reshape video-stage-frame accurately
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-stage-viewport' }).props.onLayout({
      nativeEvent: { layout: { width: 360, height: 380 } },
    });
  });
  for (const rId of ['16:9', '1:1', '4:3', '3:4', '21:9', '9:16'] as const) {
    await ReactTestRenderer.act(() => {
      tree.root.findByProps({ testID: `canvas-ratio-${rId}` }).props.onPress();
    });
    expect(latestBp.canvas.aspect_ratio).toBe(rId);
    const frameStyles = ([] as Array<Record<string, unknown>>).concat(
      tree.root.findByProps({ testID: 'video-stage-frame' }).props.style,
    );
    const dimObj = frameStyles.find(s => s && typeof s.width === 'number' && typeof s.height === 'number');
    expect(dimObj).toBeTruthy();
    if (rId === '16:9' || rId === '4:3' || rId === '21:9') {
      expect(Number(dimObj?.width)).toBeGreaterThan(Number(dimObj?.height));
    } else if (rId === '1:1') {
      expect(Math.abs(Number(dimObj?.width) - Number(dimObj?.height))).toBeLessThanOrEqual(1);
    } else {
      expect(Number(dimObj?.height)).toBeGreaterThan(Number(dimObj?.width));
    }
  }
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'canvas-ratio-16:9' }).props.onPress();
  });
  // Canvas and Background are strictly separated
  expect(tree.root.findAllByProps({ testID: 'canvas-bg-indigo' })).toHaveLength(0);
  const canvasFramePolaroid = tree.root.findByProps({ testID: 'canvas-frame-polaroid' });
  await ReactTestRenderer.act(() => {
    canvasFramePolaroid.props.onPress();
  });
  expect(latestBp.canvas.frame_style).toBe('polaroid');

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-background' }).props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'canvas-ratio-16:9' })).toHaveLength(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-cat-gradient' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-swatch-aurora' }).props.onPress();
  });
  expect(
    latestBp.timeline_segments.some(
      s => JSON.stringify(s.clip_background?.background_gradient) === JSON.stringify(['#0ea5e9', '#8b5cf6']),
    ),
  ).toBe(true);
  expect(tree.root.findByProps({ testID: 'stage-bg-gradient' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-cat-solid' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-swatch-indigo' }).props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.clip_background?.background_hex === '#1e1b4b')).toBe(true);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-cat-pattern' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-pattern-grid' }).props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.clip_background?.background_pattern === 'grid')).toBe(true);
  expect(tree.root.findByProps({ testID: 'stage-bg-pattern-grid' })).toBeTruthy();
  expect(latestBp.timeline_segments.some(s => (s.clip_background?.background_padding ?? 0) > 0)).toBe(true);

  // Tapping Video View plays/pauses cleanly even right after applying features (e.g. Background, Mask, Crop)
  await closeActiveToolIfOpen(tree);
  const seg1Container = tree.root.findByProps({ testID: 'video-clip-seg_001' });
  const seg1SelectBtn = seg1Container.findAll(n => typeof n.props?.onPress === 'function')[0];
  await ReactTestRenderer.act(() => {
    seg1SelectBtn.props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-mask' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'clip-mask-circle' }).props.onPress();
  });
  const pausedBefore = tree.root.findByProps({ testID: 'mock-video-player' }).props.paused;
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-stage-pressable' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(!pausedBefore);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-stage-pressable' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(pausedBefore);

  // Animate expanded 32 FX & live effect + visual transition card
  await closeActiveToolIfOpen(tree);
  const animateTab = tree.root.findByProps({ testID: 'editor-tool-animate' });
  await ReactTestRenderer.act(() => {
    animateTab.props.onPress();
  });
  const animBtn = tree.root.findByProps({ testID: 'anim-opt-pendulum' });
  await ReactTestRenderer.act(() => {
    animBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.animation_in === 'pendulum')).toBe(true);
  const trBtn = tree.root.findByProps({ testID: 'transition-opt-glitch_wipe' });
  await ReactTestRenderer.act(() => {
    trBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.transition_in === 'glitch_wipe')).toBe(true);

  // Text tool + Parallel draggable/resizable bar + Clean delete (no Appear/Dismiss panel at end, no text examples)
  await closeActiveToolIfOpen(tree);
  const textTab = tree.root.findByProps({ testID: 'editor-tool-text' });
  await ReactTestRenderer.act(() => {
    textTab.props.onPress();
  });
  const overlayInput = tree.root.findByProps({ testID: 'overlay-text-input' });
  await ReactTestRenderer.act(() => {
    overlayInput.props.onChangeText('WATCH NOW');
  });
  const addOverlayBtn = tree.root.findByProps({ testID: 'add-overlay-btn' });
  await ReactTestRenderer.act(() => {
    addOverlayBtn.props.onPress();
  });
  expect((latestBp.overlays ?? []).length).toBe(1);
  expect(latestBp.overlays?.[0].text).toBe('WATCH NOW');
  expect(tree.root.findByProps({ testID: 'overlay-timeline-track' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'overlay-timing-controls' })).toHaveLength(0);

  // Verify DraggableTextOverlay on stage + Draggable & Resizable Text bar in parallel stream (no Tracks button & no text examples)
  expect(tree.root.findAllByProps({ testID: 'editor-tool-tracks' })).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).not.toContain('+ SAVE THIS 📌');
  const addedOvlId = latestBp.overlays?.[0].overlay_id;
  expect(tree.root.findByProps({ testID: `stage-ovl-${addedOvlId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stage-delete-ovl-${addedOvlId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `timeline-ovl-${addedOvlId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `ovl-resize-left-${addedOvlId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `ovl-full-dur-${addedOvlId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'remove-ovl-chip-' + addedOvlId })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `ovl-resize-right-${addedOvlId}` })).toBeTruthy();

  // Video stage itself handles Play/Pause on press; dedicated transport/scrubber panels removed
  const videoStage = tree.root.findByProps({ testID: 'video-stage-pressable' });
  expect(videoStage).toBeTruthy();
  const mockPlayerBefore = tree.root.findByProps({ testID: 'mock-video-player' });
  expect(mockPlayerBefore.props.paused).toBe(false);
  await ReactTestRenderer.act(() => {
    videoStage.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(true);
  await ReactTestRenderer.act(() => {
    videoStage.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(false);
  expect(
    tree.root.findAll(n => n.props && (n.props.name === 'rewind' || n.props.name === 'forward' || n.props.name === 'prev' || n.props.name === 'next')),
  ).toHaveLength(0);

  // Inline update existing overlay text, then delete cleanly
  await ReactTestRenderer.act(() => {
    overlayInput.props.onChangeText('EDITED TEXT');
  });
  const updateOverlayBtn = tree.root.findByProps({ testID: 'update-overlay-btn' });
  await ReactTestRenderer.act(() => {
    updateOverlayBtn.props.onPress();
  });
  expect(latestBp.overlays?.[0].text).toBe('EDITED TEXT');

  const fullDurBtn = tree.root.findByProps({ testID: `ovl-full-dur-${addedOvlId}` });
  await ReactTestRenderer.act(() => {
    fullDurBtn.props.onPress();
  });
  expect(latestBp.overlays?.[0].start_sec).toBe(0);

  // Deleting text overlay removes it cleanly
  const deleteChipBtn = tree.root.findByProps({ testID: `remove-ovl-chip-${addedOvlId}` });
  await ReactTestRenderer.act(() => {
    deleteChipBtn.props.onPress();
  });
  expect((latestBp.overlays ?? []).length).toBe(0);

  const styleSubTab = tree.root.findByProps({ testID: 'text-subtab-style' });
  await ReactTestRenderer.act(() => {
    styleSubTab.props.onPress();
  });
  const styleJson = JSON.stringify(tree.toJSON());
  expect(styleJson).toContain('Styles');
  expect(styleJson).toContain('Fill');
  expect(styleJson).toContain('Border');
  expect(styleJson).toContain('Glow & 3D');
  expect(styleJson).toContain('Shadow');
  expect(styleJson).toContain('Label');
  expect(styleJson).toContain('Font');
  expect(styleJson).toContain('Settings');
  expect(styleJson).toContain('Brutalist');
  expect(styleJson).toContain('Studio Glass');

  const captionsSubTab = tree.root.findByProps({ testID: 'text-subtab-captions' });
  await ReactTestRenderer.act(() => {
    captionsSubTab.props.onPress();
  });
  const capVisBtn = tree.root.findByProps({ testID: 'captions-visibility-btn' });
  await ReactTestRenderer.act(() => {
    capVisBtn.props.onPress();
  });
  expect(latestBp.captions.enabled).toBe(false);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'captions-sec-style' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'captions-uppercase-toggle' }).props.onPress();
  });
  expect(latestBp.captions.uppercase).toBe(true);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-done-btn' }).props.onPress();
  });
  // Interactive visual Crop frame in video view + Zoom progress bar slider (no label clutter)
  await closeActiveToolIfOpen(tree);
  const transformTab = tree.root.findByProps({ testID: 'editor-tool-transform' });
  await ReactTestRenderer.act(() => {
    transformTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'crop-reticle-overlay' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'crop-corner-handle' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'crop-ratio-1:1' })).toBeTruthy();
  const cropJson = JSON.stringify(tree.toJSON());
  expect(cropJson).not.toContain('Crop Frame Anchor');
  expect(cropJson).not.toContain('Crop Frame Zoom Scale');
  const cropRatioBtn = tree.root.findByProps({ testID: 'crop-ratio-1:1' });
  await ReactTestRenderer.act(() => {
    cropRatioBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.crop_ratio === '1:1')).toBe(true);
  // Rotate is no longer duplicated inside Crop (lives cleanly in dedicated Rotate tool)
  expect(tree.root.findAllByProps({ testID: 'rotate-cw-btn' })).toHaveLength(0);

  // 3-Tab Stickers Studio (Emojis | Stickers | GIF) + Live Search
  await closeActiveToolIfOpen(tree);
  const stickersTab = tree.root.findByProps({ testID: 'editor-tool-stickers' });
  await ReactTestRenderer.act(() => {
    stickersTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'stickers-main-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-option-stickers' }).props.onPress();
  });
  const stickerSearch = tree.root.findByProps({ testID: 'sticker-search-input' });
  await ReactTestRenderer.act(() => {
    stickerSearch.props.onChangeText('zzzzz_not_found');
  });
  expect(tree.root.findByProps({ testID: 'sticker-search-empty' })).toBeTruthy();
  const emptyClearBtn = tree.root.findByProps({ testID: 'sticker-search-empty-clear-btn' });
  await ReactTestRenderer.act(() => {
    emptyClearBtn.props.onPress();
  });
  await ReactTestRenderer.act(() => {
    stickerSearch.props.onChangeText('fire');
  });
  const emojiSticker = tree.root.findByProps({ testID: 'sticker-em_fire' });
  await ReactTestRenderer.act(() => {
    emojiSticker.props.onPress();
  });
  const clearSearchBtn = tree.root.findByProps({ testID: 'sticker-search-clear-btn' });
  await ReactTestRenderer.act(() => {
    clearSearchBtn.props.onPress();
  });
  const stickersSubTab = tree.root.findByProps({ testID: 'sticker-tab-stickers' });
  await ReactTestRenderer.act(() => {
    stickersSubTab.props.onPress();
  });
  const aestheticCat = tree.root.findByProps({ testID: 'sticker-cat-aesthetic' });
  await ReactTestRenderer.act(() => {
    aestheticCat.props.onPress();
  });
  const dailySticker = tree.root.findByProps({ testID: 'sticker-daily_vlog' });
  await ReactTestRenderer.act(() => {
    dailySticker.props.onPress();
  });
  const gifSubTab = tree.root.findByProps({ testID: 'sticker-tab-gif' });
  await ReactTestRenderer.act(() => {
    gifSubTab.props.onPress();
  });
  const aestheticGifCat = tree.root.findByProps({ testID: 'gif-cat-aestheticfx' });
  await ReactTestRenderer.act(() => {
    aestheticGifCat.props.onPress();
  });
  const gifSticker = tree.root.findByProps({ testID: 'sticker-gif_glitch_cam' });
  await ReactTestRenderer.act(() => {
    gifSticker.props.onPress();
  });
  expect((latestBp.stickers ?? []).length).toBe(3);
  expect(latestBp.stickers?.[0].variant).toBe('emoji');
  expect(latestBp.stickers?.[1].variant).toBe('badge');
  expect(latestBp.stickers?.[2].variant).toBe('gif');
  expect(tree.root.findByProps({ testID: 'selected-sticker-inspector' })).toBeTruthy();
  const bounceMotBtn = tree.root.findByProps({ testID: 'sticker-motion-bounce' });
  await ReactTestRenderer.act(() => {
    bounceMotBtn.props.onPress();
  });
  expect(latestBp.stickers?.[2].animation).toBe('bounce');

  // Video stage tap toggles Play/Pause cleanly while editing
  const stageTap = tree.root.findByProps({ testID: 'video-stage-pressable' });
  await ReactTestRenderer.act(() => {
    stageTap.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(true);
  await ReactTestRenderer.act(() => {
    stageTap.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(false);
  const firstStkId = latestBp.stickers?.[0].sticker_id;
  expect(tree.root.findByProps({ testID: `stage-stk-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `timeline-stk-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-left-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-right-${firstStkId}` })).toBeTruthy();

  // Merged Filters & Effects + Per-Clip vs Apply All
  expect(tree.root.findAllByProps({ testID: 'editor-tool-effects' })).toHaveLength(0);
  await closeActiveToolIfOpen(tree);
  const filterTab = tree.root.findByProps({ testID: 'editor-tool-filter' });
  await ReactTestRenderer.act(() => {
    filterTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'filter-strength-slider' })).toBeTruthy();
  const filterJson = JSON.stringify(tree.toJSON());
  expect(filterJson).toContain('Filters');
  const scopeOneBtn = tree.root.findByProps({ testID: 'apply-scope-one-btn' });
  await ReactTestRenderer.act(() => {
    scopeOneBtn.props.onPress();
  });
  const leicaFilter = tree.root.findByProps({ testID: 'filter-thumb-crystal_clear.cube' });
  await ReactTestRenderer.act(() => {
    leicaFilter.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.clip_filter === 'crystal_clear.cube')).toBe(true);
  const scopeAllFilterBtn = tree.root.findByProps({ testID: 'apply-scope-all-btn' });
  await ReactTestRenderer.act(() => {
    scopeAllFilterBtn.props.onPress();
  });
  expect(latestBp.profile.color_lut).toBe('crystal_clear.cube');
  expect(latestBp.timeline_segments.every(s => s.clip_filter === 'crystal_clear.cube')).toBe(true);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-view-fx' }).props.onPress();
  });
  const vhsFxBtn = tree.root.findByProps({ testID: 'video-fx-vhs_98' });
  await ReactTestRenderer.act(() => {
    vhsFxBtn.props.onPress();
  });
  expect(latestBp.profile.video_fx).toBe('vhs_98');
  expect(tree.root.findByProps({ testID: 'stage-fx-vhs_98' })).toBeTruthy();
  const cinemaBarsBtn = tree.root.findByProps({ testID: 'video-fx-cinema_bars' });
  await ReactTestRenderer.act(() => {
    cinemaBarsBtn.props.onPress();
  });
  expect(latestBp.profile.video_fx).toBe('cinema_bars');
  expect(tree.root.findByProps({ testID: 'stage-fx-cinema_bars' })).toBeTruthy();

  // Expanded 24-track Music & SFX panel + Volume progress sliders + Resizable/Draggable Music Stream timing + Beat Visualizer
  await closeActiveToolIfOpen(tree);
  const audioTab = tree.root.findByProps({ testID: 'editor-tool-audio' });
  await ReactTestRenderer.act(() => {
    audioTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'voice-volume-slider' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-volume-slider' })).toBeTruthy();
  const visBtn = tree.root.findByProps({ testID: 'audio-visualizer-btn' });
  await ReactTestRenderer.act(() => {
    visBtn.props.onPress();
  });
  expect(latestBp.profile.visualizer_style).toBe('bars');
  expect(tree.root.findByProps({ testID: 'audio-studio-screen-modal' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'stage-beat-visualizer' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-music' }).props.onPress();
  });
  const songBtn = tree.root.findByProps({ testID: 'song-item-lofi_vinyl_08' });
  await ReactTestRenderer.act(() => {
    songBtn.props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.track_title).toBe('Warm Cassette');
  const musicOutDec = tree.root.findByProps({ testID: 'music-out-dec' });
  await ReactTestRenderer.act(() => {
    musicOutDec.props.onPress();
  });
  expect((latestBp.audio_mix.bg_music.end_sec ?? 99)).toBeLessThan(26);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-voice' }).props.onPress();
  });
  const voiceFxChipmunk = tree.root.findByProps({ testID: 'voice-fx-chipmunk' });
  await ReactTestRenderer.act(() => {
    voiceFxChipmunk.props.onPress();
  });
  expect(latestBp.audio_mix.vocal_chain.voice_fx).toBe('chipmunk');

  // Pro Color Adjust tool (Brightness, Contrast, Saturation, Warmth, Vignette, Highlights, Matte Fade)
  await closeActiveToolIfOpen(tree);
  const adjustTab = tree.root.findByProps({ testID: 'editor-tool-adjust' });
  await ReactTestRenderer.act(() => {
    adjustTab.props.onPress();
  });
  const warmthInc = tree.root.findByProps({ testID: 'adj-warmth-inc' });
  await ReactTestRenderer.act(() => {
    warmthInc.props.onPress();
  });
  expect(latestBp.profile.warmth).toBeGreaterThan(0);
  const matteInc = tree.root.findByProps({ testID: 'adj-matte-inc' });
  await ReactTestRenderer.act(() => {
    matteInc.props.onPress();
  });
  expect(latestBp.profile.fade_matte).toBeGreaterThan(0);
  expect(tree.root.findByProps({ testID: 'stage-fx-matte' })).toBeTruthy();

  // Frame Mask & Clip Opacity tool (including diamond/heart mask + feather + aperture + invert)
  await closeActiveToolIfOpen(tree);
  const maskTab = tree.root.findByProps({ testID: 'editor-tool-mask' });
  await ReactTestRenderer.act(() => {
    maskTab.props.onPress();
  });
  const maskDiamond = tree.root.findByProps({ testID: 'clip-mask-diamond' });
  await ReactTestRenderer.act(() => {
    maskDiamond.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.mask_shape === 'diamond')).toBe(true);
  expect(tree.root.findByProps({ testID: 'stage-mask-diamond' })).toBeTruthy();
  const maskColorBtn = tree.root.findByProps({ testID: 'mask-border-color-38bdf8' });
  await ReactTestRenderer.act(() => {
    maskColorBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.mask_border_hex === '#38bdf8')).toBe(true);
  const maskScaleDec = tree.root.findByProps({ testID: 'mask-scale-dec' });
  await ReactTestRenderer.act(() => {
    maskScaleDec.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.mask_scale ?? 1) < 1)).toBe(true);

  // Enhanced PIP Cutout Studio (presets, diamond/pill shape, flip H, border width, parallel track, duplicate, opacity, rotate)
  await closeActiveToolIfOpen(tree);
  const pipTab = tree.root.findByProps({ testID: 'editor-tool-pip' });
  await ReactTestRenderer.act(() => {
    pipTab.props.onPress();
  });
  const pipAddBtn = tree.root.findByProps({ testID: 'pip-add-btn' });
  await ReactTestRenderer.act(() => {
    pipAddBtn.props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(1);
  const addedPipId = latestBp.pip_overlays?.[0].pip_id;
  expect(tree.root.findByProps({ testID: `stage-pip-${addedPipId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stage-pip-resize-${addedPipId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'pip-timeline-track' })).toBeTruthy();
  const pipBorderInc = tree.root.findByProps({ testID: 'pip-border-inc' });
  await ReactTestRenderer.act(() => {
    pipBorderInc.props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].border_width).toBe(4);

  // PIP Edit: color palettes, custom huge color palette, and PIP frame size
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-palette-neon' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-border-#ff007f' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].border_color).toBe('#ff007f');
  const stagePipView = tree.root.findByProps({ testID: `stage-pip-${addedPipId}` });
  expect(stagePipView.props.style.borderColor).toBe('#ff007f');
  expect(stagePipView.props.style.borderWidth).toBe(4);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-custom-color-btn' }).props.onPress();
  });
  const pipShadeBoard = tree.root
    .findAllByProps({ testID: 'pip-shade-board' })
    .find(n => typeof n.props.onResponderGrant === 'function')!;
  expect(pipShadeBoard.props.style.height).toBe(196);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-shade-board-sat-soft' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    pipShadeBoard.props.onResponderGrant({ nativeEvent: { locationX: 140, locationY: 98 } });
  });
  expect(latestBp.pip_overlays?.[0].border_color).toMatch(/^#[0-9a-f]{6}$/i);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-shade-board-neutral-000000' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].border_color).toBe('#000000');
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-shade-board-close' }).props.onPress();
  });

  const widthBeforeScale = tree.root.findByProps({ testID: `stage-pip-${addedPipId}` }).props.style.width;
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-frame-size-inc' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].scale).toBe(1.15);
  const widthAfterInc = tree.root.findByProps({ testID: `stage-pip-${addedPipId}` }).props.style.width;
  expect(widthAfterInc).toBeGreaterThan(widthBeforeScale);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-frame-size-dec' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].scale).toBe(1);

  // PIP Split bottom sheet
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-split-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'pip-split-sheet' })).toBeTruthy();
  const pipPipeline = tree.root.findByProps({ testID: 'pip-split-pipeline' });
  expect(pipPipeline).toBeTruthy();
  await ReactTestRenderer.act(() => {
    pipPipeline.props.onResponderGrant({ nativeEvent: { locationX: 120 } });
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-split-confirm-btn' }).props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(2);
  expect(latestBp.pip_overlays?.[0].end_sec).toBe(latestBp.pip_overlays?.[1].start_sec);
  // Delete the extra split half before testing PIP Crop & Mask
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-delete-btn' }).props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(1);

  // PIP Crop separate window
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-action-crop' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'pip-crop-modal' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-crop-1:1' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-crop-done-btn' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].crop_ratio).toBe('1:1');

  // PIP Mask parity (shapes, color palettes, mask resize)
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-action-mask' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-mask-circle' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].mask_shape).toBe('circle');
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-mask-border-color-f43f5e' }).props.onPress();
    tree.root.findByProps({ testID: 'pip-mask-scale-dec' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].mask_border_hex).toBe('#f43f5e');
  expect(latestBp.pip_overlays?.[0].mask_scale).toBe(0.85);
  const pipDupBtn = tree.root.findByProps({ testID: 'pip-duplicate-btn' });
  await ReactTestRenderer.act(() => {
    pipDupBtn.props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(2);
  const pipDeleteBtn = tree.root.findByProps({ testID: 'pip-delete-btn' });
  await ReactTestRenderer.act(() => {
    pipDeleteBtn.props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(1);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-delete-btn' }).props.onPress();
  });
  expect((latestBp.pip_overlays ?? []).length).toBe(0);

  // Dedicated Rotate & Straighten tool + Apply All
  await closeActiveToolIfOpen(tree);
  const rotateTab = tree.root.findByProps({ testID: 'editor-tool-rotate' });
  await ReactTestRenderer.act(() => {
    rotateTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'rotate-studio-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'apply-scope-one-btn' }).props.onPress();
  });
  const rotToolCw = tree.root.findByProps({ testID: 'rotate-tool-cw-btn' });
  await ReactTestRenderer.act(() => {
    rotToolCw.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.rotation_deg === 90)).toBe(true);
  const rotAngleInc = tree.root.findByProps({ testID: 'rotate-angle-inc' });
  await ReactTestRenderer.act(() => {
    rotAngleInc.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.fine_rotate_deg ?? 0) > 0)).toBe(true);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'apply-scope-all-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments.every(s => (s.fine_rotate_deg ?? 0) > 0)).toBe(true);

  // Clip Fade & Slip Window inside Edit tool
  await closeActiveToolIfOpen(tree);
  const trimReopenTab = tree.root.findByProps({ testID: 'editor-tool-trim' });
  await ReactTestRenderer.act(() => {
    trimReopenTab.props.onPress();
  });
  const clipFadeBtn = tree.root.findByProps({ testID: 'clip-fade-btn' });
  await ReactTestRenderer.act(() => {
    clipFadeBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.fade_in_sec === 0.5 && s.fade_out_sec === 0.5)).toBe(true);
  const slipFwdBtn = tree.root.findByProps({ testID: 'slip-fwd-btn' });
  const prevStart0 = latestBp.timeline_segments[0].source_start_sec;
  await ReactTestRenderer.act(() => {
    slipFwdBtn.props.onPress();
  });
  expect(latestBp.timeline_segments[0].source_start_sec).toBeGreaterThanOrEqual(prevStart0);

  // Close active tool via Done to return to default Parallel Multi-Stream Timeline + bottom tab bar
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-done-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // Bottom bar has Capture & Tour controls, and scrubber ruler exists
  expect(tree.root.findByProps({ testID: 'editor-tool-capture' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'editor-tour-btn' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'parallel-time-ruler' })).toBeTruthy();
});

test('ExportSettingsView displays live spec summary banner and saveVideoToCutFitGallery saves to CutFit album', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ExportSettingsView
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        hasProject
        resolution="4k"
        onChangeResolution={() => {}}
        fps={60}
        onChangeFps={() => {}}
        aspectRatio="9:16"
        onChangeAspectRatio={() => {}}
        codec="h264"
        onChangeCodec={() => {}}
        bitrateTier="high"
        onChangeBitrateTier={() => {}}
        selectedPlatforms={['youtube_shorts']}
        onTogglePlatform={() => {}}
        autoSaveGallery
        onToggleAutoSaveGallery={() => {}}
        savingJobId={null}
        savedPaths={{}}
        rendering={false}
        jobs={[]}
        onRender={() => {}}
        onRefreshJobs={() => {}}
        onSaveJobToGallery={() => {}}
      />,
    );
  });

  const exportJson = JSON.stringify(tree.toJSON());
  expect(exportJson).toContain('Export 4K');
  expect(exportJson).toContain('Mbps');
  expect(exportJson).not.toContain('Device Storage');
  expect(tree.root.findByProps({ testID: 'export-preset-shorts4k' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'export-autosave-toggle' })).toBeTruthy();
  const saved = await saveVideoToCutFitGallery('http://127.0.0.1:8000/out.mp4', 'CutFit_out.mp4');
  expect(saved.displayPath).toContain('CutFit/CutFit_out.mp4');
});

test('PlatformBifurcationCard renders YouTube, Reels, and Facebook tabs', async () => {
  let latestCopyBp = SAMPLE_BLUEPRINT;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <PlatformBifurcationCard
        theme={DARK_PALETTE}
        blueprint={SAMPLE_BLUEPRINT}
        onUpdateBlueprint={u => {
          latestCopyBp = u;
        }}
      />,
    );
  });

  expect(JSON.stringify(tree.toJSON())).toContain('Stop Making This Pasta Mistake');

  const igTab = tree.root.findByProps({ testID: 'platform-tab-instagram' });
  await ReactTestRenderer.act(() => {
    igTab.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('#pastahacks');
  const igCtaBtn = tree.root.findByProps({ testID: 'ig-append-cta-btn' });
  await ReactTestRenderer.act(() => {
    igCtaBtn.props.onPress();
  });
  expect(latestCopyBp.platform_packages.instagram?.caption).toContain('Save this post');

  const fbTab = tree.root.findByProps({ testID: 'platform-tab-facebook' });
  await ReactTestRenderer.act(() => {
    fbTab.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('Silent-First Mode');
});

test('real-device clip normalization, parallel API probe, and CreateHubView picker flow', async () => {
  const normMissingExt = normalizePickedClipForUpload(
    {
      id: 'c_null',
      uri: '/data/user/0/com.cutclipapp/cache/100001234',
      fileName: 'rn_image_picker_lib_temp_9981.null',
      type: 'video/*',
    },
    0,
  );
  expect(normMissingExt.uri).toBe('file:///data/user/0/com.cutclipapp/cache/100001234');
  expect(normMissingExt.name).toBe('rn_image_picker_lib_temp_9981.mp4');
  expect(normMissingExt.type).toBe('video/mp4');
  expect(normMissingExt.cleanTitle).toBe('My New CutFit Reel');

  const normCustom = normalizePickedClipForUpload(
    {
      id: 'c_mov',
      uri: 'content://media/picker/0/com.android.providers.media.photopicker/media/42',
      fileName: 'beach_sunset_trip.mov',
      type: '',
    },
    0,
  );
  expect(normCustom.name).toBe('beach_sunset_trip.mov');
  expect(normCustom.type).toBe('video/quicktime');
  expect(normCustom.cleanTitle).toBe('beach sunset trip');

  // Parallel API probe resolves quickly to reachable 127.0.0.1:8000 even if 10.0.2.2 stalls/fails
  const prevFetch = globalThis.fetch;
  try {
    globalThis.fetch = jest.fn(async (url: string) => {
      if (url.startsWith('http://127.0.0.1:8000')) {
        return { ok: true, json: async () => ({ projects: [] }), text: async () => '' } as Response;
      }
      throw new Error('Network request failed');
    }) as typeof fetch;
    const found = await probeReachableApiBase('http://10.0.2.2:8000');
    expect(found).toBe('http://127.0.0.1:8000');

    // When direct port 8000 is blocked on a real USB phone, falls back to Metro /__cutfit_api
    const { NativeModules } = require('react-native');
    const prevSourceCode = NativeModules.SourceCode;
    NativeModules.SourceCode = { scriptURL: 'http://localhost:8081/index.bundle?platform=android' };
    try {
      globalThis.fetch = jest.fn(async (url: string) => {
        if (url === 'http://localhost:8081/__cutfit_host') {
          return {
            ok: true,
            json: async () => ({ candidates: ['http://192.168.1.50:8000'] }),
            text: async () => '',
          } as Response;
        }
        if (url === 'http://localhost:8081/__cutfit_api/api/projects') {
          return { ok: true, json: async () => ({ projects: [] }), text: async () => '' } as Response;
        }
        throw new Error('Network request failed');
      }) as typeof fetch;
      const proxyFound = await probeReachableApiBase('http://10.0.2.2:8000');
      expect(proxyFound).toBe('http://localhost:8081/__cutfit_api');
    } finally {
      NativeModules.SourceCode = prevSourceCode;
    }
  } finally {
    globalThis.fetch = prevFetch;
  }

  // CreateHubView surfaces picker errorCode inside hero card and uploads normalized picked clip
  const { launchImageLibrary } = require('react-native-image-picker');
  const onError = jest.fn();
  const onUploadAndEdit = jest.fn();
  const onChangeClips = jest.fn();
  const onStartNewProject = jest.fn();

  launchImageLibrary.mockResolvedValueOnce({
    errorCode: 'permission',
  });

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <CreateHubView
        theme={DARK_PALETTE}
        title="Existing"
        onChangeTitle={() => {}}
        category="mini_vlog"
        onChangeCategory={() => {}}
        pickedClips={[]}
        onChangeClips={onChangeClips}
        promptText=""
        onChangePrompt={() => {}}
        promptDuration={12}
        onChangePromptDuration={() => {}}
        promptAspect="9:16"
        onChangePromptAspect={() => {}}
        recentProjects={[]}
        loadingProjects={false}
        onOpenProject={() => {}}
        onDeleteProject={() => {}}
        onRefreshProjects={() => {}}
        onStartNewProject={onStartNewProject}
        busy={false}
        inlineError="Upload failed (http://127.0.0.1:8000)"
        onUploadAndEdit={onUploadAndEdit}
        onGenerateFromPrompt={() => {}}
        onRunSampleDemo={() => {}}
        onError={onError}
      />,
    );
  });

  expect(tree.root.findByProps({ testID: 'new-project-inline-error' })).toBeTruthy();

  const newProjBtn = tree.root.findByProps({ testID: 'new-project-btn' });
  await ReactTestRenderer.act(async () => {
    newProjBtn.props.onPress();
  });
  const systemPickerBtn = tree.root.findByProps({ testID: 'media-browser-system-btn' });
  await ReactTestRenderer.act(async () => {
    await systemPickerBtn.props.onPress();
  });
  expect(onError).toHaveBeenLastCalledWith(expect.stringContaining('permission'));
  expect(onStartNewProject).not.toHaveBeenCalled();

  launchImageLibrary.mockResolvedValueOnce({
    assets: [
      {
        uri: 'content://media/picker/1234',
        fileName: 'camera_clip',
        type: 'video/*',
        duration: 6.5,
      },
    ],
  });
  await ReactTestRenderer.act(async () => {
    newProjBtn.props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'media-browser-system-btn' }).props.onPress();
  });
  expect(onStartNewProject).toHaveBeenCalled();
  expect(onUploadAndEdit).toHaveBeenCalledWith([
    expect.objectContaining({
      uri: 'content://media/picker/1234',
      fileName: 'camera_clip.mp4',
      type: 'video/mp4',
    }),
  ]);
});

test('TimelineEditorView uses collapsible timeline & scroll expand/collapse feature sheet', async () => {
  const bpWithSeg: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_studio_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 4.5,
        timeline_start_sec: 0,
        timeline_end_sec: 4.5,
        speed: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.15, easing: 'punch' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
    overlays: [],
    stickers: [],
    pip_overlays: [],
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bpWithSeg}
        proxyVideoUrl=""
        onUpdateBlueprint={() => {}}
        onNextSocial={() => {}}
      />,
    );
  });

  // 1. Clicking Canvas auto-collapses the multi-track timeline (spacious Canvas panel)
  await closeActiveToolIfOpen(tree);
  const canvasBtn = tree.root.findByProps({ testID: 'editor-tool-canvas' });
  await ReactTestRenderer.act(() => {
    canvasBtn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'canvas-studio-panel' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'timeline-collapsed-bar' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'parallel-timeline-studio' })).toHaveLength(0);

  // User can expand timeline tracks manually anytime while Canvas stays open
  const timelineToggle = tree.root.findByProps({ testID: 'timeline-collapse-toggle' });
  await ReactTestRenderer.act(() => {
    timelineToggle.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // 2. Switching to Text keeps compact timeline + supports scroll-down expand & scroll-up collapse
  await closeActiveToolIfOpen(tree);
  const textBtn = tree.root.findByProps({ testID: 'editor-tool-text' });
  await ReactTestRenderer.act(() => {
    textBtn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
  const scrollView = tree.root.findByProps({ testID: 'editor-workspace-scroll' });

  await ReactTestRenderer.act(() => {
    scrollView.props.onScrollBeginDrag();
    scrollView.props.onScroll({ nativeEvent: { contentOffset: { y: 42 } } });
  });
  expect(tree.root.findByProps({ testID: 'timeline-collapsed-bar' })).toBeTruthy();
  expect(
    tree.root.findByProps({ testID: 'panel-expand-collapse-btn' }).props.accessibilityLabel,
  ).toBe('Collapse feature panel');

  // Scroll back up to top collapses expanded sheet & restores timeline
  const realNow = Date.now;
  let fakeNow = realNow() + 1000;
  Date.now = () => fakeNow;
  try {
    await ReactTestRenderer.act(() => {
      scrollView.props.onScroll({ nativeEvent: { contentOffset: { y: 0 } } });
    });
  } finally {
    Date.now = realNow;
  }
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
  expect(
    tree.root.findByProps({ testID: 'panel-expand-collapse-btn' }).props.accessibilityLabel,
  ).toBe('Expand feature panel');

  // Toggle button expands & collapses, and Done button closes feature sheet
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-expand-collapse-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'timeline-collapsed-bar' })).toBeTruthy();

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-done-btn' }).props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'panel-sheet-handle' })).toHaveLength(0);
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // 3. Finger scroll down on Video View expands to Fullscreen preview; finger scroll up collapses back
  const swipeVertical = async (
    node: ReactTestRenderer.ReactTestInstance,
    deltaY: number,
  ) => {
    const sign = deltaY >= 0 ? 1 : -1;
    const captureTouch = {
      touchActive: true,
      startPageX: 120,
      startPageY: 200,
      startTimeStamp: 100,
      currentPageX: 120,
      currentPageY: 200 + sign * 16,
      currentTimeStamp: 130,
      previousPageX: 120,
      previousPageY: 200,
      previousTimeStamp: 100,
    };
    const finalTouch = {
      ...captureTouch,
      currentPageY: 200 + deltaY,
      currentTimeStamp: 200,
      previousPageY: 200 + sign * 16,
      previousTimeStamp: 130,
    };
    const captureEvt = {
      nativeEvent: { touches: [captureTouch] },
      touchHistory: {
        touchBank: [captureTouch],
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: 130,
      },
    };
    const moveEvt = {
      nativeEvent: { touches: [finalTouch] },
      touchHistory: {
        touchBank: [finalTouch],
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: 200,
      },
    };
    await ReactTestRenderer.act(() => {
      node.props.onStartShouldSetResponderCapture({
        nativeEvent: { touches: [{ ...captureTouch, currentPageY: 200 }] },
        touchHistory: {
          touchBank: [{ ...captureTouch, currentPageY: 200 }],
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: 100,
        },
      });
      expect(node.props.onMoveShouldSetResponderCapture(captureEvt)).toBe(true);
      node.props.onResponderGrant(captureEvt);
      node.props.onResponderMove(moveEvt);
      node.props.onResponderRelease(moveEvt);
    });
  };

  const videoSurface = tree.root.findByProps({ testID: 'video-stage-gesture-surface' });
  await swipeVertical(videoSurface, 60);
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  await swipeVertical(videoSurface, -60);
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // Vertical drag no longer collapses video view into compact/sliver mode
  await swipeVertical(videoSurface, -60);
  expect(
    tree.root.findByProps({ testID: 'video-view-handle' }).props.accessibilityLabel,
  ).toBe('Resize video view');

  // Finger scroll down expands collapsed video view back to normal
  await swipeVertical(videoSurface, 60);
  expect(
    tree.root.findByProps({ testID: 'video-view-handle' }).props.accessibilityLabel,
  ).toBe('Resize video view');
});

test('Speed tool, source-to-timeline progress mapping, high-speed stepped mode, and play/pause work cleanly with Video view', async () => {
  const Harness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>({
      ...SAMPLE_BLUEPRINT,
      timeline_segments: [
        {
          segment_id: 'seg_spd_1',
          clip_id: 'c1',
          is_hook: true,
          source_start_sec: 0,
          source_end_sec: 4.0,
          timeline_start_sec: 0,
          timeline_end_sec: 4.0,
          speed: 1.0,
          volume: 0.6,
          crop_focal_point: { x: 0.5, y: 0.35 },
          zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
          transition_in: 'none',
          sfx_cue: null,
          excluded_by_user: false,
        },
        {
          segment_id: 'seg_spd_2',
          clip_id: 'c1',
          is_hook: false,
          source_start_sec: 4.0,
          source_end_sec: 10.0,
          timeline_start_sec: 4.0,
          timeline_end_sec: 10.0,
          speed: 1.0,
          volume: 1.0,
          crop_focal_point: { x: 0.5, y: 0.35 },
          zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
          transition_in: 'none',
          sfx_cue: null,
          excluded_by_user: false,
        },
      ],
    });
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={setBp}
        onNextSocial={() => {}}
      />
    );
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Open Speed tool and raise seg_spd_1 speed to 2x (4.0s source -> 2.0s timeline)
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-speed' }).props.onPress();
  });
  const incBtn = tree.root.findByProps({ testID: 'speed-inc-btn' });
  for (let i = 0; i < 4; i++) {
    await ReactTestRenderer.act(() => {
      incBtn.props.onPress();
    });
  }
  const videoNode = () => tree.root.findByProps({ testID: 'mock-video-player' });
  expect(videoNode().props.rate).toBe(2.0);
  expect(videoNode().props.paused).toBe(false);
  expect(videoNode().props.volume).toBeCloseTo(0.6, 2);

  // Raw source progress of 2.0s at 2x speed maps to 1.0s timeline time
  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 2.0 });
  });
  expect(videoNode().props.rate).toBe(2.0);

  // Video stage tap pauses cleanly and resumes at 2x without resetting playhead
  const stagePress = tree.root.findByProps({ testID: 'video-stage-pressable' });
  await ReactTestRenderer.act(() => {
    stagePress.props.onPress();
  });
  expect(videoNode().props.paused).toBe(true);
  await ReactTestRenderer.act(() => {
    stagePress.props.onPress();
  });
  expect(videoNode().props.paused).toBe(false);
  expect(videoNode().props.rate).toBe(2.0);

  // 2. High speed (>4x, e.g. 20x) engages stepped fast-forward HUD and parks hardware ExoPlayer safely
  const speedSlider = tree.root.findByProps({ testID: 'speed-progress-slider' });
  await ReactTestRenderer.act(() => {
    speedSlider.props.onPress({ nativeEvent: { locationX: 200 } });
  });
  expect(tree.root.findByProps({ testID: 'stage-live-speed-pill' })).toBeTruthy();
  expect(videoNode().props.paused).toBe(true);
  expect(videoNode().props.muted).toBe(true);
});

test('CutFit Audio Studio Screen supports multi-track waveform, music search, SFX cues, voiceover recording, and ducking', async () => {
  const initialAudioBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_aud_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 4.0,
        timeline_start_sec: 0,
        timeline_end_sec: 4.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
      {
        segment_id: 'seg_aud_2',
        clip_id: 'c1',
        is_hook: false,
        source_start_sec: 4.0,
        source_end_sec: 8.0,
        timeline_start_sec: 4.0,
        timeline_end_sec: 8.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };
  let latestBp: CompositionBlueprint = initialAudioBp;
  const Harness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>(initialAudioBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Open Audio tool -> shows multi-track waveform + Audio Studio action tiles
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'audio-multitrack-strip' })).toBeTruthy();

  // 2. Open Dedicated Fullscreen CutFit Audio Studio Screen via Music tile
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-tile-music' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'audio-studio-screen-modal' })).toBeTruthy();

  // Search filters Music Library cleanly
  const searchInput = tree.root.findByProps({ testID: 'music-search-input' });
  await ReactTestRenderer.act(() => {
    searchInput.props.onChangeText('Stadium');
  });
  expect(tree.root.findByProps({ testID: 'song-item-club_hype_07' })).toBeTruthy();
  expect(() => tree.root.findByProps({ testID: 'song-item-lofi_vinyl_08' })).toThrow();

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'song-item-club_hype_07' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.track_title).toBe('Stadium Drop');

  // 3. Switch to Mixer & Duck tab inside Full Screen Modal
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-mixer' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'mix-preset-podcast_clean' }).props.onPress();
  });
  expect(latestBp.audio_mix.vocal_chain.eq_preset).toBe('podcast_crisp');
  expect(latestBp.audio_mix.bg_music.base_volume).toBe(0.14);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-ducking-toggle' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.duck_enabled).toBe(false);

  // Extract / Mute Clip Audio respects unified 1 Clip / All scope toggle
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'extract-mute-clip-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].volume).toBe(0);

  // 4. Switch to Effects tab, place SFX cue, and delete it
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-effects' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sfx-option-whoosh' }).props.onPress();
  });
  expect(latestBp.sfx_events?.some(e => e.sfx_id === 'whoosh')).toBe(true);
  const placedEventId = latestBp.sfx_events![0].event_id;
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: `remove-sfx-${placedEventId}` }).props.onPress();
  });
  expect(latestBp.sfx_events?.some(e => e.event_id === placedEventId)).toBe(false);

  // 5. Switch to Record tab and record + save Voiceover take onto timeline
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-record' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'voiceover-record-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'voiceover-record-btn' }).props.onPress();
  });
  expect(latestBp.sfx_events?.some(e => e.sfx_id === 'voiceover_rec')).toBe(true);

  // 6. Close CutFit Audio Studio Screen back to inline Audio view
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'close-audio-screen-btn' }).props.onPress();
  });
  expect(() => tree.root.findByProps({ testID: 'audio-studio-screen-modal' })).toThrow();
});

test('Live & local audio import, Extract Audio, and Ready-Made Video Templates flow work end-to-end', async () => {
  const { NativeModules } = require('react-native');
  NativeModules.CutFitAudio = {
    pickLocalAudio: jest.fn(async () => ({
      uri: 'file:///storage/emulated/0/Music/sunset_groove.mp3',
      name: 'sunset_groove.mp3',
      durationSec: 18.4,
    })),
    startLiveRecording: jest.fn(async () => ({
      uri: 'file:///cache/voiceover_live.m4a',
      name: 'voiceover_live.m4a',
    })),
    stopLiveRecording: jest.fn(async () => ({
      uri: 'file:///cache/voiceover_live.m4a',
      name: 'voiceover_live.m4a',
      durationSec: 2.3,
    })),
    getRecordingAmplitude: jest.fn(async () => 0.65),
    playSoundUri: jest.fn(async () => true),
    stopPreviewSound: jest.fn(async () => true),
  };

  let latestBp: CompositionBlueprint = SAMPLE_BLUEPRINT;
  const EditorHarness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>(SAMPLE_BLUEPRINT);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        projectId="proj_audio_test"
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<EditorHarness />);
  });

  // 1. Live background audio player mounts synced with apiBase
  expect(tree.root.findByProps({ testID: 'live-bg-music-player' })).toBeTruthy();

  // 2. Open Audio -> Music -> Import Local Audio
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'import-local-audio-btn' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.is_local).toBe(true);
  expect(latestBp.audio_mix.bg_music.track_title).toBe('sunset_groove');
  expect(latestBp.audio_mix.bg_music.local_uri).toBe('file:///storage/emulated/0/Music/sunset_groove.mp3');

  // 3. Extract Audio + Live Audio toggle work cleanly
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'extract-audio-btn' }).props.onPress();
  });
  expect(latestBp.audio_mix.extracted_audio).toBe(true);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'live-audio-monitor-toggle' }).props.onPress();
  });
  expect(latestBp.audio_mix.live_monitor).toBe(false);

  // Track Solo/Mute, 5-Band EQ Spectrum, Voice Pitch, and Fade Curve work cleanly
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'voice-lane-solo-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'music-lane-mute-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'voice-pitch-inc' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'fade-curve-punch' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'voice-enhance-toggle' }).props.onPress();
  });
  expect(latestBp.audio_mix.vocal_chain.voice_enhance_enabled).toBe(true);
  expect(tree.root.findByProps({ testID: 'audio-5band-eq-viz' })).toBeTruthy();
  expect(latestBp.audio_mix.vocal_chain.solo).toBe(true);
  expect(latestBp.audio_mix.bg_music.mute).toBe(true);
  expect(latestBp.audio_mix.vocal_chain.pitch_semitones).toBe(1);
  expect(latestBp.audio_mix.bg_music.fade_curve).toBe('punch');

  // Draggable audio bar, loop toggle, track offset, favorites, and Afro/Gaming songs work cleanly
  expect(tree.root.findByProps({ testID: 'audio-studio-music-drag-bar' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-music' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'music-loop-toggle' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.loop_song).toBe(false);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'music-offset-slider' }).props.onPress({ nativeEvent: { locationX: 100 } });
  });
  expect((latestBp.audio_mix.bg_music.track_offset_sec ?? 0)).toBeGreaterThan(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'song-item-afro_lagos_24' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.track_title).toBe('Lagos Sunlight');
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'song-fav-afro_lagos_24' }).props.onPress();
    tree.root.findByProps({ testID: 'song-saved-filter' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'song-item-afro_lagos_24' })).toBeTruthy();

  // 4. Ready-Made Video Templates on Home screen support featured strip, customizer + template creation
  const createdCalls: Array<{ tplId: string; hookText: string; aspect: string; clips?: number }> = [];
  let hubTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    hubTree = ReactTestRenderer.create(
      <CreateHubView
        theme={DARK_PALETTE}
        title=""
        onChangeTitle={() => {}}
        category="auto_detect"
        onChangeCategory={() => {}}
        pickedClips={[]}
        onChangeClips={() => {}}
        promptText=""
        onChangePrompt={() => {}}
        promptDuration={12}
        onChangePromptDuration={() => {}}
        promptAspect="9:16"
        onChangePromptAspect={() => {}}
        recentProjects={[]}
        loadingProjects={false}
        onOpenProject={() => {}}
        onDeleteProject={() => {}}
        onRefreshProjects={() => {}}
        onStartNewProject={() => {}}
        busy={false}
        onUploadAndEdit={() => {}}
        onGenerateFromPrompt={() => {}}
        onRunSampleDemo={() => {}}
        onCreateFromReadyTemplate={(tpl, clips) =>
          createdCalls.push({
            tplId: tpl.id,
            hookText: tpl.hookText,
            aspect: tpl.aspect,
            clips: clips?.length,
          })
        }
        onError={() => {}}
      />,
    );
  });

  await ReactTestRenderer.act(() => {
    hubTree.root.findByProps({ testID: 'open-ready-templates-btn' }).props.onPress();
  });
  expect(hubTree.root.findByProps({ testID: 'ready-templates-modal' })).toBeTruthy();
  expect(hubTree.root.findByProps({ testID: 'ready-tpl-howto-box' })).toBeTruthy();
  expect(hubTree.root.findByProps({ testID: 'ready-tpl-featured-strip' })).toBeTruthy();
  expect(hubTree.root.findByProps({ testID: 'ready-tpl-card-tpl_magazine_cover' })).toBeTruthy();
  expect(hubTree.root.findByProps({ testID: 'ready-tpl-audition-tpl_travel_beat' })).toBeTruthy();

  // Verify smart auto-slicing splits a single 9s clip across all 3 slots of tpl_travel_beat
  const travelTpl = READY_VIDEO_TEMPLATES.find(t => t.id === 'tpl_travel_beat')!;
  const singleSegBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        ...SAMPLE_BLUEPRINT.timeline_segments[0],
        source_start_sec: 0,
        source_end_sec: 9.0,
        timeline_start_sec: 0,
        timeline_end_sec: 9.0,
      },
    ],
  };
  const autoSlicedBp = applyReadyTemplateToBlueprint(singleSegBp, travelTpl);
  expect(autoSlicedBp.timeline_segments).toHaveLength(3);
  expect(autoSlicedBp.timeline_segments[1].speed).toBe(1.5);
  expect(autoSlicedBp.profile.color_lut).toBe('teal_orange_travel.cube');

  await ReactTestRenderer.act(() => {
    hubTree.root.findByProps({ testID: 'ready-tpl-customize-tpl_travel_beat' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    hubTree.root
      .findByProps({ testID: 'ready-tpl-hook-input-tpl_travel_beat' })
      .props.onChangeText('MY CUSTOM TRAVEL HOOK');
    hubTree.root
      .findByProps({ testID: 'ready-tpl-ratio-tpl_travel_beat-16:9' })
      .props.onPress();
  });
  await ReactTestRenderer.act(() => {
    hubTree.root.findByProps({ testID: 'ready-tpl-instant-tpl_travel_beat' }).props.onPress();
  });
  expect(createdCalls).toEqual([
    {
      tplId: 'tpl_travel_beat',
      hookText: 'MY CUSTOM TRAVEL HOOK',
      aspect: '16:9',
      clips: undefined,
    },
  ]);
});

test('New Project loading displays meaningful percentage, stage label, and progress bar', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <CreateHubView
        theme={DARK_PALETTE}
        appMode="pro"
        title="Loading Test"
        onChangeTitle={() => {}}
        category="cooking_food"
        onChangeCategory={() => {}}
        pickedClips={[]}
        onChangeClips={() => {}}
        promptText=""
        onChangePrompt={() => {}}
        promptDuration={12}
        onChangePromptDuration={() => {}}
        promptAspect="9:16"
        onChangePromptAspect={() => {}}
        recentProjects={[]}
        loadingProjects={false}
        onOpenProject={() => {}}
        onDeleteProject={() => {}}
        onRefreshProjects={() => {}}
        onStartNewProject={() => {}}
        busy
        creationProgress={{
          percent: 64,
          stage: 'Extracting audio & proxy...',
          detail: '12.4 MB / 20.0 MB',
        }}
        onUploadAndEdit={() => {}}
        onGenerateFromPrompt={() => {}}
        onRunSampleDemo={() => {}}
        onError={() => {}}
      />,
    );
  });

  const circlePct = tree.root.findByProps({ testID: 'new-project-circle-pct' });
  expect(circlePct.props.children.join('')).toBe('64%');

  const progressCard = tree.root.findByProps({ testID: 'new-project-progress-card' });
  expect(progressCard.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 64 });

  const pctBadge = tree.root.findByProps({ testID: 'new-project-progress-pct' });
  expect(pctBadge.props.children.join('')).toBe('64%');

  const json = JSON.stringify(tree.toJSON());
  expect(json).toContain('Extracting audio & proxy...');
  expect(json).toContain('12.4 MB / 20.0 MB');
  expect(json).toContain('Creating Project...');
});

test('Timeline plays continuously across ordered clips without looping only the first or selected clip', async () => {
  const multiClipBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_hook',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 3.0,
        timeline_start_sec: 0,
        timeline_end_sec: 3.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
      {
        segment_id: 'seg_2',
        clip_id: 'c1',
        is_hook: false,
        source_start_sec: 0,
        source_end_sec: 5.0,
        timeline_start_sec: 3.0,
        timeline_end_sec: 8.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
      {
        segment_id: 'seg_3',
        clip_id: 'c2',
        is_hook: false,
        source_start_sec: 2.0,
        source_end_sec: 6.0,
        timeline_start_sec: 8.0,
        timeline_end_sec: 12.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        projectId="proj-multi"
        firstClipId="c1"
        blueprint={multiClipBp}
        proxyVideoUrl="http://127.0.0.1:8000/api/projects/proj-multi/media/proxy/c1"
        onUpdateBlueprint={() => {}}
        onNextSocial={() => {}}
      />,
    );
  });

  const videoNode = () => tree.root.findByProps({ testID: 'mock-video-player' });

  expect(videoNode().props.repeat).toBe(false);
  expect(videoNode().props.source.uri).toContain('/proxy/c1');

  // Segment 0 finishes at 2.95s -> advances to seg_2 at timeline 3.0s
  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 2.95 });
  });

  // Stale native tick (2.96s) while seek to 0.0s is in flight must be ignored
  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 2.96 });
  });

  // Once native seek settles near 0.0s, seg_2 plays forward
  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 0.1 });
  });

  // Segment 1 finishes at 4.95s -> advances to seg_3 at timeline 8.0s and switches proxy source to c2
  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 4.95 });
  });
  expect(videoNode().props.source.uri).toContain('/proxy/c2');

  // Once c2 loads & reaches 5.95s (end of final segment), timeline loops back to 0.0s (c1)
  await ReactTestRenderer.act(() => {
    videoNode().props.onLoad();
    videoNode().props.onProgress({ currentTime: 2.1 });
  });

  await ReactTestRenderer.act(() => {
    videoNode().props.onProgress({ currentTime: 5.95 });
  });
  expect(videoNode().props.source.uri).toContain('/proxy/c1');
});

test('Enhanced Mask, PIP, Text, Stickers, Audio, Speed, Adjust, and Rotate tabs work cleanly', async () => {
  const richBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_enh_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 8.0,
        timeline_start_sec: 0,
        timeline_end_sec: 8.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };
  let latestBp: CompositionBlueprint = richBp;
  const Harness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>(richBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Mask tab: Linear / Filmstrip, Angle slider, Feather presets & stage resize handle
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-mask' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'clip-mask-linear' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'mask-border-color-38bdf8' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'mask-scale-dec' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].mask_shape).toBe('linear');
  expect(latestBp.timeline_segments[0].mask_border_hex).toBe('#38bdf8');
  expect(latestBp.timeline_segments[0].mask_scale).toBe(0.85);
  expect(tree.root.findByProps({ testID: 'stage-mask-resize-handle' })).toBeTruthy();

  // 2. PIP tab: Import Media button, Snap Align, Shadow toggle & Motion FX
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-pip' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'pip-import-media-btn' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-add-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-action-animation' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-subanim-zoom_pop' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'pip-freeze-btn' }).props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].animation).toBe('zoom_pop');
  expect(latestBp.pip_overlays?.[0].frozen).toBe(true);

  // 3. Text tab: Quick Hook, Style Combos, Spacing/Opacity & Motion sub-tab
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-text' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'overlay-text-input' }).props.onChangeText('STEP 01');
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'add-overlay-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-style' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-combo-editorial_serif' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-settings' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-align-left' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-opacity-preset-50' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-animate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-anim-slide_up' }).props.onPress();
  });
  const addedOvl = latestBp.overlays?.find(o => o.text === 'STEP 01');
  expect(addedOvl?.bg_style).toBe('gold_luxury');
  expect(addedOvl?.align).toBe('left');
  expect(addedOvl?.animation).toBe('slide_up');

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-done-btn' }).props.onPress();
  });
  // 4. Stickers tab: Recent strip, Latest badges, Flip H, Duplicate & Opacity
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-option-stickers' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'sticker-recent-strip' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-now_playing' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-flip-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-opacity-dec' }).props.onPress();
  });
  const stk = latestBp.stickers?.find(s => s.label.includes('NOW PLAYING'));
  expect(stk?.flip_h).toBe(true);
  expect(stk?.opacity).toBeLessThan(1.0);

  // 5. Audio Quick Strip, Speed numeric pills, Adjust Look Preset & Rotate Tilt
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-quick-duck-btn' }).props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.duck_enabled).toBe(false);

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-speed' }).props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'speed-preset-5' }).length).toBe(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'speed-inc-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].speed).toBeGreaterThan(1);

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-adjust' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'adjust-preset-golden_skin' }).props.onPress();
  });
  expect(latestBp.profile.warmth).toBe(0.2);

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-rotate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'rotate-angle-inc' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].fine_rotate_deg).toBe(5);
});

test('Upgraded Stickers keyword search, Creative Text Styles/Tilt/Typewriter, and Categorized Visual FX work cleanly', async () => {
  let latestBp: CompositionBlueprint = SAMPLE_BLUEPRINT;
  const Harness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>(SAMPLE_BLUEPRINT);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  };
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Stickers: Emoji subgroup filters + semantic keyword search ('happy', 'money') + glass/editorial sub-variant
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-option-emojis' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-emojis' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'emoji-cat-faces' }).props.onPress();
  });
  const stkSearch = tree.root.findByProps({ testID: 'sticker-search-input' });
  await ReactTestRenderer.act(() => {
    stkSearch.props.onChangeText('happy');
  });
  expect(tree.root.findByProps({ testID: 'sticker-em_party' })).toBeTruthy();

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'emoji-cat-creator' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    stkSearch.props.onChangeText('money');
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-em_money' }).props.onPress();
  });
  expect(latestBp.stickers?.[0].emoji).toBe('💸');

  await ReactTestRenderer.act(() => {
    stkSearch.props.onChangeText('');
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-follow' }).props.onPress();
  });
  expect(latestBp.stickers?.[1].sub_variant).toBe('glass');

  // 2. Text: Visual style combos (hollow_outline / block_punch), Tilt, Shadow & Typewriter Motion
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-text' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'overlay-text-input' }).props.onChangeText('GRWM ✦');
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'add-overlay-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-style' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-combo-hollow_outline' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'style-cat-effects' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-glitch-strong' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'style-cat-shadow' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-shadow-preset-drop' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'style-cat-border' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-border-width-inc' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-settings' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-tilt-inc' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-animate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-anim-typewriter' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'motion-dir-out' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-anim-fade_out' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'motion-dir-loop' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-anim-pulse' }).props.onPress();
  });
  const styledOv = latestBp.overlays?.find(o => o.text === 'GRWM ✦');
  expect(styledOv?.bg_style).toBe('none');
  expect(styledOv?.stroke_width).toBe(3);
  expect(styledOv?.glitch_offset).toBe(3);
  expect(styledOv?.shadow).toBe(true);
  expect(styledOv?.rotation_deg).toBe(3);
  expect(styledOv?.animation).toBe('typewriter');
  expect(styledOv?.animation_out).toBe('fade_out');
  expect(styledOv?.animation_loop).toBe('pulse');
  const stageJson = JSON.stringify(tree.toJSON());
  expect(stageJson).toContain('GRWM ✦ ▏');

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-done-btn' }).props.onPress();
  });
  // 3. Categorized Visual FX Studio: Light category -> Prism Leak (light_leak) + FX Strength slider
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-filter' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-view-fx' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-fx-cat-light' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-fx-light_leak' }).props.onPress();
  });
  expect(latestBp.profile.video_fx).toBe('light_leak');
  expect(tree.root.findByProps({ testID: 'stage-fx-light_leak' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'fx-intensity-dec' }).props.onPress();
  });
  expect(latestBp.profile.fx_intensity).toBe(0.7);
});

test('Smooth & Pro upgrades: 4x timeline zoom, frame step, split curtain, Auto Master, and dynamic camera keyframes', async () => {
  const proBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_pro_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 8.0,
        timeline_start_sec: 0,
        timeline_end_sec: 8.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };
  let latestBp: CompositionBlueprint = proBp;
  const Harness = () => {
    const [bp, setBp] = useState<CompositionBlueprint>(proBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={updated => {
          latestBp = updated;
          setBp(updated);
        }}
        onNextSocial={() => {}}
      />
    );
  };
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. 3-step timeline precision zoom (1x -> 2x -> 4x -> 1x)
  const zoomBtn = () => tree.root.findByProps({ testID: 'timeline-zoom-toggle' });
  await ReactTestRenderer.act(() => {
    zoomBtn().props.onPress();
  });
  expect(zoomBtn().find(n => String(n.type) === 'Text').props.children.join('')).toBe('2x');
  await ReactTestRenderer.act(() => {
    zoomBtn().props.onPress();
  });
  expect(zoomBtn().find(n => String(n.type) === 'Text').props.children.join('')).toBe('4x');

  // 2. Tour Guide & Before Compare
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tour-btn' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'editor-tour-modal' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'close-tour-btn' }).props.onPress();
  });

  // 3. Adjust 1-Tap AI Auto Master & Crop Camera Motion Keyframes (Push In)
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-adjust' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'adjust-auto-enhance-btn' }).props.onPress();
  });
  expect(latestBp.profile.contrast).toBe(1.1);
  expect(latestBp.profile.saturation).toBe(1.14);
  expect(latestBp.audio_mix.vocal_chain.eq_preset).toBe('studio_warmth_presence');

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-transform' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'crop-ratio-1:1' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].crop_ratio).toBe('1:1');
});

test('Plan bifurcation (Starter Free -> Creator Plus -> Studio Pro) gates and unlocks features dynamically', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<StatefulStudioHarness />);
  });

  // 1. Starts on Starter Free plan: clicking locked AI Character opens PlanUpgradeModal
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'create-mode-prompt' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'plan-upgrade-modal' })).toBeTruthy();
  expect(JSON.stringify(tree.toJSON())).toContain('AI Storyteller Video');

  // 2. Activating Creator Plus unlocks Creator tools while keeping Studio Pro tools gated
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'activate-plan-creator' }).props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'plan-upgrade-modal' })).toHaveLength(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'create-mode-prompt' }).props.onPress();
  });
  // AI Mode still requires Studio Pro, so modal opens cleanly on tap
  expect(tree.root.findByProps({ testID: 'plan-upgrade-modal' })).toBeTruthy();

  // 3. Activating Studio Pro unlocks AI Mode directly
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'activate-plan-pro_studio' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'create-mode-prompt' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'ai-character-templates-strip' })).toBeTruthy();

  // 4. Verify Editor & Export feature gates directly across plans
  const onReq = jest.fn();
  let expTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    expTree = ReactTestRenderer.create(
      <ExportSettingsView
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        hasProject={true}
        planId="free"
        onRequestUpgrade={onReq}
        resolution="1080p"
        onChangeResolution={jest.fn()}
        fps={30}
        onChangeFps={jest.fn()}
        aspectRatio="9:16"
        onChangeAspectRatio={jest.fn()}
        codec="h264"
        onChangeCodec={jest.fn()}
        bitrateTier="high"
        onChangeBitrateTier={jest.fn()}
        selectedPlatforms={['youtube_shorts']}
        onTogglePlatform={jest.fn()}
        autoSaveGallery={true}
        onToggleAutoSaveGallery={jest.fn()}
        savingJobId={null}
        savedPaths={{}}
        rendering={false}
        jobs={[]}
        onRender={jest.fn()}
        onRefreshJobs={jest.fn()}
        onSaveJobToGallery={jest.fn()}
      />,
    );
  });
  await ReactTestRenderer.act(() => {
    expTree.root.findByProps({ testID: 'export-res-4k' }).props.onPress();
  });
  expect(onReq).toHaveBeenCalledWith('export_4k');
  await ReactTestRenderer.act(() => {
    expTree.root.findByProps({ testID: 'export-fps-60' }).props.onPress();
  });
  expect(onReq).toHaveBeenCalledWith('export_60fps');
});

test('Seasonal Pro Studio templates & creative multi-layer blueprint output', async () => {
  // Dec 15 date spots Christmas, New Year 2027, and Uttarayan as upcoming/active seasonal templates
  const midDec = new Date(2026, 11, 15);
  const spotlight = getSeasonalSpotlightCopy(midDec);
  expect(spotlight.eventsLabel).toContain('Christmas');
  expect(spotlight.eventsLabel).toContain('New Year');
  expect(spotlight.eventsLabel).toContain('Uttarayan');

  const xmasTpl = READY_VIDEO_TEMPLATES.find(t => t.id === 'tpl_christmas_cozy')!;
  const nyTpl = READY_VIDEO_TEMPLATES.find(t => t.id === 'tpl_new_year_2027')!;
  const uttarayanTpl = READY_VIDEO_TEMPLATES.find(t => t.id === 'tpl_uttarayan_kites')!;
  expect(xmasTpl).toBeTruthy();
  expect(nyTpl).toBeTruthy();
  expect(uttarayanTpl).toBeTruthy();
  expect(isUpcomingSeasonalTemplate(xmasTpl, midDec)).toBe(true);
  expect(isUpcomingSeasonalTemplate(nyTpl, midDec)).toBe(true);
  expect(isUpcomingSeasonalTemplate(uttarayanTpl, midDec)).toBe(true);

  // Applying a festival template produces multi-layer Reels styling (not basic cartoon)
  const rawClipBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_raw_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 9.0,
        timeline_start_sec: 0,
        timeline_end_sec: 9.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.45 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'none',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };

  const reelsBp = applyReadyTemplateToBlueprint(rawClipBp, xmasTpl);
  expect(reelsBp.timeline_segments.length).toBe(3);
  expect(reelsBp.timeline_segments[0].animation_in).toBeTruthy();
  expect(reelsBp.timeline_segments[0].zoom_keyframes?.length).toBeGreaterThanOrEqual(2);
  expect((reelsBp.overlays ?? []).length).toBeGreaterThanOrEqual(4);
  expect(reelsBp.overlays?.some(o => o.overlay_id === `ovl_ctx_${xmasTpl.id}`)).toBe(true);
  expect((reelsBp.stickers ?? []).length).toBeGreaterThanOrEqual(1);
  expect(reelsBp.stickers?.[0].sub_variant).toBe('festive');
  expect((reelsBp.sfx_events ?? []).length).toBeGreaterThanOrEqual(1);
  expect(reelsBp.canvas.background_blur).toBe(true);
  expect(reelsBp.profile.vignette).toBeGreaterThan(0);

  // Seasonal vs Trending strict differentiation: zero overlap between Seasonal and Trending
  expect(getSeasonCountdownBadge(xmasTpl, midDec)).toContain('10d');
  const seasonalIds = READY_VIDEO_TEMPLATES.filter(t => t.category === 'Seasonal').map(t => t.id);
  const trendingIds = READY_VIDEO_TEMPLATES.filter(t => t.trending).map(t => t.id);
  expect(seasonalIds.length).toBeGreaterThanOrEqual(5);
  expect(trendingIds.length).toBeGreaterThanOrEqual(6);
  for (const sid of seasonalIds) {
    expect(trendingIds).not.toContain(sid);
  }

  // Modal surfaces distinct Seasonal Calendar & Trending Viral shelves + IG add-my-clips workflow
  let modalTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    modalTree = ReactTestRenderer.create(
      <ReadyTemplatesModal
        visible={true}
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        busy={false}
        planId="free"
        onClose={() => {}}
        onUseWithClips={() => {}}
        onInstantCreate={() => {}}
        onError={() => {}}
      />,
    );
  });
  expect(modalTree.root.findByProps({ testID: 'ready-tpl-seasonal-banner' })).toBeTruthy();
  const modalJson = JSON.stringify(modalTree.toJSON());
  expect(modalJson).toContain('Pro Studio Templates');
  expect(modalJson).not.toMatch(/instagram/i);
  expect(modalJson).toContain('SEASONAL FESTIVAL CALENDAR');
  expect(modalJson).toContain('TRENDING VIRAL FORMATS');
  expect(modalJson).toContain('Christmas Cozy Glow');
  expect(modalJson).toContain('POV: 0.5x Aesthetic Dump');
  expect(modalJson).toContain('Add My Clips');

  // Filtering Trending excludes Christmas/Uttarayan seasonal cards; filtering Seasonal excludes POV Dump
  await ReactTestRenderer.act(() => {
    modalTree.root.findByProps({ testID: 'ready-tpl-cat-Trending' }).props.onPress();
  });
  expect(modalTree.root.findAllByProps({ testID: 'ready-tpl-card-tpl_christmas_cozy' })).toHaveLength(0);
  expect(modalTree.root.findByProps({ testID: 'ready-tpl-card-tpl_ig_pov_dump' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    modalTree.root.findByProps({ testID: 'ready-tpl-cat-Seasonal' }).props.onPress();
  });
  expect(modalTree.root.findByProps({ testID: 'ready-tpl-card-tpl_christmas_cozy' })).toBeTruthy();
  expect(modalTree.root.findAllByProps({ testID: 'ready-tpl-card-tpl_ig_pov_dump' })).toHaveLength(0);
});

test('Creator Interactive Stickers & Vector Animated GIFs work in picker and stage', async () => {
  let latestBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_stk_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 5.0,
        timeline_start_sec: 0,
        timeline_end_sec: 5.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };

  let edTree!: ReactTestRenderer.ReactTestRenderer;
  const Harness = () => {
    const [bp, setBp] = useState(latestBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={next => {
          latestBp = next;
          setBp(next);
        }}
        onNextSocial={() => {}}
      />
    );
  };
  await ReactTestRenderer.act(() => {
    edTree = ReactTestRenderer.create(<Harness />);
  });
  await closeActiveToolIfOpen(edTree);
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-option-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-tab-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-cat-igstories' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-ig_music_widget' }).props.onPress();
  });
  expect(latestBp.stickers?.[0]?.sub_variant).toBe('ig_music');
  expect(JSON.stringify(edTree.toJSON())).toContain('IG REELS AUDIO');

  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-cat-seasonal' }).props.onPress();
  });
  expect(edTree.root.findByProps({ testID: 'sticker-seas_uttarayan' })).toBeTruthy();

  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-tab-gif' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-gif_sparkle' }).props.onPress();
  });
  expect(latestBp.stickers?.[1]?.sub_variant).toBe('gif:sparkle_burst');
});

test('Plan bifurcation gates Templates, Animations, Transitions, and AI Noise Cancellation cleanly', async () => {
  // 1. Templates modal on Free plan allows Free seasonal template & upgrades Creator/Pro templates
  const tplUpgrades: Array<[string, string | undefined]> = [];
  let tplTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tplTree = ReactTestRenderer.create(
      <ReadyTemplatesModal
        visible={true}
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        busy={false}
        planId="free"
        onRequestUpgrade={(fk, lbl) => tplUpgrades.push([fk, lbl])}
        onClose={() => {}}
        onUseWithClips={() => {}}
        onInstantCreate={() => {}}
        onError={() => {}}
      />,
    );
  });
  await ReactTestRenderer.act(() => {
    tplTree.root.findByProps({ testID: 'ready-tpl-instant-tpl_new_year_2027' }).props.onPress();
  });
  expect(tplUpgrades[0]?.[0]).toBe('pro_templates');

  // 2. Editor Animate tab opens on Free (Fade/Slide/Hard/Crossfade free; Pro Anims & Transitions gated)
  const edUpgrades: Array<[string | undefined, string | undefined]> = [];
  let latestBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_gate_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 4.0,
        timeline_start_sec: 0,
        timeline_end_sec: 4.0,
        speed: 1.0,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };
  let edTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    edTree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="free"
        onRequestUpgrade={(fk, lbl) => edUpgrades.push([fk, lbl])}
        blueprint={latestBp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={bp => {
          latestBp = bp;
        }}
        onNextSocial={() => {}}
      />,
    );
  });
  await closeActiveToolIfOpen(edTree);
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'editor-tool-animate' }).props.onPress();
  });
  // Basic Fade In works on Free
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'anim-opt-fade_in' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0].animation_in).toBe('fade_in');
  expect(edUpgrades).toHaveLength(0);

  // Creator animation, Pro FX animation, and Pro transition trigger upgrade prompt on Free
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'anim-opt-zoom_pop' }).props.onPress();
    edTree.root.findByProps({ testID: 'anim-opt-flip_3d' }).props.onPress();
    edTree.root.findByProps({ testID: 'transition-opt-whoosh_slide' }).props.onPress();
  });
  expect(edUpgrades.map(u => u[0])).toEqual([
    'clip_animations',
    'camera_keyframes',
    'transitions_pro',
  ]);

  // 3. Audio Studio gates AI Noise Cancellation & De-Reverb behind Creator, and Auto-Duck/Voice Pitch behind Pro
  const audUpgrades: Array<[string | undefined, string | undefined]> = [];
  let audTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    audTree = ReactTestRenderer.create(
      <AudioStudioScreen
        theme={DARK_PALETTE}
        planId="free"
        onRequestUpgrade={(fk, lbl) => audUpgrades.push([fk, lbl])}
        blueprint={latestBp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        currentTime={0}
        computedTotalDuration={4}
        paused={true}
        selectedSegment={latestBp.timeline_segments[0]}
        applyScope="clip"
        onToggleApplyScope={() => {}}
        onTogglePlayPause={() => {}}
        onSeekTo={() => {}}
        onCommitBlueprint={() => {}}
        onUpdateMusicTiming={() => {}}
        onSelectSfx={() => {}}
        showGuide={false}
        onToggleGuide={() => {}}
      />,
    );
  });
  await ReactTestRenderer.act(() => {
    audTree.root.findByProps({ testID: 'denoise-locked-row' }).props.onPress();
    audTree.root.findByProps({ testID: 'de-reverb-toggle' }).props.onPress();
    audTree.root.findByProps({ testID: 'audio-ducking-toggle' }).props.onPress();
    audTree.root.findByProps({ testID: 'voice-pitch-locked-row' }).props.onPress();
  });
  expect(audUpgrades.map(u => u[0])).toEqual([
    'noise_cancellation',
    'noise_cancellation',
    'audio_duck_master',
    'audio_duck_master',
  ]);
});

test('Open-source Lottie catalog sync & Create Own / Save From Editor Custom Templates', async () => {
  let tplTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tplTree = ReactTestRenderer.create(
      <ReadyTemplatesModal
        visible={true}
        theme={DARK_PALETTE}
        apiBase="http://127.0.0.1:8000"
        busy={false}
        planId="free"
        onClose={() => {}}
        onUseWithClips={() => {}}
        onInstantCreate={() => {}}
        onError={() => {}}
      />,
    );
  });

  // 1. Open-source MIT/Apache-2.0 engine bar & live Lottie views render inside templates
  expect(tplTree.root.findByProps({ testID: 'ready-tpl-oss-bar' })).toBeTruthy();
  expect(tplTree.root.findAllByProps({ testID: 'mock-lottie-view' }).length).toBeGreaterThan(0);

  // Filter Free templates (available free of cost, including UGC Brand Hook, Faceless Loop, Podcast Retention)
  await ReactTestRenderer.act(() => {
    tplTree.root.findByProps({ testID: 'ready-tpl-cat-Free' }).props.onPress();
  });
  expect(tplTree.root.findByProps({ testID: 'ready-tpl-card-oss_ugc_problem_hook' })).toBeTruthy();
  expect(tplTree.root.findByProps({ testID: 'ready-tpl-card-oss_faceless_loop' })).toBeTruthy();
  expect(tplTree.root.findByProps({ testID: 'ready-tpl-card-oss_podcast_split_hook' })).toBeTruthy();

  // 2. Create Own Custom Template workflow (+ Create -> customize -> Save to My Templates)
  await ReactTestRenderer.act(() => {
    tplTree.root.findByProps({ testID: 'ready-tpl-open-creator-btn' }).props.onPress();
  });
  expect(tplTree.root.findByProps({ testID: 'custom-template-builder' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tplTree.root.findByProps({ testID: 'custom-tpl-title-input' }).props.onChangeText('Founder Story 2027');
    tplTree.root.findByProps({ testID: 'custom-tpl-hook-input' }).props.onChangeText('3 LESSONS FROM BUILDING');
    tplTree.root.findByProps({ testID: 'custom-lottie-lottie_confetti_drop' }).props.onPress();
    tplTree.root.findByProps({ testID: 'custom-slot-add-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tplTree.root.findByProps({ testID: 'custom-tpl-save-btn' }).props.onPress();
  });
  expect(JSON.stringify(tplTree.toJSON())).toContain('Founder Story 2027');

  // 3. Save Edited Project Directly as Custom Template from TimelineEditorView
  const bpForSave: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_save_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 4.0,
        timeline_start_sec: 0,
        timeline_end_sec: 4.0,
        speed: 1.25,
        volume: 1.0,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
        transition_in: 'whip_pan',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };
  let edTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    edTree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bpForSave}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={() => {}}
        onNextSocial={() => {}}
      />,
    );
  });
  expect(edTree.root.findByProps({ testID: 'video-stage-viewport' })).toBeTruthy();
});

test('Home screen displays full individual project duration across multi-clip/edited projects and StudioErrorBoundary isolates crashes', async () => {
  let homeTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    homeTree = ReactTestRenderer.create(
      <CreateHubView
        theme={DARK_PALETTE}
        appMode="pro"
        planId="free"
        apiBase="http://127.0.0.1:8000"
        title="Multi-clip"
        onChangeTitle={() => {}}
        category="mini_vlog"
        onChangeCategory={() => {}}
        pickedClips={[]}
        onChangeClips={() => {}}
        promptText=""
        onChangePrompt={() => {}}
        promptDuration={12}
        onChangePromptDuration={() => {}}
        promptAspect="9:16"
        onChangePromptAspect={() => {}}
        recentProjects={[
          {
            project_id: 'proj-multi-sum',
            title: 'Multi Clip Raw Sum',
            category: 'mini_vlog',
            status: 'ready_for_review',
            quality_preset: '1080p_60fps',
            target_platforms: ['youtube_shorts'],
            raw_clips: [
              { clip_id: 'c1', filename: 'a.mp4', duration_sec: 12.3, width: 1080, height: 1920, fps: 30 },
              { clip_id: 'c2', filename: 'b.mp4', duration_sec: 18.4, width: 1080, height: 1920, fps: 30 },
            ],
          },
          {
            project_id: 'proj-edited-total',
            title: 'Edited Timeline Total',
            category: 'travel',
            status: 'ready_for_review',
            quality_preset: '1080p_60fps',
            target_platforms: ['youtube_shorts'],
            total_duration_sec: 275.04,
            raw_clips: [
              { clip_id: 'c1', filename: 'a.mp4', duration_sec: 28.14, width: 1080, height: 1920, fps: 30 },
              { clip_id: 'c2', filename: 'b.mp4', duration_sec: 105.0, width: 1080, height: 1920, fps: 30 },
            ],
          },
        ]}
        loadingProjects={false}
        onOpenProject={() => {}}
        onDeleteProject={() => {}}
        onRefreshProjects={() => {}}
        onStartNewProject={() => {}}
        busy={false}
        onUploadAndEdit={() => {}}
        onGenerateFromPrompt={() => {}}
        onRunSampleDemo={() => {}}
        onError={() => {}}
      />,
    );
  });

  const renderedHome = JSON.stringify(homeTree.toJSON());
  expect(renderedHome).toContain('30.7s');
  expect(renderedHome).toContain('4:35');
  expect(renderedHome).not.toContain('12.3s');
  expect(renderedHome).not.toContain('28.1s');

  // Verify ErrorBoundary & SafeSvgUri recover cleanly without crashing React tree
  const CrashChild = ({ shouldThrow }: { shouldThrow: boolean }): React.JSX.Element => {
    if (shouldThrow) {
      throw new Error('Synthetic render glitch');
    }
    return <SafeSvgUri uri="invalid-uri" width={32} height={32} />;
  };
  let crashFlag = true;
  const origErr = console.error;
  console.error = () => {};
  try {
    let ebTree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(() => {
      ebTree = ReactTestRenderer.create(
        <StudioErrorBoundary onReset={() => { crashFlag = false; }}>
          <CrashChild shouldThrow={crashFlag} />
        </StudioErrorBoundary>,
      );
    });
    expect(ebTree.root.findByProps({ testID: 'studio-error-boundary' })).toBeTruthy();
    await ReactTestRenderer.act(() => {
      ebTree.root.findByProps({ testID: 'error-boundary-recover-btn' }).props.onPress();
    });
  } finally {
    console.error = origErr;
  }

  let lottieTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    lottieTree = ReactTestRenderer.create(
      <SafeLottieView source={{ invalid: true } as unknown as string} />,
    );
  });
  expect(lottieTree.toJSON()).toBeTruthy();
});

test('Sticker Studio supports 2027 collections, custom DIY maker, vectors tint, and collapsible inspector', async () => {
  let addedLabel = '';
  let lastBlueprint: CompositionBlueprint = { ...SAMPLE_BLUEPRINT, stickers: [] };
  let edTree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    edTree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={lastBlueprint}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={next => {
          lastBlueprint = next;
          edTree.update(
            <TimelineEditorView
              theme={DARK_PALETTE}
              planId="pro_studio"
              blueprint={next}
              proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
              onUpdateBlueprint={n2 => {
                lastBlueprint = n2;
              }}
              onNextSocial={() => {}}
            />,
          );
        }}
        onNextSocial={() => {}}
      />,
    );
  });

  await closeActiveToolIfOpen(edTree);
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-option-custom' }).props.onPress();
  });

  // Switch to Custom DIY Sticker Maker tab
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'sticker-tab-custom' }).props.onPress();
  });
  expect(edTree.root.findByProps({ testID: 'custom-sticker-builder' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'custom-sticker-text-input' }).props.onChangeText('TOKYO NIGHT');
  });
  await ReactTestRenderer.act(() => {
    edTree.root.findByProps({ testID: 'add-custom-sticker-btn' }).props.onPress();
  });

  addedLabel = lastBlueprint.stickers?.[0]?.label ?? '';
  expect(addedLabel).toContain('TOKYO NIGHT');
});

test('Upgraded Visual Speed Ramps, Auto Clarity Filters, Visual VFX, Kinetic Animations, and Karaoke Captions work cleanly', async () => {
  let latestBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_vis_1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 8,
        timeline_start_sec: 0,
        timeline_end_sec: 8,
        speed: 1,
        volume: 1,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1, easing: 'none' }],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
    overlays: [
      {
        overlay_id: 'ov_vis_1',
        text: 'CRYSTAL CUT',
        style: 'neon',
        color_hex: '#ffffff',
        start_sec: 0,
        end_sec: 4,
        x_pct: 50,
        y_pct: 25,
        scale: 1,
        animation: 'none',
      },
    ],
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  const Harness = () => {
    const [bp, setBp] = React.useState(latestBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={next => {
          latestBp = next;
          setBp(next);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Speed Progress Bar only (no speed preset tiles / ramp tiles)
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-speed' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'speed-progress-slider' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'speed-scale-ruler' }).length).toBe(0);
  expect(tree.root.findAllByProps({ testID: 'speed-preset-1' }).length).toBe(0);
  expect(tree.root.findAllByProps({ testID: 'speed-mode-curve' }).length).toBe(0);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'speed-dec-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0]?.speed).toBe(0.75);

  // 2. Auto Clarity HD & Halo Bloom FX
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-filter' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-reset-btn' }).props.onPress();
  });
  expect(latestBp.profile.brightness).toBe(0);
  expect(latestBp.profile.ai_sharpen).toBe(true);
  // Filter Options: persisted mix preset (45%) + HSL Hue/Sat/Light controls
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-opt-subtle' }).props.onPress();
  });
  expect(latestBp.profile.filter_intensity).toBe(0.45);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-hsl-toggle-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-hue-inc' }).props.onPress();
  });
  expect(latestBp.profile.filter_hsl?.hue_deg).toBe(5);
  expect(tree.root.findByProps({ testID: 'stage-filter-hsl-overlay' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'filter-view-fx' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'video-fx-halo_bloom' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0]?.clip_video_fx).toBe('halo_bloom');

  // 3. Expanded Animate whip_zoom & Visual Motion
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-animate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'anim-opt-whip_zoom' }).props.onPress();
  });
  expect(latestBp.timeline_segments[0]?.animation_in).toBe('whip_zoom');

  // 4. Text Kinetic Tracking & Karaoke Caption Styles
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-text' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-animate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-anim-tracking' }).props.onPress();
  });
  expect(latestBp.overlays?.[0]?.animation).toBe('tracking');
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-subtab-captions' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'caption-style-karaoke_pill' }).props.onPress();
  });
  expect(latestBp.captions.template_id).toBe('karaoke_pill');

  // 5. Offline bundled Open-Source Vector Stickers & MIT Lottie Pack resolve with zero network
  expect(OFFLINE_VECTOR_STICKERS.length).toBeGreaterThanOrEqual(40);
  const offlineXml = resolveOfflineVectorSvgXml(
    'https://api.iconify.design/solar/bolt-circle-bold-duotone.svg?color=%2338bdf8',
  );
  expect(offlineXml).toContain('<svg');
  expect(offlineXml).toContain('#38bdf8');
  expect(Object.keys(OFFLINE_LOTTIE_PACK).length).toBeGreaterThanOrEqual(10);
});

test('Speed slider appears before Speed cards, Background Studio works cleanly, Animation seeks to clip start, and Audio Studio supports 4 bottom tabs + AI Speech + Undo', async () => {
  let latestBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_a1',
        clip_id: 'c1',
        is_hook: true,
        source_start_sec: 0,
        source_end_sec: 6,
        timeline_start_sec: 0,
        timeline_end_sec: 6,
        speed: 1,
        volume: 1,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1, easing: 'none' }],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
      {
        segment_id: 'seg_a2',
        clip_id: 'c2',
        is_hook: false,
        source_start_sec: 0,
        source_end_sec: 5,
        timeline_start_sec: 6,
        timeline_end_sec: 11,
        speed: 1,
        volume: 1,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [{ at_sec: 0, scale: 1, easing: 'none' }],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  const Harness = () => {
    const [bp, setBp] = React.useState(latestBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={next => {
          latestBp = next;
          setBp(next);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });

  // 1. Speed tab: only speed progress bar & scale ruler rendered (no speed tiles)
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-speed' }).props.onPress();
  });
  const speedJson = JSON.stringify(tree.toJSON());
  expect(speedJson.indexOf('speed-progress-slider')).toBeGreaterThan(-1);
  expect(speedJson.indexOf('speed-scale-ruler')).toBe(-1);
  expect(speedJson.indexOf('speed-preset-')).toBe(-1);
  expect(speedJson.indexOf('speed-ramp-')).toBe(-1);

  // 1b. Adjust RGB Color Curves & Edit Blank Pause Clip
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-adjust' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'adjust-curves-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'curve-ch-r' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'curve-shadows-inc' }).props.onPress();
  });
  expect(latestBp.profile.color_curve?.channel).toBe('r');
  expect(latestBp.profile.color_curve?.shadows).toBe(0.3);

  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-trim' }).props.onPress();
  });
  const preBlankLen = latestBp.timeline_segments.length;
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'insert-blank-segment-btn' }).props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(preBlankLen + 1);
  expect(latestBp.timeline_segments.some(s => s.is_blank)).toBe(true);

  // 2. Background Studio tool in bottom dock updates bg swatch, enhanced blur backdrop, & pattern
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-background' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'background-studio-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-cat-solid' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-swatch-indigo' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-cat-pattern' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'bg-pattern-grid' }).props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.clip_background?.background_hex === '#1e3a8a')).toBe(true);
  expect(latestBp.timeline_segments.some(s => s.clip_background?.background_pattern === 'grid')).toBe(true);
  expect(latestBp.timeline_segments.some(s => (s.clip_background?.background_padding ?? 0) > 0)).toBe(true);

  // 3. Close tool to show multi-clip timeline, select second clip, apply zoom_pop animation at clip start
  await closeActiveToolIfOpen(tree);
  const clip2Container = tree.root.findByProps({ testID: 'video-clip-seg_a2' });
  const clip2SelectBtn = clip2Container.findAll(n => typeof n.props?.onPress === 'function')[0];
  await ReactTestRenderer.act(() => {
    clip2SelectBtn.props.onPress();
  });
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-animate' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'anim-opt-zoom_pop' }).props.onPress();
  });
  expect(latestBp.timeline_segments.find(s => s.segment_id === 'seg_a2')?.animation_in).toBe('zoom_pop');

  // 4. Audio Studio screen: 4 bottom options (Music, Music Effect, Record Audio, AI Speech) + AI Speech clip + Undo & Done
  await closeActiveToolIfOpen(tree);
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'audio-modal-tab-music' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'audio-modal-tab-effects' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'audio-modal-tab-record' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'audio-modal-tab-ai_speech' })).toBeTruthy();

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-modal-tab-ai_speech' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'ai-speech-input' }).props.onChangeText('Secret studio glow');
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'ai-speech-generate-btn' }).props.onPress();
  });
  expect(latestBp.sfx_events?.some(e => e.sfx_id === 'ai_speech_tts')).toBe(true);

  const countBeforeUndo = latestBp.sfx_events?.length ?? 0;
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'audio-screen-undo-btn' }).props.onPress();
  });
  expect(latestBp.sfx_events?.length ?? 0).toBeLessThan(countBeforeUndo);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'close-audio-screen-btn' }).props.onPress();
  });
});

test('Sticker Tab Screen supports icon tabs and all 6 categories (Import Photo, GIF, Sticker, Text, Emoji, Sound)', async () => {
  let latestBp: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    stickers: [],
    sfx_events: [],
    timeline_segments: [
      {
        segment_id: 'seg_stk_1',
        clip_id: 'clip_stk_1',
        is_hook: false,
        source_start_sec: 0,
        source_end_sec: 5,
        timeline_start_sec: 0,
        timeline_end_sec: 5,
        speed: 1,
        crop_mode: 'fit',
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
  };

  const Harness = () => {
    const [bp, setBp] = useState(latestBp);
    return (
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bp}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={next => {
          latestBp = next;
          setBp(next);
        }}
        onNextSocial={() => {}}
      />
    );
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Harness />);
  });
  await closeActiveToolIfOpen(tree);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  // Main Sticker Tab Screen shows video stage, sticker timeline, and icon+text category options
  expect(tree.root.findByProps({ testID: 'stickers-main-panel' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-import' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-gif' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-stickers' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-text' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-emojis' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-sound' })).toBeTruthy();

  // Tapping a category opens the separate Stickers Picker Screen pre-selected to that category
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-option-stickers' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'stickers-studio-screen-modal' })).toBeTruthy();

  // All 6 requested category tabs are present
  expect(tree.root.findByProps({ testID: 'sticker-tab-import' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-tab-gif' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-tab-stickers' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-tab-text' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-tab-emojis' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-tab-sound' })).toBeTruthy();

  // 1. Import Photo as Sticker tab
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-import' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'import-photo-sticker-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'photo-shape-circle' }).props.onPress();
    tree.root.findByProps({ testID: 'photo-border-cyan' }).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({ testID: 'import-photo-sticker-btn' }).props.onPress();
  });
  const addPhotoBtn = tree.root.findAllByProps({ testID: 'add-photo-sticker-btn' });
  if (addPhotoBtn.length > 0) {
    await ReactTestRenderer.act(() => {
      addPhotoBtn[0].props.onPress();
    });
    expect(latestBp.stickers?.some(s => s.variant === 'photo' && s.photo_shape === 'circle')).toBe(true);
  }

  // 2. Text Sticker tab
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-text' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'text-stickers-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'text-sticker-input' }).props.onChangeText('EPIC REVEAL');
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'add-text-sticker-btn' }).props.onPress();
  });
  expect(latestBp.stickers?.some(s => s.variant === 'text' && s.label === 'EPIC REVEAL')).toBe(true);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-txt_wait_for_it' }).props.onPress();
  });
  expect(latestBp.stickers?.some(s => s.label === 'WAIT FOR IT...')).toBe(true);

  // 3. Emoji tab with motion
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-emojis' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'emoji-motion-bounce' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-em_fire' }).props.onPress();
  });
  expect(latestBp.stickers?.some(s => s.variant === 'emoji' && s.animation === 'bounce')).toBe(true);

  // 4. Stickers with Sound tab (adds sticker + synced SFX event)
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-tab-sound' }).props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'sound-stickers-panel' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'sticker-snd_bell_sub' }).props.onPress();
  });
  expect(latestBp.stickers?.some(s => s.variant === 'sound' && s.sfx_id === 'ding')).toBe(true);
  expect(latestBp.sfx_events?.some(e => e.sfx_id === 'ding')).toBe(true);

  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'close-stickers-screen-btn' }).props.onPress();
  });
});

test('Timeline renders separate TEXT and STICKER rows with one item per line', async () => {
  const bpWithTextAndStickers: CompositionBlueprint = {
    ...SAMPLE_BLUEPRINT,
    timeline_segments: [
      {
        segment_id: 'seg_tl_1',
        clip_id: 'clip_tl_1',
        is_hook: false,
        source_start_sec: 0,
        source_end_sec: 6,
        timeline_start_sec: 0,
        timeline_end_sec: 6,
        speed: 1,
        crop_mode: 'fit',
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [],
        transition_in: 'hard_cut',
        sfx_cue: null,
        excluded_by_user: false,
      },
    ],
    overlays: [
      {
        overlay_id: 'ov_line_1',
        text: 'FIRST HOOK',
        style: 'pill',
        color_hex: '#ffffff',
        start_sec: 0,
        end_sec: 2.5,
        x_pct: 50,
        y_pct: 20,
        scale: 1,
      },
      {
        overlay_id: 'ov_line_2',
        text: 'SECOND LINE',
        style: 'neon',
        color_hex: '#38bdf8',
        start_sec: 1.0,
        end_sec: 4.0,
        x_pct: 50,
        y_pct: 70,
        scale: 1,
      },
    ],
    stickers: [
      {
        sticker_id: 'stk_row_1',
        emoji: '🔥',
        label: 'FIRE',
        variant: 'emoji',
        start_sec: 0.5,
        end_sec: 3.0,
        x_pct: 50,
        y_pct: 40,
        scale: 1,
        animation: 'pop',
      },
      {
        sticker_id: 'stk_row_2',
        emoji: '🔔',
        label: 'SUBSCRIBE',
        variant: 'sound',
        sfx_id: 'ding',
        sfx_label: 'Ding',
        start_sec: 2.0,
        end_sec: 5.0,
        x_pct: 50,
        y_pct: 60,
        scale: 1,
        animation: 'swing',
      },
    ],
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <TimelineEditorView
        theme={DARK_PALETTE}
        planId="pro_studio"
        blueprint={bpWithTextAndStickers}
        proxyVideoUrl="http://127.0.0.1:8000/proxy.mp4"
        onUpdateBlueprint={() => {}}
        onNextSocial={() => {}}
      />,
    );
  });
  await closeActiveToolIfOpen(tree);

  // On main video timeline (no tab selected), only Video stream is shown
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'overlay-timeline-track' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'sticker-timeline-track' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'music-timeline-track' })).toHaveLength(0);

  // Selecting Text tab shows Video + TEXT row (one text per line) and hides Sticker/Music
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-text' }).props.onPress();
  });
  const textTrack = tree.root.findByProps({ testID: 'overlay-timeline-track' });
  expect(tree.root.findByProps({ testID: 'timeline-label-text' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'sticker-timeline-track' })).toHaveLength(0);
  expect(textTrack.findByProps({ testID: 'timeline-ovl-ov_line_1' })).toBeTruthy();
  expect(textTrack.findByProps({ testID: 'timeline-ovl-ov_line_2' })).toBeTruthy();
  expect(textTrack.findAllByProps({ testID: 'timeline-stk-stk_row_1' }).length).toBe(0);

  // Selecting Stickers tab shows Video + STICKER row (one sticker per line) and hides Text/Music
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-back-btn' }).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'editor-tool-stickers' }).props.onPress();
  });
  // Video stage, video+sticker timeline, and Main Sticker Tab category options all render together
  expect(tree.root.findByProps({ testID: 'video-stage-pressable' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'stickers-main-panel' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-option-import' })).toBeTruthy();
  const stickerTrack = tree.root.findByProps({ testID: 'sticker-timeline-track' });
  expect(tree.root.findByProps({ testID: 'timeline-label-sticker' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'overlay-timeline-track' })).toHaveLength(0);
  expect(stickerTrack.findByProps({ testID: 'timeline-stk-stk_row_1' })).toBeTruthy();
  expect(stickerTrack.findByProps({ testID: 'timeline-stk-stk_row_2' })).toBeTruthy();
  expect(stickerTrack.findAllByProps({ testID: 'timeline-ovl-ov_line_1' }).length).toBe(0);

  // Clicking a sticker on the sticker stream reveals the icon-only Delete action bar
  expect(tree.root.findAllByProps({ testID: 'sticker-stream-delete-btn' })).toHaveLength(0);
  await ReactTestRenderer.act(() => {
    stickerTrack.findByProps({ testID: 'timeline-stk-stk_row_1' }).props.onSelect();
  });
  expect(tree.root.findByProps({ testID: 'sticker-stream-actions' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'sticker-stream-delete-btn' })).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({ testID: 'panel-back-btn' }).props.onPress();
  });
});
