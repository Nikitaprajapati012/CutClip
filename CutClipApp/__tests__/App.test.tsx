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
    // Editor & Export tabs MUST NOT appear until a project is open!
    const homeJson = JSON.stringify(tree.toJSON());
    expect(homeJson).toContain('CUTFIT');
    expect(homeJson).toContain('Existing Projects');
    expect(homeJson).toContain('New Project');
    expect(homeJson).toContain('Trending Pro Studio Templates');
    expect(homeJson).not.toContain('Raw Footage');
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

    // Tapping a Studio Template pre-fills prompt & opens AI 3D drawer
    const chefTpl = tree.root.findByProps({ testID: 'studio-tpl-viral_chef' });
    await ReactTestRenderer.act(() => {
      chefTpl.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('AI Character Video (3D)');

    const newProjBtn = tree.root.findByProps({ testID: 'new-project-btn' });
    const { launchImageLibrary } = require('react-native-image-picker');
    await ReactTestRenderer.act(() => {
      newProjBtn.props.onPress();
    });
    expect(launchImageLibrary).toHaveBeenCalled();

    // Switching to AI mode opens 3D AI Character generator automatically
    const aiModeBtn = tree.root.findByProps({ testID: 'app-mode-ai' });
    await ReactTestRenderer.act(() => {
      aiModeBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('AI Character Video (3D)');

    const collapsePromptBtn = tree.root.findByProps({ testID: 'collapse-ai-prompt-btn' });
    await ReactTestRenderer.act(() => {
      collapsePromptBtn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).not.toContain('AI Character Video (3D)');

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

  // Copy & Paste clip
  const copyBtn = tree.root.findByProps({ testID: 'copy-segment-btn' });
  const pasteBtn = tree.root.findByProps({ testID: 'paste-segment-btn' });
  await ReactTestRenderer.act(() => {
    copyBtn.props.onPress();
  });
  await ReactTestRenderer.act(() => {
    pasteBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.length).toBe(3);

  // Speed up to 2.5x and 20x cleanly via numeric tags only (no text stepper buttons)
  const speedTab = tree.root.findByProps({ testID: 'editor-tool-speed' });
  await ReactTestRenderer.act(() => {
    speedTab.props.onPress();
  });
  const speedJson = JSON.stringify(tree.toJSON());
  expect(speedJson).not.toContain('Speed Curves');
  expect(speedJson).not.toContain('-1x Slower');
  const speed25Btn = tree.root.findByProps({ testID: 'speed-opt-2.5' });
  await ReactTestRenderer.act(() => {
    speed25Btn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.speed === 2.5)).toBe(true);
  const speed20Btn = tree.root.findByProps({ testID: 'speed-opt-20' });
  await ReactTestRenderer.act(() => {
    speed20Btn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.speed === 20)).toBe(true);

  // Animate expanded 32 FX & live effect
  const animateTab = tree.root.findByProps({ testID: 'editor-tool-animate' });
  await ReactTestRenderer.act(() => {
    animateTab.props.onPress();
  });
  const animBtn = tree.root.findByProps({ testID: 'anim-opt-pendulum' });
  await ReactTestRenderer.act(() => {
    animBtn.props.onPress();
  });
  expect(latestBp.timeline_segments.some(s => s.animation_in === 'pendulum')).toBe(true);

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
  expect(tree.root.findByProps({ testID: 'remove-ovl-chip-' + addedOvlId })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `ovl-resize-right-${addedOvlId}` })).toBeTruthy();

  // Video stage itself handles Play/Pause on press; dedicated transport/scrubber panels removed
  const videoStage = tree.root.findByProps({ testID: 'video-stage-pressable' });
  expect(videoStage).toBeTruthy();
  await ReactTestRenderer.act(() => {
    videoStage.props.onPress();
  });
  expect(
    tree.root.findAll(n => n.props && (n.props.name === 'rewind' || n.props.name === 'forward' || n.props.name === 'prev' || n.props.name === 'next')),
  ).toHaveLength(0);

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
  expect(JSON.stringify(tree.toJSON())).toContain('Font Family Preview');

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

  // 3-Tab Stickers Studio (Emojis | Stickers | GIF)
  const stickersTab = tree.root.findByProps({ testID: 'editor-tool-stickers' });
  await ReactTestRenderer.act(() => {
    stickersTab.props.onPress();
  });
  const emojiSticker = tree.root.findByProps({ testID: 'sticker-em_fire' });
  await ReactTestRenderer.act(() => {
    emojiSticker.props.onPress();
  });
  const stickersSubTab = tree.root.findByProps({ testID: 'sticker-tab-stickers' });
  await ReactTestRenderer.act(() => {
    stickersSubTab.props.onPress();
  });
  const subSticker = tree.root.findByProps({ testID: 'sticker-subscribe' });
  await ReactTestRenderer.act(() => {
    subSticker.props.onPress();
  });
  const gifSubTab = tree.root.findByProps({ testID: 'sticker-tab-gif' });
  await ReactTestRenderer.act(() => {
    gifSubTab.props.onPress();
  });
  const gifSticker = tree.root.findByProps({ testID: 'sticker-gif_live_pulse' });
  await ReactTestRenderer.act(() => {
    gifSticker.props.onPress();
  });
  expect((latestBp.stickers ?? []).length).toBe(3);
  expect(latestBp.stickers?.[0].variant).toBe('emoji');
  expect(latestBp.stickers?.[1].variant).toBe('cta');
  expect(latestBp.stickers?.[2].variant).toBe('gif');
  const firstStkId = latestBp.stickers?.[0].sticker_id;
  expect(tree.root.findByProps({ testID: `timeline-stk-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-left-${firstStkId}` })).toBeTruthy();
  expect(tree.root.findByProps({ testID: `stk-resize-right-${firstStkId}` })).toBeTruthy();

  // Expanded 36-Filter LUT library
  const filterTab = tree.root.findByProps({ testID: 'editor-tool-filter' });
  await ReactTestRenderer.act(() => {
    filterTab.props.onPress();
  });
  const filterJson = JSON.stringify(tree.toJSON());
  expect(filterJson).toContain('Color Grade Filters');
  const leicaFilter = tree.root.findByProps({ testID: 'filter-thumb-leica_mono.cube' });
  await ReactTestRenderer.act(() => {
    leicaFilter.props.onPress();
  });
  expect(latestBp.profile.color_lut).toBe('leica_mono.cube');

  // Expanded 24-track Music & SFX panel + Resizable/Draggable Music Stream timing
  const audioTab = tree.root.findByProps({ testID: 'editor-tool-audio' });
  await ReactTestRenderer.act(() => {
    audioTab.props.onPress();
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
  expect((latestBp.audio_mix.bg_music.end_sec ?? 99)).toBeLessThan(12);

  // Pro Color Adjust tool (Brightness, Contrast, Saturation, Warmth, Vignette)
  const adjustTab = tree.root.findByProps({ testID: 'editor-tool-adjust' });
  await ReactTestRenderer.act(() => {
    adjustTab.props.onPress();
  });
  const warmthInc = tree.root.findByProps({ testID: 'adj-warmth-inc' });
  await ReactTestRenderer.act(() => {
    warmthInc.props.onPress();
  });
  expect(latestBp.profile.warmth).toBeGreaterThan(0);

  // Toggle active tool off to keep Parallel Multi-Stream Timeline cleanly visible
  await ReactTestRenderer.act(() => {
    adjustTab.props.onPress();
  });
  expect(tree.root.findByProps({ testID: 'parallel-timeline-studio' })).toBeTruthy();

  // Interactive Before/After compare & scrubber bar exist
  const compareBtn = tree.root.findByProps({ testID: 'compare-original-btn' });
  await ReactTestRenderer.act(() => {
    compareBtn.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('RAW');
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
  const saved = await saveVideoToCutFitGallery('http://127.0.0.1:8000/out.mp4', 'CutFit_out.mp4');
  expect(saved.displayPath).toContain('CutFit/CutFit_out.mp4');
});

test('PlatformBifurcationCard renders YouTube, Instagram, and Facebook tabs', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <PlatformBifurcationCard
        theme={DARK_PALETTE}
        blueprint={SAMPLE_BLUEPRINT}
        onUpdateBlueprint={() => {}}
      />,
    );
  });

  expect(JSON.stringify(tree.toJSON())).toContain('Stop Making This Pasta Mistake');

  const igTab = tree.root.findByProps({ testID: 'platform-tab-instagram' });
  await ReactTestRenderer.act(() => {
    igTab.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('#pastahacks');

  const fbTab = tree.root.findByProps({ testID: 'platform-tab-facebook' });
  await ReactTestRenderer.act(() => {
    fbTab.props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('Silent-First Mode');
});
