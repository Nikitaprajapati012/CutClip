/**
 * @format
 */

import React, { useState } from 'react';
import { Platform } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { ExportSettingsView } from '../src/components/ExportSettingsView';
import { PlatformBifurcationCard } from '../src/components/PlatformBifurcationCard';
import { ProjectStudioScreen } from '../src/components/ProjectStudioScreen';
import { TimelineEditorView } from '../src/components/TimelineEditorView';
import { getDefaultApiBase } from '../src/services/api';
import { saveVideoToCutFitGallery } from '../src/services/storage';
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

    // Switch app theme to Warm Tungsten, then return to Home
    const goldThemeCard = tree.root.findByProps({ testID: 'theme-card-gold_prestige' });
    await ReactTestRenderer.act(() => {
      goldThemeCard.props.onPress();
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
    expect(JSON.stringify(tree.toJSON())).toContain('AI Character Video (3D)');
    expect(tree.root.findByProps({ testID: 'free-ai-engine-badge' })).toBeTruthy();

    const newProjBtn = tree.root.findByProps({ testID: 'new-project-btn' });
    const { launchImageLibrary } = require('react-native-image-picker');
    await ReactTestRenderer.act(() => {
      newProjBtn.props.onPress();
    });
    expect(launchImageLibrary).toHaveBeenCalled();

    // Switching to AI mode opens 3D AI Character generator + Character & Story Templates automatically
    const aiModeBtn = tree.root.findByProps({ testID: 'app-mode-ai' });
    await ReactTestRenderer.act(() => {
      aiModeBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('AI Character Video (3D)');
    expect(tree.root.findByProps({ testID: 'ai-character-templates-strip' })).toBeTruthy();
    const techCharTpl = tree.root.findByProps({ testID: 'ai-char-tpl-tech_host' });
    await ReactTestRenderer.act(() => {
      techCharTpl.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'prompt-video-input' }).props.value).toContain('open-source AI pipeline');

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

    const quickModeBtn = tree.root.findByProps({ testID: 'app-mode-quick' });
    await ReactTestRenderer.act(() => {
      quickModeBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('Quick Cut Studio');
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

  // InShot-style Parallel Multi-Stream Timeline renders Video, Text, and Music together (no separate Tracks drawer/button)
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'parallel-timeline-scroll' }).props.scrollEnabled).toBe(true);
  expect(tree.root.findByProps({ testID: 'horizontal-video-stream' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'overlay-timeline-track' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-timeline-track' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'clip-resize-left-seg_001' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'clip-resize-right-seg_001' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-resize-left' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'music-resize-right' })).toBeTruthy();
  expect(tree.root.findAllByProps({ testID: 'toggle-tracks-btn' })).toHaveLength(0);

  // Progress bar panel below video view removed; scrub via parallel time ruler & tap video for play/pause
  expect(tree.root.findAllByProps({ testID: 'stage-scrubber-bar' })).toHaveLength(0);
  expect(tree.root.findByProps({ testID: 'parallel-time-ruler' })).toBeTruthy();

  // Open Edit drawer while Parallel Video / Text / Music streams stay synced above (icon-first Clip Edit, zero label clutter)
  const trimTab = tree.root.findByProps({ testID: 'editor-tool-trim' });
  await ReactTestRenderer.act(() => {
    trimTab.props.onPress();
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

  // Copy & Paste clip
  const copyBtn = tree.root.findByProps({ testID: 'copy-segment-btn' });
  const pasteBtn = tree.root.findByProps({ testID: 'paste-segment-btn' });
  await ReactTestRenderer.act(() => {
    copyBtn.props.onPress();
  });
  await ReactTestRenderer.act(() => {
    pasteBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(5);

  // Speed uses interactive progress bar slider instead of speed label chips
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
  const speedResetBtn = tree.root.findByProps({ testID: 'speed-reset-btn' });
  await ReactTestRenderer.act(() => {
    speedResetBtn.props.onPress();
  });
  expect(latestBp.timeline_segments[latestBp.timeline_segments.length - 1]?.speed).toBe(1);
  const speedApplyAllBtn = tree.root.findByProps({ testID: 'speed-apply-all-btn' });
  await ReactTestRenderer.act(() => {
    speedApplyAllBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.every(s => s.speed === 1)).toBe(true);

  // InShot-style Canvas & Background tool
  const canvasTab = tree.root.findByProps({ testID: 'editor-tool-canvas' });
  await ReactTestRenderer.act(() => {
    canvasTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'canvas-studio-panel' })).toBeTruthy();
  const ratio169Btn = tree.root.findByProps({ testID: 'canvas-ratio-16:9' });
  await ReactTestRenderer.act(() => {
    ratio169Btn.props.onPress();
  });
  expect(latestBp.canvas.aspect_ratio).toBe('16:9');
  const canvasBgIndigo = tree.root.findByProps({ testID: 'canvas-bg-indigo' });
  await ReactTestRenderer.act(() => {
    canvasBgIndigo.props.onPress();
  });
  expect(latestBp.canvas.background_hex).toBe('#1e1b4b');
  const canvasBgAurora = tree.root.findByProps({ testID: 'canvas-bg-aurora' });
  await ReactTestRenderer.act(() => {
    canvasBgAurora.props.onPress();
  });
  expect(latestBp.canvas.background_gradient).toEqual(['#0ea5e9', '#8b5cf6']);
  expect(tree.root.findByProps({ testID: 'stage-bg-gradient' })).toBeTruthy();
  const canvasFramePolaroid = tree.root.findByProps({ testID: 'canvas-frame-polaroid' });
  await ReactTestRenderer.act(() => {
    canvasFramePolaroid.props.onPress();
  });
  expect(latestBp.canvas.frame_style).toBe('polaroid');
  const bgGridBtn = tree.root.findByProps({ testID: 'canvas-pattern-grid' });
  await ReactTestRenderer.act(() => {
    bgGridBtn.props.onPress();
  });
  expect(latestBp.canvas.background_pattern).toBe('grid');
  expect(tree.root.findByProps({ testID: 'stage-bg-pattern-grid' })).toBeTruthy();
  const bgPaddingInc = tree.root.findByProps({ testID: 'canvas-padding-inc' });
  await ReactTestRenderer.act(() => {
    bgPaddingInc.props.onPress();
  });
  expect(latestBp.canvas.background_padding).toBeGreaterThan(0);

  // Animate expanded 32 FX & live effect + visual transition card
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
  expect(styleJson).toContain('Font Family Preview');
  expect(styleJson).toContain('Neon Glow');
  expect(styleJson).toContain('Comic Pop');
  expect(styleJson).toContain('Gold Luxe');

  const captionsSubTab = tree.root.findByProps({ testID: 'text-subtab-captions' });
  await ReactTestRenderer.act(() => {
    captionsSubTab.props.onPress();
  });
  const capVisBtn = tree.root.findByProps({ testID: 'captions-visibility-btn' });
  await ReactTestRenderer.act(() => {
    capVisBtn.props.onPress();
  });
  expect(latestBp.captions.enabled).toBe(false);
  const capTopBtn = tree.root.findByProps({ testID: 'captions-pos-top' });
  await ReactTestRenderer.act(() => {
    capTopBtn.props.onPress();
  });
  expect(latestBp.captions.position_y_pct).toBe(22);

  // Interactive visual Crop frame in video view + Zoom progress bar slider (no label clutter)
  const transformTab = tree.root.findByProps({ testID: 'editor-tool-transform' });
  await ReactTestRenderer.act(() => {
    transformTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'crop-reticle-overlay' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'crop-corner-handle' })).toBeTruthy();
  expect(tree.root.findByProps({ testID: 'crop-zoom-slider' })).toBeTruthy();
  const cropJson = JSON.stringify(tree.toJSON());
  expect(cropJson).not.toContain('Crop Frame Anchor');
  expect(cropJson).not.toContain('Crop Frame Zoom Scale');
  const cropZoomInc = tree.root.findByProps({ testID: 'crop-zoom-inc' });
  const prevZoomScale = latestBp.timeline_segments[0]?.zoom_keyframes?.[0]?.scale ?? 1;
  await ReactTestRenderer.act(() => {
    cropZoomInc.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.zoom_keyframes?.[0]?.scale ?? 1) > prevZoomScale)).toBe(true);
  const cropMinBtn = tree.root.findByProps({ testID: 'crop-minimize-btn' });
  const cropMaxBtn = tree.root.findByProps({ testID: 'crop-maximize-btn' });
  await ReactTestRenderer.act(() => {
    cropMinBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.zoom_keyframes?.[0]?.scale ?? 1) > 1.3)).toBe(true);
  await ReactTestRenderer.act(() => {
    cropMaxBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.zoom_keyframes?.[0]?.scale ?? 1) === 1.0)).toBe(true);
  const cropModeBtn = tree.root.findByProps({ testID: 'crop-mode-1:1' });
  await ReactTestRenderer.act(() => {
    cropModeBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.crop_mode === '1:1')).toBe(true);
  const rotateBtn = tree.root.findByProps({ testID: 'rotate-cw-btn' });
  await ReactTestRenderer.act(() => {
    rotateBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.rotation_deg === 90)).toBe(true);

  // 3-Tab Stickers Studio (Emojis | Stickers | GIF) + Live Search
  const stickersTab = tree.root.findByProps({ testID: 'editor-tool-stickers' });
  await ReactTestRenderer.act(() => {
    stickersTab.props.onPress();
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

  // Stage Play/Pause header pill works cleanly while editing
  const stagePlayPauseBtn = tree.root.findByProps({ testID: 'stage-play-pause-btn' });
  await ReactTestRenderer.act(() => {
    stagePlayPauseBtn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(true);
  await ReactTestRenderer.act(() => {
    stagePlayPauseBtn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'mock-video-player' }).props.paused).toBe(false);
  const firstStkId = latestBp.stickers?.[0].sticker_id;
  expect(tree.root.findByProps({ testID: `stage-stk-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `timeline-stk-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-left-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-right-${firstStkId}` })).toBeTruthy();

  // Merged Filters & Effects + Per-Clip vs Apply All
  expect(tree.root.findAllByProps({ testID: 'editor-tool-effects' })).toHaveLength(0);
  const filterTab = tree.root.findByProps({ testID: 'editor-tool-filter' });
  await ReactTestRenderer.act(() => {
    filterTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'filter-strength-slider' })).toBeTruthy();
  const filterJson = JSON.stringify(tree.toJSON());
  expect(filterJson).toContain('Filters &');
  const scopeClipBtn = tree.root.findByProps({ testID: 'filter-scope-clip' });
  await ReactTestRenderer.act(() => {
    scopeClipBtn.props.onPress();
  });
  const leicaFilter = tree.root.findByProps({ testID: 'filter-thumb-leica_mono.cube' });
  await ReactTestRenderer.act(() => {
    leicaFilter.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.clip_filter === 'leica_mono.cube')).toBe(true);
  const filterApplyAllBtn = tree.root.findByProps({ testID: 'filter-apply-all-btn' });
  await ReactTestRenderer.act(() => {
    filterApplyAllBtn.props.onPress();
  });
  expect(latestBp.profile.color_lut).toBe('leica_mono.cube');
  expect(latestBp.timeline_segments.every(s => s.clip_filter === 'leica_mono.cube')).toBe(true);

  const scopeAllBtn = tree.root.findByProps({ testID: 'filter-scope-all' });
  await ReactTestRenderer.act(() => {
    scopeAllBtn.props.onPress();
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
  expect(tree.root.findByProps({ testID: 'stage-beat-visualizer' })).toBeTruthy();
  const songBtn = tree.root.findByProps({ testID: 'song-item-lofi_vinyl_08' });
  await ReactTestRenderer.act(() => {
    songBtn.props.onPress();
  });
  expect(latestBp.audio_mix.bg_music.track_title).toBe('Warm Cassette');
  const musicOutDec = tree.root.findByProps({ testID: 'music-out-dec' });
  await ReactTestRenderer.act(() => {
    musicOutDec.props.onPress();
  });
  expect((latestBp.audio_mix.bg_music.end_sec ?? 99)).toBeLessThan(12);
  const voiceFxChipmunk = tree.root.findByProps({ testID: 'voice-fx-chipmunk' });
  await ReactTestRenderer.act(() => {
    voiceFxChipmunk.props.onPress();
  });
  expect(latestBp.audio_mix.vocal_chain.voice_fx).toBe('chipmunk');

  // Pro Color Adjust tool (Brightness, Contrast, Saturation, Warmth, Vignette, Highlights, Matte Fade)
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
  const maskFeatherInc = tree.root.findByProps({ testID: 'mask-feather-inc' });
  await ReactTestRenderer.act(() => {
    maskFeatherInc.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.mask_feather ?? 0) > 0)).toBe(true);
  const maskInvertBtn = tree.root.findByProps({ testID: 'mask-invert-btn' });
  await ReactTestRenderer.act(() => {
    maskInvertBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.mask_invert === true)).toBe(true);
  const opacityDec = tree.root.findByProps({ testID: 'clip-opacity-dec' });
  await ReactTestRenderer.act(() => {
    opacityDec.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.opacity ?? 1) < 1)).toBe(true);

  // Enhanced PIP Cutout Studio (presets, diamond/pill shape, flip H, border width, parallel track, duplicate, opacity, rotate)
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
  const pipPillShape = tree.root.findByProps({ testID: 'pip-shape-pill' });
  await ReactTestRenderer.act(() => {
    pipPillShape.props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].shape).toBe('pill');
  const pipFlipHBtn = tree.root.findByProps({ testID: 'pip-flip-h-btn' });
  await ReactTestRenderer.act(() => {
    pipFlipHBtn.props.onPress();
  });
  expect(latestBp.pip_overlays?.[0].flip_h).toBe(true);
  const pipAlphaDec = tree.root.findByProps({ testID: 'pip-opacity-dec' });
  await ReactTestRenderer.act(() => {
    pipAlphaDec.props.onPress();
  });
  expect((latestBp.pip_overlays?.[0].opacity ?? 1) < 1).toBe(true);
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
  const rotateTab = tree.root.findByProps({ testID: 'editor-tool-rotate' });
  await ReactTestRenderer.act(() => {
    rotateTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'rotate-studio-panel' })).toBeTruthy();
  const rotToolCw = tree.root.findByProps({ testID: 'rotate-tool-cw-btn' });
  await ReactTestRenderer.act(() => {
    rotToolCw.props.onPress();
  });
  const rotAngleInc = tree.root.findByProps({ testID: 'rotate-angle-inc' });
  await ReactTestRenderer.act(() => {
    rotAngleInc.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => (s.fine_rotate_deg ?? 0) > 0)).toBe(true);
  const rotApplyAll = tree.root.findByProps({ testID: 'rotate-apply-all-btn' });
  await ReactTestRenderer.act(() => {
    rotApplyAll.props.onPress();
  });
  expect(latestBp.timeline_segments.every(s => (s.fine_rotate_deg ?? 0) > 0)).toBe(true);

  // Clip Fade & Slip Window inside Edit tool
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

  // Toggle active tool off to keep Parallel Multi-Stream Timeline cleanly visible
  await ReactTestRenderer.act(() => {
    trimReopenTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // Interactive Before/After compare, Fullscreen preview toggle & scrubber ruler exist
  const compareBtn = tree.root.findByProps({ testID: 'compare-original-btn' });
  await ReactTestRenderer.act(() => {
    compareBtn.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('RAW');
  expect(tree.root.findByProps({ testID: 'parallel-time-ruler' })).toBeTruthy();

  const fullscreenBtn = tree.root.findByProps({ testID: 'stage-fullscreen-btn' });
  await ReactTestRenderer.act(() => {
    fullscreenBtn.props.onPress();
  });
  expect(tree.root.findAllByProps({ testID: 'parallel-timeline-studio' })).toHaveLength(0);
  await ReactTestRenderer.act(() => {
    fullscreenBtn.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();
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

test('PlatformBifurcationCard renders YouTube, Instagram, and Facebook tabs', async () => {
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
