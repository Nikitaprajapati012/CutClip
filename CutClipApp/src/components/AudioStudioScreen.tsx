import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Video from 'react-native-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  hasPlanAccess,
  type PlanFeatureKey,
  type PlanTierId,
} from '../data/plans';
import {
  AUDIO_MIX_PRESETS,
  SFX_OPTIONS,
  SONG_LIBRARY,
  VOICE_EQ_PRESETS,
  VOICE_FX_OPTIONS,
  type SfxCategory,
  type SongCategory,
} from '../data/presets';
import {
  generateAiSpeechAudio,
  getClipFrameUrl,
  getLibraryAudioUrl,
  getSfxAudioUrl,
  resolveAudioMediaUrl,
  uploadProjectAudio,
} from '../services/api';
import {
  pickLocalAudioFile,
  playAuditionSound,
  readMicAmplitude,
  setAuditionVolume,
  startMicRecording,
  stopAuditionSound,
  stopMicRecording,
  subscribeAuditionEnded,
} from '../services/audioBridge';
import { CARD_ELEVATION, RADII, type ThemePalette } from '../theme/tokens';
import type {
  CompositionBlueprint,
  LocalAudioTrack,
  SfxEvent,
  TimelineSegment,
} from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';
import { StudioProgressSlider } from './StudioProgressSlider';

export type AudioScreenTab = 'mixer' | 'music' | 'effects' | 'record' | 'ai_speech' | 'voice';
type BpmFilter = 'all' | 'chill' | 'groove' | 'hype';

export interface AudioStudioScreenProps {
  theme: ThemePalette;
  apiBase?: string;
  projectId?: string;
  blueprint: CompositionBlueprint;
  proxyVideoUrl: string;
  videoSegments?: TimelineSegment[];
  currentTime: number;
  computedTotalDuration: number;
  paused: boolean;
  selectedSegment?: TimelineSegment;
  applyScope: 'clip' | 'all';
  canUndo?: boolean;
  onUndo?: () => void;
  onCloseStudio?: () => void;
  onToggleApplyScope: () => void;
  onTogglePlayPause: () => void;
  onSeekTo: (sec: number) => void;
  onCommitBlueprint: (updated: CompositionBlueprint) => void;
  onUpdateMusicTiming: (startSec: number, endSec: number) => void;
  onSelectSfx: (sfx: { id: string | null; label: string }) => void;
  showGuide: boolean;
  onToggleGuide: () => void;
  openModalRequest?: { tab: AudioScreenTab; seq: number } | null;
  planId?: PlanTierId;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
}

const GENRE_ACCENTS: Record<string, string> = {
  'Lo-Fi': '#6366f1',
  Hype: '#f97316',
  Cinema: '#06b6d4',
  Pop: '#ec4899',
  Acoustic: '#eab308',
  Ambient: '#38bdf8',
  Afro: '#10b981',
  Gaming: '#a855f7',
  None: '#64748b',
};

function getGenreAccent(genre: string): string {
  for (const key of Object.keys(GENRE_ACCENTS)) {
    if (genre.toLowerCase().includes(key.toLowerCase())) {
      return GENRE_ACCENTS[key];
    }
  }
  return '#3b82f6';
}

const WAVEFORM_BARS = [
  0.35, 0.72, 0.55, 0.9, 0.48, 0.84, 0.62, 0.95, 0.4, 0.76, 0.58, 0.88,
  0.44, 0.68, 0.92, 0.5, 0.82, 0.38, 0.74, 0.64, 0.86, 0.52, 0.78, 0.42,
];

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins > 0 ? `${mins}:` : ''}${rem.toFixed(1)}s`;
}

function DraggableSfxCuePin({
  ev,
  totalDuration,
  laneWidth,
  styles,
  onSeek,
  onMove,
  onDragStateChange,
}: {
  ev: SfxEvent;
  totalDuration: number;
  laneWidth: number;
  styles: ReturnType<typeof createAudioStyles>;
  onSeek: () => void;
  onMove: (nextAtSec: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}): React.JSX.Element {
  const [dragAt, setDragAt] = useState<number | null>(null);
  const ref = useRef({ at: ev.at_sec, total: totalDuration, width: laneWidth, onSeek, onMove, onDragStateChange });
  ref.current = { at: ev.at_sec, total: totalDuration, width: laneWidth, onSeek, onMove, onDragStateChange };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        ref.current.onDragStateChange?.(true);
      },
      onPanResponderMove: (_, g) => {
        const cur = ref.current;
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        setDragAt(Number(Math.max(0, Math.min(cur.total - 0.25, cur.at + delta)).toFixed(2)));
      },
      onPanResponderRelease: (_, g) => {
        const cur = ref.current;
        cur.onDragStateChange?.(false);
        setDragAt(null);
        if (Math.abs(g.dx) < 4) {
          cur.onSeek();
          return;
        }
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        cur.onMove(Number(Math.max(0, Math.min(cur.total - 0.25, cur.at + delta)).toFixed(2)));
      },
      onPanResponderTerminate: () => {
        ref.current.onDragStateChange?.(false);
        setDragAt(null);
      },
    }),
  ).current;

  const shownAt = dragAt ?? ev.at_sec;
  const leftPct = Math.max(1, Math.min(84, (shownAt / Math.max(0.5, totalDuration)) * 100));
  const isVo = ev.sfx_id === 'voiceover_rec';
  const isAi = ev.sfx_id === 'ai_speech_tts';
  return (
    <View
      testID={`draggable-sfx-pin-${ev.event_id}`}
      {...pan.panHandlers}
      style={[
        styles.sfxPinChip,
        (isVo || isAi) && styles.sfxPinVoiceover,
        isAi && styles.sfxPinAiSpeech,
        { left: `${leftPct}%` },
      ]}
    >
      <Text numberOfLines={1} style={styles.sfxPinText}>
        {isAi ? '🤖' : isVo ? '🎙' : '⚡'} {dragAt !== null ? `${shownAt.toFixed(1)}s` : ev.label}
      </Text>
    </View>
  );
}

/**
 * Unified CutFit Audio Workspace & Fullscreen Audio Studio Modal:
 * Multi-track waveform strip with Solo/Mute + Music Library search/import/trim +
 * Categorized SFX cue manager + Live Mic Voiceover Recorder + 5-band EQ/Pitch/Ducking mixer.
 */
export const AudioStudioScreen = React.memo(function AudioStudioScreen({
  theme,
  apiBase = '',
  projectId = '',
  blueprint,
  proxyVideoUrl,
  videoSegments = [],
  currentTime,
  computedTotalDuration,
  paused,
  selectedSegment,
  applyScope,
  canUndo = false,
  onUndo,
  onCloseStudio,
  onToggleApplyScope,
  onTogglePlayPause,
  onSeekTo,
  onCommitBlueprint,
  onUpdateMusicTiming,
  onSelectSfx,
  showGuide,
  onToggleGuide,
  openModalRequest = null,
  planId = 'pro_studio',
  onRequestUpgrade,
}: AudioStudioScreenProps): React.JSX.Element {
  const styles = useMemo(() => createAudioStyles(theme), [theme]);
  const canNoiseCancel = hasPlanAccess(planId, 'noise_cancellation');
  const canAudioMaster = hasPlanAccess(planId, 'audio_duck_master');
  const [audioModalOpen, setAudioModalOpen] = useState(() => Boolean(openModalRequest));

  function triggerAudioUpgrade(featureKey: PlanFeatureKey, label: string) {
    if (audioModalOpen) {
      setAudioModalOpen(false);
    }
    onRequestUpgrade?.(featureKey, label);
  }
  const [modalTab, setModalTab] = useState<AudioScreenTab>(() => openModalRequest?.tab ?? 'music');
  const [showModalWaveform, setShowModalWaveform] = useState(true);
  const lastHandledReqSeqRef = useRef<number>(openModalRequest?.seq ?? 0);

  useEffect(() => {
    if (openModalRequest && openModalRequest.seq !== lastHandledReqSeqRef.current) {
      lastHandledReqSeqRef.current = openModalRequest.seq;
      setModalTab(openModalRequest.tab);
      setAudioModalOpen(true);
    }
  }, [openModalRequest]);

  const proxyVideoSource = useMemo(
    () => (proxyVideoUrl ? { uri: proxyVideoUrl } : undefined),
    [proxyVideoUrl],
  );
  const [songCat, setSongCat] = useState<SongCategory>('All');
  const [bpmFilter, setBpmFilter] = useState<BpmFilter>('all');
  const [musicSourceTab, setMusicSourceTab] = useState<'online' | 'local'>('online');
  const [musicSearch, setMusicSearch] = useState('');
  const [recordLaneWidth, setRecordLaneWidth] = useState(240);
  const [draggingVoicePin, setDraggingVoicePin] = useState(false);
  const [sfxSearch, setSfxSearch] = useState('');
  const [sfxCat, setSfxCat] = useState<SfxCategory>('All');
  const [auditionNote, setAuditionNote] = useState<string>('');
  const [favoriteSongIds, setFavoriteSongIds] = useState<string[]>(['lofi_indie_01', 'trap_hype_02']);
  const [savedOnlySongs, setSavedOnlySongs] = useState(false);
  const [auditioningSongId, setAuditioningSongId] = useState<string | null>(null);
  const [laneTrackWidth, setLaneTrackWidth] = useState(220);
  const [musicDragPreview, setMusicDragPreview] = useState<{ start: number; end: number } | null>(null);
  const tapTempoRef = useRef<number[]>([]);

  useEffect(() => {
    return subscribeAuditionEnded(payload => {
      setAuditioningSongId(null);
      if (payload?.error) {
        setAuditionNote('Audio stream unavailable right now — check server connection.');
      }
    });
  }, []);

  const activeBgMusicVol = blueprint.audio_mix.bg_music.base_volume ?? 0.32;
  useEffect(() => {
    if (auditioningSongId) {
      void setAuditionVolume(activeBgMusicVol || 0.7);
    }
  }, [activeBgMusicVol, auditioningSongId]);

  // AI Speech Voiceover Generator state
  const [aiSpeechText, setAiSpeechText] = useState('Wait till the end for the final glow-up!');
  const [aiVoiceId, setAiVoiceId] = useState<'nova' | 'atlas' | 'aria' | 'echo' | 'orion'>('nova');
  const [aiSpeechRate, setAiSpeechRate] = useState<number>(1.0);
  const [generatingAiSpeech, setGeneratingAiSpeech] = useState(false);
  // Dedicated Music screen back-navigation + Voiceover tutorial & teleprompter
  const [prevModalTab, setPrevModalTab] = useState<AudioScreenTab>('effects');
  const [showVoTutorial, setShowVoTutorial] = useState<boolean>(true);
  const [teleprompterText, setTeleprompterText] = useState<string>('');

  // Voiceover recording session & local imported tracks state
  const [isRecordingVo, setIsRecordingVo] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [recordStartSec, setRecordStartSec] = useState(0);
  const [liveMicLevel, setLiveMicLevel] = useState(0);
  const [importedTracks, setImportedTracks] = useState<LocalAudioTrack[]>([]);
  const [importingAudio, setImportingAudio] = useState(false);
  const recordPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!isRecordingVo) {
      recordPulse.setValue(0);
      setLiveMicLevel(0);
      return;
    }
    if (proc?.env?.JEST_WORKER_ID) return;
    let mounted = true;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(recordPulse, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.timing(recordPulse, { toValue: 0, duration: 420, useNativeDriver: true }),
      ]),
    );
    loop.start();
    const timer = setInterval(async () => {
      if (!mounted) return;
      setRecordElapsedSec(prev => Number((prev + 0.1).toFixed(1)));
      try {
        const amp = await readMicAmplitude();
        if (!mounted) return;
        if (amp > 0.01) {
          setLiveMicLevel(amp);
        } else {
          setLiveMicLevel(prev => Math.max(0.15, (prev * 0.6 + 0.28) % 0.95));
        }
      } catch {
        // Ignore amplitude read race on unmount
      }
    }, 100);
    return () => {
      mounted = false;
      loop.stop();
      clearInterval(timer);
    };
  }, [isRecordingVo, recordPulse]);

  const vocalChain = blueprint.audio_mix.vocal_chain;
  const bgMusic = blueprint.audio_mix.bg_music;
  const sfxEvents = blueprint.sfx_events ?? [];

  const voiceVol = vocalChain.volume ?? 1.0;
  const noiseStrength = vocalChain.noise_reduction_strength ?? 0.75;
  const deReverbEnabled = vocalChain.de_reverb ?? true;
  const songVol = bgMusic.base_volume ?? 0.32;
  const duckEnabled = bgMusic.duck_enabled ?? true;
  const duckedVol = bgMusic.ducked_volume ?? 0.1;
  const fadeDurationSec = bgMusic.fade_duration_sec ?? 0.8;
  const beatSnapEnabled = bgMusic.beat_snap ?? false;
  const liveMonitorEnabled = blueprint.audio_mix.live_monitor ?? true;
  const extractedAudioEnabled = Boolean(blueprint.audio_mix.extracted_audio);
  const visualizerEnabled = (blueprint.profile.visualizer_style ?? 'none') === 'bars';

  const activeSongTitle = bgMusic.track_title || bgMusic.genre || 'Midnight Coffee';
  const rawMusicStart = bgMusic.start_sec ?? 0;
  const rawMusicEnd = bgMusic.end_sec ?? computedTotalDuration;
  const musicStartSec = Number(
    Math.max(0, Math.min(Math.max(0.5, computedTotalDuration - 0.5), rawMusicStart)).toFixed(2),
  );
  const musicEndSec = Number(
    Math.max(musicStartSec + 0.5, Math.min(Math.max(1, computedTotalDuration), rawMusicEnd)).toFixed(2),
  );
  const safeTotalDur = Math.max(0.5, computedTotalDuration);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeTotalDur) * 100));
  const shownMusicStart = musicDragPreview ? musicDragPreview.start : musicStartSec;
  const shownMusicEnd = musicDragPreview ? musicDragPreview.end : musicEndSec;
  const musicLeftPct = Math.max(0, Math.min(96, (shownMusicStart / safeTotalDur) * 100));
  const musicWidthPct = Math.max(8, Math.min(100 - musicLeftPct, ((shownMusicEnd - shownMusicStart) / safeTotalDur) * 100));
  const songOffsetSec = bgMusic.track_offset_sec ?? 0;
  const loopSongEnabled = bgMusic.loop_song ?? true;

  const musicLaneDragRef = useRef({
    start: musicStartSec,
    end: musicEndSec,
    total: safeTotalDur,
    width: laneTrackWidth,
    onCommit: onUpdateMusicTiming,
  });
  musicLaneDragRef.current = {
    start: musicStartSec,
    end: musicEndSec,
    total: safeTotalDur,
    width: laneTrackWidth,
    onCommit: onUpdateMusicTiming,
  };

  const computeAudioMusicSlide = (cur: typeof musicLaneDragRef.current, dx: number) => {
    const secPerPx = cur.total / Math.max(100, cur.width);
    const deltaSec = dx * secPerPx;
    const span = Math.max(0.5, cur.end - cur.start);
    if (span >= cur.total - 0.12 && Math.abs(deltaSec) > 0.04) {
      if (deltaSec > 0) {
        const nextSt = Number(Math.min(Math.max(0, cur.total - 0.8), deltaSec).toFixed(2));
        return { start: nextSt, end: Number(cur.total.toFixed(2)) };
      }
      const nextEn = Number(Math.max(Math.min(cur.total, 0.8), cur.total + deltaSec).toFixed(2));
      return { start: 0, end: nextEn };
    }
    const maxSt = Math.max(0, cur.total - span);
    const nextSt = Number(Math.max(0, Math.min(maxSt, cur.start + deltaSec)).toFixed(2));
    return { start: nextSt, end: Number((nextSt + span).toFixed(2)) };
  };

  const musicBodyDragPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        setMusicDragPreview(computeAudioMusicSlide(musicLaneDragRef.current, g.dx));
      },
      onPanResponderRelease: (_, g) => {
        const moved = computeAudioMusicSlide(musicLaneDragRef.current, g.dx);
        setMusicDragPreview(null);
        musicLaneDragRef.current.onCommit(moved.start, moved.end);
      },
      onPanResponderTerminate: () => setMusicDragPreview(null),
    }),
  ).current;

  const musicLeftTrimPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = musicLaneDragRef.current;
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        const nextSt = Number(Math.max(0, Math.min(cur.end - 0.5, cur.start + delta)).toFixed(2));
        setMusicDragPreview({ start: nextSt, end: cur.end });
      },
      onPanResponderRelease: (_, g) => {
        const cur = musicLaneDragRef.current;
        setMusicDragPreview(null);
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        const nextSt = Number(Math.max(0, Math.min(cur.end - 0.5, cur.start + delta)).toFixed(2));
        cur.onCommit(nextSt, cur.end);
      },
      onPanResponderTerminate: () => setMusicDragPreview(null),
    }),
  ).current;

  const musicRightTrimPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = musicLaneDragRef.current;
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        const nextEn = Number(Math.max(cur.start + 0.5, Math.min(cur.total, cur.end + delta)).toFixed(2));
        setMusicDragPreview({ start: cur.start, end: nextEn });
      },
      onPanResponderRelease: (_, g) => {
        const cur = musicLaneDragRef.current;
        setMusicDragPreview(null);
        const delta = g.dx * (cur.total / Math.max(100, cur.width));
        const nextEn = Number(Math.max(cur.start + 0.5, Math.min(cur.total, cur.end + delta)).toFixed(2));
        cur.onCommit(cur.start, nextEn);
      },
      onPanResponderTerminate: () => setMusicDragPreview(null),
    }),
  ).current;

  const selectedClipOriginalMuted = (selectedSegment?.volume ?? 1) <= 0.01;
  const allClipsOriginalMuted = blueprint.timeline_segments.every(s => (s.volume ?? 1) <= 0.01);
  const scopeOriginalMuted = applyScope === 'all' ? allClipsOriginalMuted : selectedClipOriginalMuted;

  const filteredSongs = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    return SONG_LIBRARY.filter(song => {
      if (savedOnlySongs && !favoriteSongIds.includes(song.id)) return false;
      if (songCat !== 'All' && song.cat !== songCat) return false;
      if (bpmFilter === 'chill' && song.bpm > 0 && song.bpm >= 100) return false;
      if (bpmFilter === 'groove' && (song.bpm < 100 || song.bpm > 120)) return false;
      if (bpmFilter === 'hype' && song.bpm <= 120) return false;
      if (
        q.length > 0 &&
        !song.title.toLowerCase().includes(q) &&
        !song.genre.toLowerCase().includes(q) &&
        !song.tag.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [songCat, bpmFilter, musicSearch, savedOnlySongs, favoriteSongIds]);

  function toggleFavoriteSong(songId: string) {
    setFavoriteSongIds(prev =>
      prev.includes(songId) ? prev.filter(id => id !== songId) : [...prev, songId],
    );
  }

  function handleTapTempoBpm() {
    const now = Date.now();
    const recent = tapTempoRef.current.filter(t => now - t < 2500);
    recent.push(now);
    tapTempoRef.current = recent.slice(-5);
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i += 1) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      const bpm = Math.max(60, Math.min(180, Math.round(60000 / Math.max(250, avgMs))));
      updateBgMusic({ bpm, beat_snap: true });
      setAuditionNote(`Tapped Tempo synced to ${bpm} BPM`);
    } else {
      setAuditionNote('Keep tapping Tap BPM to set song tempo...');
    }
  }

  function handleMoveSfxCue(eventId: string, nextAtSec: number) {
    const clamped = Number(Math.max(0, Math.min(safeTotalDur - 0.25, nextAtSec)).toFixed(2));
    onCommitBlueprint({
      ...blueprint,
      sfx_events: sfxEvents.map(ev =>
        ev.event_id === eventId ? { ...ev, at_sec: clamped } : ev,
      ),
    });
    setAuditionNote(`Moved audio cue to ${clamped.toFixed(1)}s`);
  }

  const filteredSfx = useMemo(
    () => SFX_OPTIONS.filter(s => sfxCat === 'All' || s.cat === sfxCat),
    [sfxCat],
  );

  function updateVocalChain(patch: Partial<typeof vocalChain>) {
    onCommitBlueprint({
      ...blueprint,
      audio_mix: {
        ...blueprint.audio_mix,
        vocal_chain: { ...vocalChain, ...patch },
      },
    });
  }

  function updateBgMusic(patch: Partial<typeof bgMusic>) {
    onCommitBlueprint({
      ...blueprint,
      audio_mix: {
        ...blueprint.audio_mix,
        bg_music: { ...bgMusic, ...patch },
      },
    });
  }

  function setOriginalClipAudioMuted(muted: boolean) {
    const nextVol = muted ? 0.0 : 1.0;
    onCommitBlueprint({
      ...blueprint,
      timeline_segments: blueprint.timeline_segments.map(seg => {
        if (applyScope === 'all' || seg.segment_id === selectedSegment?.segment_id) {
          return { ...seg, volume: nextVol };
        }
        return seg;
      }),
    });
    setAuditionNote(
      muted
        ? 'Raw speaker muted (app music still plays)'
        : 'Raw speaker unmuted',
    );
  }

  function toggleOriginalClipAudio() {
    setOriginalClipAudioMuted(!scopeOriginalMuted);
  }

  function applyMixPreset(preset: (typeof AUDIO_MIX_PRESETS)[number]) {
    onCommitBlueprint({
      ...blueprint,
      audio_mix: {
        vocal_chain: {
          ...vocalChain,
          volume: preset.voiceVol,
          mute: false,
          eq_preset: preset.eqPreset,
          target_lufs: preset.targetLufs,
        },
        bg_music: {
          ...bgMusic,
          base_volume: preset.musicVol,
          duck_enabled: preset.duckEnabled,
          ducked_volume: preset.duckedVol,
        },
      },
    });
    setAuditionNote(`Applied ${preset.label} preset`);
  }

  async function handleImportLocalAudio() {
    if (importingAudio) return;
    setImportingAudio(true);
    try {
      const picked = await pickLocalAudioFile();
      const newId = `local_${Date.now().toString().slice(-5)}`;
      let uploadedUrl: string | undefined;
      let dur = picked.durationSec;
      if (apiBase && projectId) {
        try {
          const uploaded = await uploadProjectAudio(apiBase, projectId, {
            uri: picked.uri,
            name: picked.name,
            kind: 'music',
          });
          uploadedUrl = uploaded.audio_url;
          if (uploaded.duration_sec > 0.1) dur = uploaded.duration_sec;
        } catch {
          // Still keep local_uri for on-device playback if offline
        }
      }
      const track: LocalAudioTrack = {
        id: newId,
        title: picked.name.replace(/\.[^.]+$/, ''),
        local_uri: picked.uri,
        audio_url: uploadedUrl,
        duration_sec: dur > 0 ? dur : computedTotalDuration,
      };
      setImportedTracks(prev => [track, ...prev]);
      updateBgMusic({
        track_id: undefined,
        track_title: track.title,
        genre: 'Local Audio',
        bpm: null,
        local_uri: track.local_uri,
        audio_url: track.audio_url,
        is_local: true,
        start_sec: 0,
        end_sec: Number(Math.min(computedTotalDuration, track.duration_sec).toFixed(2)),
      });
      setAuditionNote(`Imported local audio "${track.title}"`);
      void playAuditionSound(track.local_uri, songVol || 0.7);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Local audio import cancelled';
      if (!msg.toLowerCase().includes('cancel')) {
        setAuditionNote(msg);
      }
    } finally {
      setImportingAudio(false);
    }
  }

  function toggleExtractOriginalAudio() {
    const nextExtracted = !extractedAudioEnabled;
    onCommitBlueprint({
      ...blueprint,
      audio_mix: {
        ...blueprint.audio_mix,
        extracted_audio: nextExtracted,
      },
    });
    setAuditionNote(
      nextExtracted
        ? 'Extracted clip audio into an independent VOICE track'
        : 'Restored original clip audio inline',
    );
  }

  function handleAddSfxCue(sfx: (typeof SFX_OPTIONS)[number]) {
    onSelectSfx(sfx);
    if (sfx.id) {
      setAuditionNote(`Added "${sfx.label}" cue at ${currentTime.toFixed(1)}s`);
      if (apiBase) {
        void playAuditionSound(getSfxAudioUrl(apiBase, sfx.id), 0.85);
      }
    } else {
      setAuditionNote('Cleared SFX cue on selected clip');
      void stopAuditionSound();
    }
  }

  function handleUpdateSfxEventVolume(eventId: string, delta: number) {
    onCommitBlueprint({
      ...blueprint,
      sfx_events: sfxEvents.map(ev =>
        ev.event_id === eventId
          ? { ...ev, volume: Number(Math.max(0.1, Math.min(1.5, ev.volume + delta)).toFixed(2)) }
          : ev,
      ),
    });
  }

  function handleRemoveSfxEvent(eventId: string) {
    onCommitBlueprint({
      ...blueprint,
      sfx_events: sfxEvents.filter(ev => ev.event_id !== eventId),
    });
  }

  async function handleToggleVoiceoverRecord() {
    if (!isRecordingVo) {
      setRecordStartSec(Number(currentTime.toFixed(2)));
      setRecordElapsedSec(0);
      try {
        await startMicRecording();
        setIsRecordingVo(true);
        if (paused) {
          onTogglePlayPause();
        }
        setAuditionNote(`Recording from ${currentTime.toFixed(1)}s...`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Microphone unavailable';
        setAuditionNote(msg);
      }
      return;
    }

    setIsRecordingVo(false);
    if (!paused) {
      onTogglePlayPause();
    }
    let recordedUri: string | undefined;
    let recordedDur = Math.max(0.4, recordElapsedSec || 1.5);
    let recordedName = `voiceover_${Date.now().toString().slice(-4)}.m4a`;
    try {
      const res = await stopMicRecording();
      if (res?.uri) {
        recordedUri = res.uri;
        recordedName = res.name || recordedName;
        if (res.durationSec > 0.1) recordedDur = res.durationSec;
      }
    } catch {
      // Fall back to elapsed timer if simulator lacks mic hardware
    }

    let uploadedUrl: string | undefined;
    if (recordedUri && apiBase && projectId) {
      try {
        const up = await uploadProjectAudio(apiBase, projectId, {
          uri: recordedUri,
          name: recordedName,
          kind: 'voiceover',
        });
        uploadedUrl = up.audio_url;
      } catch {
        // Keep local_uri for device playback
      }
    }

    const voTakeNum = sfxEvents.filter(e => e.sfx_id === 'voiceover_rec').length + 1;
    const durationLabel = recordedDur.toFixed(1);
    const newVoiceEvent: SfxEvent = {
      event_id: `vo_${Date.now().toString().slice(-4)}`,
      sfx_id: 'voiceover_rec',
      label: `Voiceover #${voTakeNum} (${durationLabel}s)`,
      at_sec: recordStartSec,
      volume: 1.0,
      local_uri: recordedUri,
      audio_url: uploadedUrl,
      duration_sec: Number(recordedDur.toFixed(2)),
    };
    onCommitBlueprint({
      ...blueprint,
      sfx_events: [...sfxEvents, newVoiceEvent],
    });
    setAuditionNote(
      recordedUri
        ? `Saved live Voiceover #${voTakeNum} (${durationLabel}s) at ${recordStartSec.toFixed(1)}s`
        : `Saved Voiceover #${voTakeNum} marker at ${recordStartSec.toFixed(1)}s`,
    );
  }

  async function handleGenerateAiSpeech() {
    const clean = aiSpeechText.trim();
    if (!clean) {
      setAuditionNote('Enter text to generate AI Speech clip.');
      return;
    }
    setGeneratingAiSpeech(true);
    try {
      const startAt = Number(Math.max(0, Math.min(safeTotalDur - 0.5, currentTime)).toFixed(2));
      const res = await generateAiSpeechAudio(apiBase, projectId, {
        text: clean,
        voiceId: aiVoiceId,
        rate: aiSpeechRate,
      });
      const takeCount = sfxEvents.filter(e => e.sfx_id === 'ai_speech_tts').length + 1;
      const newAiEvent: SfxEvent = {
        event_id: `ai_tts_${Date.now().toString().slice(-4)}`,
        sfx_id: 'ai_speech_tts',
        label: `AI #${takeCount}: ${clean.slice(0, 14)}${clean.length > 14 ? '…' : ''}`,
        at_sec: startAt,
        volume: 1.0,
        audio_url: res.audio_url,
        duration_sec: res.duration_sec,
      };
      onCommitBlueprint({
        ...blueprint,
        sfx_events: [...sfxEvents, newAiEvent],
      });
      setAuditionNote(`Added AI Speech (${res.voice}, ${res.duration_sec.toFixed(1)}s) at ${startAt.toFixed(1)}s`);
      if (res.audio_url) {
        const playUrl = resolveAudioMediaUrl(apiBase, res.audio_url);
        if (playUrl) void playAuditionSound(playUrl, 0.9);
      }
    } finally {
      setGeneratingAiSpeech(false);
    }
  }

  function openAudioModalAt(tab: AudioScreenTab) {
    setModalTab(tab);
    setAudioModalOpen(true);
  }

  function renderMultiTrackWaveform() {
    return (
      <View testID="audio-multitrack-waveform" style={styles.multiTrackCard}>
        <View style={styles.multiTrackHeader}>
          <Text style={styles.multiTrackTitle}>MULTI-TRACK AUDIO WAVEFORM</Text>
          <Text style={styles.multiTrackClock}>
            {formatClock(currentTime)} / {formatClock(safeTotalDur)}
          </Text>
        </View>

        <View style={styles.laneContainer}>
          {/* Playhead line aligned strictly over the track column (label 58px + gap 6px) */}
          <View pointerEvents="none" style={styles.lanePlayheadTrackArea}>
            <View style={[styles.lanePlayhead, { left: `${playheadPct}%` }]} />
          </View>

          {/* Lane 1: Voice / Clip Original Audio with S/M track buttons */}
          <View style={styles.audioLaneRow}>
            <View style={styles.laneLabelBox}>
              <Text style={styles.laneLabelText}>VOICE</Text>
              <View style={styles.laneSmRow}>
                <Pressable
                  testID="voice-lane-solo-btn"
                  onPress={() => updateVocalChain({ solo: !vocalChain.solo })}
                  style={[styles.smBtn, vocalChain.solo && styles.smBtnSolo]}
                >
                  <Text style={[styles.smBtnText, vocalChain.solo && styles.smBtnTextActive]}>S</Text>
                </Pressable>
                <Pressable
                  testID="voice-lane-mute-btn"
                  onPress={() => updateVocalChain({ mute: !vocalChain.mute })}
                  style={[styles.smBtn, vocalChain.mute && styles.smBtnMute]}
                >
                  <Text style={[styles.smBtnText, vocalChain.mute && styles.smBtnTextActive]}>M</Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              onLayout={e => {
                const w = e.nativeEvent.layout.width;
                if (w > 80) setLaneTrackWidth(w);
              }}
              onPress={e => {
                const lx = e.nativeEvent?.locationX;
                if (typeof lx === 'number') {
                  onSeekTo(Math.max(0, Math.min(safeTotalDur, (lx / Math.max(80, laneTrackWidth)) * safeTotalDur)));
                }
              }}
              style={[styles.laneWaveTrack, (vocalChain.mute || scopeOriginalMuted) && styles.laneMuted]}
            >
              {WAVEFORM_BARS.map((amp, i) => (
                <View
                  key={`v_${i}`}
                  style={[
                    styles.waveBar,
                    {
                      height: Math.max(4, Math.round(amp * 20 * Math.min(1.2, voiceVol))),
                      backgroundColor: vocalChain.mute || scopeOriginalMuted ? theme.textMuted : theme.primary,
                    },
                  ]}
                />
              ))}
            </Pressable>
          </View>

          {/* Lane 2: Draggable & Left/Right Resizable Background / Local Music Track */}
          <View style={styles.audioLaneRow}>
            <View style={styles.laneLabelBox}>
              <Text style={styles.laneLabelText}>MUSIC</Text>
              <View style={styles.laneSmRow}>
                <Pressable
                  testID="music-lane-solo-btn"
                  onPress={() => updateBgMusic({ solo: !bgMusic.solo })}
                  style={[styles.smBtn, bgMusic.solo && styles.smBtnSolo]}
                >
                  <Text style={[styles.smBtnText, bgMusic.solo && styles.smBtnTextActive]}>S</Text>
                </Pressable>
                <Pressable
                  testID="music-lane-mute-btn"
                  onPress={() => updateBgMusic({ mute: !bgMusic.mute })}
                  style={[styles.smBtn, bgMusic.mute && styles.smBtnMute]}
                >
                  <Text style={[styles.smBtnText, bgMusic.mute && styles.smBtnTextActive]}>M</Text>
                </Pressable>
              </View>
            </View>
            <View style={[styles.laneMusicTrack, bgMusic.mute && styles.laneMuted]}>
              {bgMusic.genre !== 'None' ? (
                <View
                  style={[
                    styles.musicSpanBar,
                    { left: `${musicLeftPct}%`, width: `${musicWidthPct}%` },
                  ]}
                >
                  <View
                    testID="audio-studio-music-left"
                    {...musicLeftTrimPan.panHandlers}
                    style={styles.musicHandleEdge}
                  >
                    <Text style={styles.musicHandleGlyph}>‹</Text>
                  </View>
                  <View
                    testID="audio-studio-music-drag-bar"
                    {...musicBodyDragPan.panHandlers}
                    style={styles.musicDragBody}
                  >
                    <Text numberOfLines={1} style={styles.musicSpanText}>
                      ♪ {activeSongTitle} ({shownMusicStart.toFixed(1)}s–{shownMusicEnd.toFixed(1)}s)
                    </Text>
                    {beatSnapEnabled && bgMusic.bpm ? (
                      <View style={styles.beatTicksRow}>
                        {[15, 30, 45, 60, 75, 90].map(p => (
                          <View key={p} style={[styles.beatTickDot, { left: `${p}%` }]} />
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <View
                    testID="audio-studio-music-right"
                    {...musicRightTrimPan.panHandlers}
                    style={styles.musicHandleEdge}
                  >
                    <Text style={styles.musicHandleGlyph}>›</Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.laneEmptyHint}>No music</Text>
              )}
            </View>
          </View>

          {/* Lane 3 (Directly above Video Stream): Draggable SFX, Record & AI Speech Clip Pins */}
          <View style={styles.audioLaneRow}>
            <View style={styles.laneLabelBox}>
              <Text style={styles.laneLabelText}>CLIPS/FX</Text>
              <Text style={styles.laneSubText}>{sfxEvents.length} clips</Text>
            </View>
            <View style={styles.laneSfxTrack}>
              {sfxEvents.length === 0 ? (
                <Text style={styles.laneEmptyHint}>+ Audio / FX</Text>
              ) : (
                sfxEvents.map(ev => (
                  <DraggableSfxCuePin
                    key={ev.event_id}
                    ev={ev}
                    totalDuration={safeTotalDur}
                    laneWidth={laneTrackWidth}
                    styles={styles}
                    onSeek={() => onSeekTo(ev.at_sec)}
                    onMove={nextAt => handleMoveSfxCue(ev.event_id, nextAt)}
                  />
                ))
              )}
            </View>
          </View>

          {/* Reference Video Clip Stream Strip below Draggable Audio Clips */}
          {videoSegments.length > 0 && (
            <View style={styles.audioLaneRow}>
              <View style={styles.laneLabelBox}>
                <Text style={styles.laneLabelText}>VIDEO</Text>
                <Text style={styles.laneSubText}>{videoSegments.length} clips</Text>
              </View>
              <View style={styles.videoRefStreamRow}>
                {videoSegments.map((seg, idx) => {
                  const segDur = Math.max(0.2, (seg.timeline_end_sec ?? 1) - (seg.timeline_start_sec ?? 0));
                  const pct = Math.max(10, (segDur / Math.max(0.5, safeTotalDur)) * 100);
                  return (
                    <Pressable
                      key={seg.segment_id}
                      onPress={() => onSeekTo(seg.timeline_start_sec ?? 0)}
                      style={[styles.videoRefClipBlock, { width: `${pct}%` }]}
                    >
                      <Text numberOfLines={1} style={styles.videoRefClipText}>
                        C{idx + 1} · {segDur.toFixed(1)}s
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </View>
    );
  }

  function renderVideoTimelineStrip() {
    return (
      <View testID="audio-multitrack-strip" style={styles.multiTrackCard}>
        <View style={styles.multiTrackHeader}>
          <Text style={styles.multiTrackTitle}>VIDEO TIMELINE</Text>
          <Text style={styles.multiTrackClock}>
            {formatClock(currentTime)} / {formatClock(safeTotalDur)}
          </Text>
        </View>
        <View style={styles.laneContainer}>
          <View pointerEvents="none" style={styles.lanePlayheadTrackArea}>
            <View style={[styles.lanePlayhead, { left: `${playheadPct}%` }]} />
          </View>
          <View testID="audio-studio-music-drag-bar" style={styles.laneMusicTrack}>
            <Text numberOfLines={1} style={styles.videoRefClipText}>
              {bgMusic.track_id
                ? `🎵 ${bgMusic.track_title || bgMusic.track_id} (${(bgMusic.start_sec ?? 0).toFixed(1)}s–${(bgMusic.end_sec ?? safeTotalDur).toFixed(1)}s)`
                : '🎵 No music selected'}
            </Text>
          </View>
          {sfxEvents.length > 0 && (
            <View style={styles.recordVoiceLane}>
              {sfxEvents.map(ev => (
                <DraggableSfxCuePin
                  key={ev.event_id}
                  ev={ev}
                  totalDuration={safeTotalDur}
                  laneWidth={laneTrackWidth}
                  styles={styles}
                  onSeek={() => onSeekTo(ev.at_sec)}
                  onMove={nextAt => handleMoveSfxCue(ev.event_id, nextAt)}
                  onDragStateChange={setDraggingVoicePin}
                />
              ))}
            </View>
          )}
          <View
            onLayout={e => {
              const w = e.nativeEvent.layout.width;
              if (w > 80) setLaneTrackWidth(w);
            }}
            style={styles.recordClipsStrip}
          >
            {videoSegments.length === 0 ? (
              <Text style={styles.laneEmptyHint}>No clips</Text>
            ) : (
              videoSegments.map((seg, idx) => {
                const segStart = seg.timeline_start_sec ?? 0;
                const segEnd = seg.timeline_end_sec ?? segStart + 1;
                const segDur = Math.max(0.2, segEnd - segStart);
                const pct = Math.max(14, (segDur / Math.max(0.5, safeTotalDur)) * 100);
                const isActive = currentTime >= segStart && currentTime <= segEnd;
                const frameUrl =
                  apiBase && projectId && seg.clip_id
                    ? getClipFrameUrl(apiBase, projectId, seg.clip_id, (seg.source_start_sec ?? 0) + 0.3)
                    : '';
                return (
                  <Pressable
                    key={seg.segment_id}
                    testID={`audio-video-clip-${seg.segment_id}`}
                    onPress={() => onSeekTo(segStart)}
                    style={[
                      styles.recordClipThumbCard,
                      { width: `${pct}%` },
                      isActive && styles.recordClipThumbCardActive,
                    ]}
                  >
                    {frameUrl ? (
                      <Image source={{ uri: frameUrl }} style={styles.recordClipThumbImg} resizeMode="cover" />
                    ) : null}
                    <View style={styles.recordClipBadge}>
                      <Text numberOfLines={1} style={styles.videoRefClipText}>
                        C{idx + 1} · {segDur.toFixed(1)}s
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </View>
    );
  }

  function renderMixerSection() {
    return (
      <View style={styles.sectionStack}>
        <Text style={styles.sectionLabel}>Mix</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
          {AUDIO_MIX_PRESETS.map(preset => (
            <Pressable
              key={preset.id}
              testID={`mix-preset-${preset.id}`}
              onPress={() => applyMixPreset(preset)}
              style={styles.presetTile}
            >
              <Text style={styles.presetTitle}>{preset.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.audioInfoCard}>
          <Text style={styles.audioTitle}>Track Controls</Text>
          <View style={styles.laneSmRow}>
            <Pressable
              testID="voice-lane-solo-btn"
              onPress={() => updateVocalChain({ solo: !vocalChain.solo })}
              style={[styles.smBtn, vocalChain.solo && styles.smBtnSolo]}
            >
              <Text style={[styles.smBtnText, vocalChain.solo && styles.smBtnTextActive]}>Voice S</Text>
            </Pressable>
            <Pressable
              testID="music-lane-mute-btn"
              onPress={() => updateBgMusic({ mute: !bgMusic.mute })}
              style={[styles.smBtn, bgMusic.mute && styles.smBtnMute]}
            >
              <Text style={[styles.smBtnText, bgMusic.mute && styles.smBtnTextActive]}>Music M</Text>
            </Pressable>
          </View>
        </View>

        <StudioProgressSlider
          sliderTestID="voice-volume-slider"
          decTestID="voice-volume-dec"
          incTestID="voice-volume-inc"
          label="Voice Vol"
          valueText={`${Math.round(voiceVol * 100)}%`}
          fraction={voiceVol / 2.0}
          defaultFraction={0.5}
          theme={theme}
          onChangeFraction={f => updateVocalChain({ volume: Number((f * 2.0).toFixed(2)) })}
          onDec={() => updateVocalChain({ volume: Number(Math.max(0, voiceVol - 0.15).toFixed(2)) })}
          onInc={() => updateVocalChain({ volume: Number(Math.min(2.0, voiceVol + 0.15).toFixed(2)) })}
        />

        <StudioProgressSlider
          sliderTestID="music-volume-slider"
          decTestID="music-volume-dec"
          incTestID="music-volume-inc"
          label="Music Vol"
          valueText={`${Math.round(songVol * 100)}%`}
          fraction={songVol}
          defaultFraction={0.32}
          theme={theme}
          onChangeFraction={f => updateBgMusic({ base_volume: Number(f.toFixed(2)) })}
          onDec={() => updateBgMusic({ base_volume: Number(Math.max(0, songVol - 0.1).toFixed(2)) })}
          onInc={() => updateBgMusic({ base_volume: Number(Math.min(1.0, songVol + 0.1).toFixed(2)) })}
        />

        {canNoiseCancel ? (
          <StudioProgressSlider
            sliderTestID="denoise-strength-slider"
            label="AI Denoise"
            valueText={`${Math.round(noiseStrength * 100)}%`}
            fraction={noiseStrength}
            defaultFraction={0.75}
            theme={theme}
            onChangeFraction={f => updateVocalChain({ noise_reduction_strength: Number(f.toFixed(2)) })}
          />
        ) : (
          <Pressable
            testID="denoise-locked-row"
            onPress={() => triggerAudioUpgrade('noise_cancellation', 'AI Noise Cancellation & De-Reverb')}
            style={[styles.timingBox, styles.lockedControlRow]}
          >
            <Text style={styles.timingMeta}>AI Noise Cancel</Text>
            <View style={styles.planLockBadge}>
              <Text style={styles.planLockBadgeText}>CREATOR 🔒</Text>
            </View>
          </Pressable>
        )}

        {duckEnabled && canAudioMaster && (
          <StudioProgressSlider
            sliderTestID="duck-depth-slider"
            label="Auto-Duck"
            valueText={`${Math.round(duckedVol * 100)}%`}
            fraction={duckedVol}
            defaultFraction={0.1}
            theme={theme}
            onChangeFraction={f => updateBgMusic({ ducked_volume: Number(f.toFixed(2)) })}
          />
        )}

        <View style={styles.pillWrap}>
          <Pressable
            testID="extract-audio-btn"
            onPress={toggleExtractOriginalAudio}
            style={[styles.miniPill, extractedAudioEnabled && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, extractedAudioEnabled && styles.miniPillTextActive]}>
              {extractedAudioEnabled ? 'Extracted Track ON' : 'Extract Audio'}
            </Text>
          </Pressable>

          <Pressable
            testID="live-audio-monitor-toggle"
            onPress={() =>
              onCommitBlueprint({
                ...blueprint,
                audio_mix: { ...blueprint.audio_mix, live_monitor: !liveMonitorEnabled },
              })
            }
            style={[styles.miniPill, liveMonitorEnabled && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, liveMonitorEnabled && styles.miniPillTextActive]}>
              Live Audio {liveMonitorEnabled ? 'ON' : 'OFF'}
            </Text>
          </Pressable>

          <Pressable
            testID="extract-mute-clip-btn"
            onPress={toggleOriginalClipAudio}
            style={[styles.miniPill, scopeOriginalMuted && styles.miniPillDanger]}
          >
            <Text style={[styles.miniPillText, scopeOriginalMuted && styles.miniPillDangerText]}>
              {scopeOriginalMuted
                ? applyScope === 'all'
                  ? '✓✓ Clip Audio Muted'
                  : '✓ Clip Audio Muted'
                : applyScope === 'all'
                  ? 'Mute All Clip Audio'
                  : 'Mute Clip Audio'}
            </Text>
          </Pressable>

          <Pressable
            testID="audio-ducking-toggle"
            onPress={() => {
              if (!canAudioMaster) {
                triggerAudioUpgrade('audio_duck_master', 'AI Auto-Ducking');
                return;
              }
              updateBgMusic({ duck_enabled: !duckEnabled });
            }}
            style={[
              styles.miniPill,
              duckEnabled && canAudioMaster && styles.miniPillActive,
              !canAudioMaster && styles.miniPillLocked,
            ]}
          >
            <Text style={[styles.miniPillText, duckEnabled && canAudioMaster && styles.miniPillTextActive]}>
              Ducking {canAudioMaster ? (duckEnabled ? 'ON' : 'OFF') : 'PRO 🔒'}
            </Text>
          </Pressable>

          <Pressable
            testID="de-reverb-toggle"
            onPress={() => {
              if (!canNoiseCancel) {
                triggerAudioUpgrade('noise_cancellation', 'AI De-Reverb');
                return;
              }
              updateVocalChain({ de_reverb: !deReverbEnabled });
            }}
            style={[
              styles.miniPill,
              deReverbEnabled && canNoiseCancel && styles.miniPillActive,
              !canNoiseCancel && styles.miniPillLocked,
            ]}
          >
            <Text style={[styles.miniPillText, deReverbEnabled && canNoiseCancel && styles.miniPillTextActive]}>
              De-Reverb {canNoiseCancel ? (deReverbEnabled ? 'ON' : 'OFF') : 'CREATOR 🔒'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => updateBgMusic({ fade_in: !(bgMusic.fade_in ?? true) })}
            style={[styles.miniPill, (bgMusic.fade_in ?? true) && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, (bgMusic.fade_in ?? true) && styles.miniPillTextActive]}>
              Fade In {(bgMusic.fade_in ?? true) ? 'ON' : 'OFF'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => updateBgMusic({ fade_out: !(bgMusic.fade_out ?? true) })}
            style={[styles.miniPill, (bgMusic.fade_out ?? true) && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, (bgMusic.fade_out ?? true) && styles.miniPillTextActive]}>
              Fade Out {(bgMusic.fade_out ?? true) ? 'ON' : 'OFF'}
            </Text>
          </Pressable>

          <Pressable
            testID="audio-visualizer-btn"
            onPress={() =>
              onCommitBlueprint({
                ...blueprint,
                profile: {
                  ...blueprint.profile,
                  visualizer_style: visualizerEnabled ? 'none' : 'bars',
                },
              })
            }
            style={[styles.miniPill, visualizerEnabled && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, visualizerEnabled && styles.miniPillTextActive]}>
              {visualizerEnabled ? 'Beat Bars ON' : 'Beat Bars OFF'}
            </Text>
          </Pressable>

          <Pressable
            testID="beat-snap-toggle"
            onPress={() => updateBgMusic({ beat_snap: !beatSnapEnabled })}
            style={[styles.miniPill, beatSnapEnabled && styles.miniPillActive]}
          >
            <Text style={[styles.miniPillText, beatSnapEnabled && styles.miniPillTextActive]}>
              BPM Grid {beatSnapEnabled ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.fadeDurRow}>
          <Text style={styles.fadeDurLabel}>Fade Curve:</Text>
          {[0.5, 0.8, 1.5, 2.5].map(sec => (
            <Pressable
              key={sec}
              onPress={() => updateBgMusic({ fade_duration_sec: sec })}
              style={[styles.miniPill, Math.abs(fadeDurationSec - sec) < 0.05 && styles.miniPillActive]}
            >
              <Text
                style={[
                  styles.miniPillText,
                  Math.abs(fadeDurationSec - sec) < 0.05 && styles.miniPillTextActive,
                ]}
              >
                {sec}s
              </Text>
            </Pressable>
          ))}
          {(
            [
              { id: 'smooth', label: 'S-Curve' },
              { id: 'linear', label: 'Linear' },
              { id: 'punch', label: 'Punch' },
            ] as const
          ).map(slope => {
            const active = (bgMusic.fade_curve ?? 'smooth') === slope.id;
            return (
              <Pressable
                key={slope.id}
                testID={`fade-curve-${slope.id}`}
                onPress={() => updateBgMusic({ fade_curve: slope.id })}
                style={[styles.miniPill, active && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                  {slope.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  function renderVoiceFxSection() {
    const activeEq =
      VOICE_EQ_PRESETS.find(eq => eq.id === vocalChain.eq_preset) ?? VOICE_EQ_PRESETS[0];
    const pitchSemis = vocalChain.pitch_semitones ?? 0;
    const eqFreqLabels = ['60Hz', '250Hz', '1kHz', '4kHz', '12kHz'];
    return (
      <View style={styles.sectionStack}>
        <View style={styles.audioInfoCard}>
          <View style={styles.flexOne}>
            <Text style={styles.audioTitle}>AI Voice Enhance</Text>
            <Text style={styles.audioVal}>
              {vocalChain.voice_enhance_enabled
                ? `${(vocalChain.voice_enhance_mode || 'studio_crisp').replace(/_/g, ' ').toUpperCase()} · De-Noise`
                : 'Off'}
            </Text>
          </View>
          <Pressable
            testID="voice-enhance-toggle"
            onPress={() =>
              updateVocalChain({
                voice_enhance_enabled: !vocalChain.voice_enhance_enabled,
                voice_enhance_mode: vocalChain.voice_enhance_mode || 'studio_crisp',
              })
            }
            style={[styles.actionPill, vocalChain.voice_enhance_enabled && styles.miniPillActive]}
          >
            <Text style={[styles.actionPillText, vocalChain.voice_enhance_enabled && styles.miniPillTextActive]}>
              {vocalChain.voice_enhance_enabled ? 'Enhance ON' : 'Enhance OFF'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.pillWrap}>
          {(
            [
              { id: 'studio_crisp', label: 'Studio Crisp' },
              { id: 'podcast_warm', label: 'Podcast Warm' },
              { id: 'de_noise', label: 'De-Noise' },
              { id: 'broadcast', label: 'Broadcast' },
            ] as const
          ).map(mode => {
            const active =
              Boolean(vocalChain.voice_enhance_enabled) &&
              (vocalChain.voice_enhance_mode || 'studio_crisp') === mode.id;
            return (
              <Pressable
                key={mode.id}
                testID={`voice-enhance-mode-${mode.id}`}
                onPress={() =>
                  updateVocalChain({
                    voice_enhance_enabled: true,
                    voice_enhance_mode: mode.id,
                  })
                }
                style={[styles.miniPill, active && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Vocal EQ Mastering &amp; 5-Band Curve</Text>
        <View testID="audio-5band-eq-viz" style={styles.eqVizBox}>
          {activeEq.bands.map((lvl, idx) => (
            <View key={eqFreqLabels[idx]} style={styles.eqBandCol}>
              <View style={styles.eqBarShell}>
                <View style={[styles.eqBarFill, { height: `${Math.round(lvl * 100)}%` }]} />
              </View>
              <Text style={styles.eqFreqLabel}>{eqFreqLabels[idx]}</Text>
            </View>
          ))}
        </View>

        <View style={styles.pillWrap}>
          {VOICE_EQ_PRESETS.map(eq => {
            const active = vocalChain.eq_preset === eq.id;
            const eqLocked = eq.id !== 'natural' && !canAudioMaster;
            return (
              <Pressable
                key={eq.id}
                testID={`voice-eq-${eq.id}`}
                onPress={() => {
                  if (eqLocked) {
                    triggerAudioUpgrade('audio_duck_master', `5-Band Vocal EQ (${eq.label})`);
                    return;
                  }
                  updateVocalChain({ eq_preset: eq.id });
                }}
                style={[styles.miniPill, active && styles.miniPillActive, eqLocked && styles.miniPillLocked]}
              >
                <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                  {eq.label}{eqLocked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {canAudioMaster ? (
          <StudioProgressSlider
            sliderTestID="voice-pitch-slider"
            decTestID="voice-pitch-dec"
            incTestID="voice-pitch-inc"
            label="Voice Pitch"
            valueText={`${pitchSemis > 0 ? '+' : ''}${pitchSemis.toFixed(1)} st`}
            fraction={(pitchSemis + 6) / 12}
            defaultFraction={0.5}
            theme={theme}
            onChangeFraction={f =>
              updateVocalChain({ pitch_semitones: Number((f * 12 - 6).toFixed(1)) })
            }
            onDec={() =>
              updateVocalChain({ pitch_semitones: Number(Math.max(-6, pitchSemis - 1).toFixed(1)) })
            }
            onInc={() =>
              updateVocalChain({ pitch_semitones: Number(Math.min(6, pitchSemis + 1).toFixed(1)) })
            }
          />
        ) : (
          <Pressable
            testID="voice-pitch-locked-row"
            onPress={() => triggerAudioUpgrade('audio_duck_master', 'Voice Pitch & Mastering EQ')}
            style={[styles.timingBox, styles.lockedControlRow]}
          >
            <Text style={styles.timingMeta}>Voice Pitch Shifter (-6 to +6 st)</Text>
            <View style={styles.planLockBadge}>
              <Text style={styles.planLockBadgeText}>PRO 🔒</Text>
            </View>
          </Pressable>
        )}

        <Text style={styles.sectionLabel}>Voice Changer FX</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
          {VOICE_FX_OPTIONS.map(vfx => {
            const active = (vocalChain.voice_fx ?? 'original') === vfx.id;
            const vfxLocked = vfx.id !== 'original' && !canAudioMaster;
            return (
              <Pressable
                key={vfx.id}
                testID={`voice-fx-${vfx.id}`}
                onPress={() => {
                  if (vfxLocked) {
                    triggerAudioUpgrade('audio_duck_master', `${vfx.label} Voice FX`);
                    return;
                  }
                  updateVocalChain({ voice_fx: vfx.id });
                }}
                style={[styles.miniPill, active && styles.miniPillActive, vfxLocked && styles.miniPillLocked]}
              >
                <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                  {vfx.badge} {vfx.label}{vfxLocked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  function renderMusicSection() {
    const activeSongObj =
      SONG_LIBRARY.find(
        s =>
          s.id === bgMusic.track_id ||
          s.title === bgMusic.track_title ||
          (s.genre === bgMusic.genre && bgMusic.genre !== 'None'),
      ) ?? SONG_LIBRARY[0];
    const activeAccent = getGenreAccent(bgMusic.genre || activeSongObj.genre);
    const activePreviewUrl =
      bgMusic.local_uri ||
      resolveAudioMediaUrl(apiBase, bgMusic.audio_url) ||
      (apiBase && activeSongObj.id !== 'none' ? getLibraryAudioUrl(apiBase, activeSongObj.id) : '');
    const isActiveAuditioning =
      auditioningSongId === activeSongObj.id || auditioningSongId === '__active_track__';

    return (
      <View style={styles.sectionStack}>
        {/* Hero Active Music Track Card */}
        <View testID="music-active-hero" style={styles.activeTrackHero}>
          <View style={[styles.activeArtBox, { backgroundColor: `${activeAccent}24`, borderColor: `${activeAccent}66` }]}>
            <StudioIcon name="audio" size={20} color={activeAccent} />
          </View>
          <View style={styles.flexOne}>
            <Text numberOfLines={1} style={styles.activeTrackTitle}>
              {bgMusic.genre === 'None' ? 'No Background Music' : activeSongTitle}
            </Text>
            <View style={styles.activeMetaPills}>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>
                  {musicStartSec.toFixed(1)}s → {musicEndSec.toFixed(1)}s
                </Text>
              </View>
              {bgMusic.bpm ? (
                <View style={styles.metaChip}>
                  <Text style={styles.metaChipText}>{bgMusic.bpm} BPM</Text>
                </View>
              ) : null}
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>{Math.round(songVol * 100)}% Vol</Text>
              </View>
            </View>
          </View>
          {bgMusic.genre !== 'None' && activePreviewUrl ? (
            <Pressable
              testID="active-music-preview-btn"
              onPress={() => {
                if (isActiveAuditioning) {
                  setAuditioningSongId(null);
                  void stopAuditionSound();
                } else {
                  setAuditioningSongId('__active_track__');
                  void playAuditionSound(activePreviewUrl, songVol || 0.7);
                }
              }}
              style={[styles.heroActionBtn, isActiveAuditioning && styles.heroActionBtnActive]}
            >
              <StudioIcon name={isActiveAuditioning ? 'pause' : 'play'} size={13} color="#ffffff" />
            </Pressable>
          ) : null}
        </View>

        {bgMusic.genre !== 'None' && (
          <View testID="music-timing-controls" style={styles.timingBox}>
            <View style={styles.timingTopRow}>
              <Text style={styles.timingMeta}>Timing &amp; Sync</Text>
              <Pressable
                testID="music-loop-toggle"
                onPress={() => updateBgMusic({ loop_song: !loopSongEnabled })}
                style={[styles.trimBtn, loopSongEnabled && styles.miniPillActive]}
              >
                <Text style={[styles.trimBtnText, loopSongEnabled && styles.miniPillTextActive]}>
                  Loop {loopSongEnabled ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trimControlsScroll}>
              <Pressable
                testID="music-in-dec"
                onPress={() => onUpdateMusicTiming(musicStartSec - 0.5, musicEndSec)}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>In -0.5s</Text>
              </Pressable>
              <Pressable
                onPress={() => onUpdateMusicTiming(currentTime, musicEndSec)}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>In @ Play</Text>
              </Pressable>
              <Pressable
                testID="music-out-dec"
                onPress={() => onUpdateMusicTiming(musicStartSec, musicEndSec - 0.5)}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>Out -0.5s</Text>
              </Pressable>
              <Pressable
                testID="music-out-inc"
                onPress={() => onUpdateMusicTiming(musicStartSec, musicEndSec + 0.5)}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>Out +0.5s</Text>
              </Pressable>
              <Pressable
                testID="music-full-len-btn"
                onPress={() => onUpdateMusicTiming(0, safeTotalDur)}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>Full Clip</Text>
              </Pressable>
              <Pressable
                testID="music-tap-bpm-btn"
                onPress={handleTapTempoBpm}
                style={styles.trimBtn}
              >
                <Text style={styles.trimBtnText}>Tap BPM</Text>
              </Pressable>
            </ScrollView>
            <StudioProgressSlider
              sliderTestID="music-offset-slider"
              label="Track Offset"
              valueText={`+${songOffsetSec.toFixed(1)}s`}
              fraction={songOffsetSec / 30.0}
              defaultFraction={0}
              theme={theme}
              onChangeFraction={f => updateBgMusic({ track_offset_sec: Number((f * 30).toFixed(1)) })}
            />
          </View>
        )}

        {/* 2-Tab Switcher: 1st = Online Music, 2nd = Local Device Music */}
        <View testID="music-source-tabs" style={styles.musicSourceTabs}>
          <Pressable
            testID="music-source-online"
            onPress={() => setMusicSourceTab('online')}
            style={[styles.musicSourceTab, musicSourceTab === 'online' && styles.musicSourceTabActive]}
          >
            <Text style={[styles.musicSourceTabText, musicSourceTab === 'online' && styles.musicSourceTabTextActive]}>
              Online ({SONG_LIBRARY.length})
            </Text>
          </Pressable>
          <Pressable
            testID="music-source-local"
            onPress={() => setMusicSourceTab('local')}
            style={[styles.musicSourceTab, musicSourceTab === 'local' && styles.musicSourceTabActive]}
          >
            <Text style={[styles.musicSourceTabText, musicSourceTab === 'local' && styles.musicSourceTabTextActive]}>
              Local ({importedTracks.length})
            </Text>
          </Pressable>
        </View>

        {musicSourceTab === 'local' ? (
          <>
            <View style={styles.localAudioBanner}>
              <View style={styles.flexOne}>
                <Text style={styles.localAudioTitle}>Local Audio</Text>
                <Text style={styles.localAudioSub}>
                  {bgMusic.is_local ? activeSongTitle : 'MP3 / M4A / WAV'}
                </Text>
              </View>
              <Pressable
                testID="import-local-audio-btn"
                disabled={importingAudio}
                onPress={handleImportLocalAudio}
                style={styles.importAudioBtn}
              >
                <StudioIcon name="plus" size={13} color="#ffffff" />
                <Text style={styles.importAudioBtnText}>
                  {importingAudio ? 'Importing...' : 'Import'}
                </Text>
              </Pressable>
            </View>

            {importedTracks.length > 0 ? (
              <View style={styles.cuesBox}>
                {importedTracks.map(track => {
                  const active = bgMusic.is_local && bgMusic.track_title === track.title;
                  return (
                    <Pressable
                      key={track.id}
                      testID={`local-song-item-${track.id}`}
                      onPress={() => {
                        updateBgMusic({
                          track_id: undefined,
                          track_title: track.title,
                          genre: 'Local Audio',
                          bpm: null,
                          local_uri: track.local_uri,
                          audio_url: track.audio_url,
                          is_local: true,
                          start_sec: 0,
                          end_sec: Number(Math.min(computedTotalDuration, track.duration_sec).toFixed(2)),
                        });
                        setAuditionNote(`Loaded "${track.title}"`);
                        void playAuditionSound(track.local_uri, songVol || 0.7);
                      }}
                      style={[styles.cueRow, active && styles.miniPillActive]}
                    >
                      <Text numberOfLines={1} style={styles.cueTitle}>
                        {active ? '▶ ' : '📁 '}
                        {track.title} ({track.duration_sec.toFixed(1)}s)
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyRecordList}>
                <Text style={styles.laneEmptyHint}>No local tracks yet</Text>
              </View>
            )}
          </>
        ) : (
          <>
            <View style={styles.searchBarRow}>
              <TextInput
                testID="music-search-input"
                value={musicSearch}
                onChangeText={setMusicSearch}
                placeholder="Search songs, mood, genre..."
                placeholderTextColor={theme.textMuted}
                style={styles.searchInput}
              />
              {musicSearch.length > 0 && (
                <Pressable onPress={() => setMusicSearch('')} style={styles.clearSearchBtn}>
                  <Text style={styles.clearSearchText}>Clear</Text>
                </Pressable>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
              <Pressable
                testID="song-latest-filter"
                onPress={() => {
                  setSavedOnlySongs(false);
                  setSongCat('All');
                  setBpmFilter('all');
                }}
                style={[styles.miniPill, !savedOnlySongs && songCat === 'All' && bpmFilter === 'all' && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, !savedOnlySongs && songCat === 'All' && bpmFilter === 'all' && styles.miniPillTextActive]}>
                  ✨ Latest
                </Text>
              </Pressable>
              <Pressable
                testID="song-saved-filter"
                onPress={() => setSavedOnlySongs(s => !s)}
                style={[styles.miniPill, savedOnlySongs && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, savedOnlySongs && styles.miniPillTextActive]}>
                  ♥ Saved ({favoriteSongIds.length})
                </Text>
              </Pressable>
              {(['All', 'Lo-Fi', 'Hype', 'Cinema', 'Pop', 'Acoustic', 'Ambient', 'Afro', 'Gaming'] as const).map(cat => (
                <Pressable
                  key={cat}
                  onPress={() => setSongCat(cat)}
                  style={[styles.miniPill, songCat === cat && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, songCat === cat && styles.miniPillTextActive]}>{cat}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.pillWrap}>
              {(
                [
                  { id: 'all', label: 'All BPM' },
                  { id: 'chill', label: 'Chill <100' },
                  { id: 'groove', label: 'Groove 100–120' },
                  { id: 'hype', label: 'Hype 120+' },
                ] as const
              ).map(bf => (
                <Pressable
                  key={bf.id}
                  onPress={() => setBpmFilter(bf.id)}
                  style={[styles.miniPill, bpmFilter === bf.id && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, bpmFilter === bf.id && styles.miniPillTextActive]}>
                    {bf.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.songList}>
              {filteredSongs.map(song => {
                const active =
                  (bgMusic.track_title ?? bgMusic.genre) === song.title ||
                  bgMusic.genre === song.genre;
                const isFav = favoriteSongIds.includes(song.id);
                const isAuditioning = auditioningSongId === song.id;
                const accent = getGenreAccent(song.genre);
                return (
                  <Pressable
                    key={song.id}
                    testID={`song-item-${song.id}`}
                    onPress={() => {
                      const previewUrl = apiBase && song.id !== 'none' ? getLibraryAudioUrl(apiBase, song.id) : undefined;
                      updateBgMusic({
                        track_id: song.id === 'none' ? undefined : song.id,
                        track_title: song.title,
                        genre: song.genre,
                        bpm: song.bpm,
                        is_local: false,
                        local_uri: undefined,
                        audio_url: undefined,
                      });
                      setAuditionNote(`Selected "${song.title}" (${song.genre})`);
                      if (previewUrl) {
                        setAuditioningSongId(song.id);
                        void playAuditionSound(previewUrl, songVol || 0.6);
                      } else {
                        setAuditioningSongId(null);
                        void stopAuditionSound();
                      }
                    }}
                    style={[styles.songRowCard, active && styles.songRowCardActive]}
                  >
                    <View
                      style={[
                        styles.songArtworkTile,
                        { backgroundColor: `${accent}20`, borderColor: active ? theme.primary : `${accent}55` },
                      ]}
                    >
                      <StudioIcon
                        name={song.id === 'none' ? 'mute' : active ? 'sound' : 'audio'}
                        size={16}
                        color={active ? theme.primary : accent}
                      />
                    </View>

                    <View style={styles.songRowMeta}>
                      <View style={styles.songRowTopLine}>
                        <Text numberOfLines={1} style={styles.songTitle}>
                          {song.title}
                        </Text>
                        {active && (
                          <View style={styles.songActiveBadge}>
                            <Text style={styles.songActiveBadgeText}>Active</Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={1} style={styles.songSub}>
                        {song.bpm > 0 ? `${song.bpm} BPM · ${song.duration} · ` : ''}
                        {song.tag}
                      </Text>
                    </View>

                    {song.id !== 'none' && (
                      <View style={styles.songRowActions}>
                        <Pressable
                          testID={`song-add-${song.id}`}
                          hitSlop={6}
                          onPress={() => {
                            updateBgMusic({
                              track_id: song.id,
                              track_title: song.title,
                              genre: song.genre,
                              bpm: song.bpm,
                              is_local: false,
                              local_uri: undefined,
                              audio_url: undefined,
                            });
                            setAuditioningSongId(null);
                            void stopAuditionSound();
                            setAuditionNote(`Added "${song.title}"`);
                            setModalTab(prevModalTab);
                          }}
                          style={[styles.cueStepBtn, active && styles.miniPillActive]}
                        >
                          <StudioIcon
                            name={active ? 'check' : 'plus'}
                            size={13}
                            color={active ? '#ffffff' : theme.primary}
                          />
                        </Pressable>
                        <Pressable
                          testID={`song-audition-${song.id}`}
                          hitSlop={6}
                          onPress={() => {
                            if (isAuditioning) {
                              setAuditioningSongId(null);
                              void stopAuditionSound();
                            } else {
                              setAuditioningSongId(song.id);
                              if (apiBase) {
                                void playAuditionSound(getLibraryAudioUrl(apiBase, song.id), songVol || 0.7);
                              }
                            }
                          }}
                          style={[styles.songCircleBtn, isAuditioning && styles.songCircleBtnActive]}
                        >
                          <Text style={[styles.songMiniIconText, isAuditioning && { color: '#ffffff' }]}>
                            {isAuditioning ? '■' : '▶'}
                          </Text>
                        </Pressable>
                        <Pressable
                          testID={`song-fav-${song.id}`}
                          hitSlop={6}
                          onPress={() => toggleFavoriteSong(song.id)}
                          style={styles.songCircleBtn}
                        >
                          <Text style={[styles.songMiniIconText, isFav && { color: theme.dangerText }]}>
                            {isFav ? '♥' : '♡'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    );
  }

  function renderEffectsSection() {
    const qSfx = sfxSearch.trim().toLowerCase();
    const visibleSfx = qSfx
      ? filteredSfx.filter(
          s =>
            s.label.toLowerCase().includes(qSfx) ||
            s.cat.toLowerCase().includes(qSfx),
        )
      : filteredSfx;
    return (
      <View style={styles.sectionStack}>
        <Text style={styles.sectionLabel}>
          SFX ({visibleSfx.length})
        </Text>
        <View style={styles.searchBarRow}>
          <TextInput
            testID="sfx-search-input"
            value={sfxSearch}
            onChangeText={setSfxSearch}
            placeholder="Search whoosh, pop, bass, riser..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
          {sfxSearch.length > 0 && (
            <Pressable onPress={() => setSfxSearch('')} style={styles.clearSearchBtn}>
              <Text style={styles.clearSearchText}>Clear</Text>
            </Pressable>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
          {(['All', 'Transitions', 'Pop & UI', 'Impacts'] as const).map(cat => (
            <Pressable
              key={cat}
              onPress={() => setSfxCat(cat)}
              style={[styles.miniPill, sfxCat === cat && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, sfxCat === cat && styles.miniPillTextActive]}>
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.pillWrap}>
          {visibleSfx.map(sfx => {
            const active = (selectedSegment?.sfx_cue ?? null) === sfx.id;
            return (
              <Pressable
                key={sfx.label}
                testID={`sfx-option-${sfx.id ?? 'none'}`}
                onPress={() => handleAddSfxCue(sfx)}
                style={[styles.miniPill, active && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                  {sfx.icon} {sfx.label}
                  {sfx.durationSec > 0 ? ` (${sfx.durationSec}s)` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {sfxEvents.length > 0 && (
          <View style={styles.cuesBox}>
            <Text style={styles.sectionLabel}>Placed Audio &amp; SFX Cues ({sfxEvents.length})</Text>
            {sfxEvents.map(ev => (
              <View key={ev.event_id} testID={`sfx-cue-row-${ev.event_id}`} style={styles.cueRow}>
                <Pressable onPress={() => onSeekTo(ev.at_sec)} style={styles.cueTimePill}>
                  <Text style={styles.cueTimeText}>@{ev.at_sec.toFixed(1)}s</Text>
                </Pressable>
                <Text numberOfLines={1} style={styles.cueTitle}>
                  {ev.sfx_id === 'voiceover_rec' ? '🎙' : '⚡'} {ev.label}
                </Text>
                <Pressable
                  onPress={() => handleUpdateSfxEventVolume(ev.event_id, -0.1)}
                  style={styles.cueStepBtn}
                >
                  <Text style={styles.cueStepText}>-</Text>
                </Pressable>
                <Text style={styles.cueVolText}>{Math.round(ev.volume * 100)}%</Text>
                <Pressable
                  onPress={() => handleUpdateSfxEventVolume(ev.event_id, 0.1)}
                  style={styles.cueStepBtn}
                >
                  <Text style={styles.cueStepText}>+</Text>
                </Pressable>
                <Pressable
                  testID={`remove-sfx-${ev.event_id}`}
                  onPress={() => handleRemoveSfxEvent(ev.event_id)}
                  style={styles.cueDeleteBtn}
                >
                  <StudioIcon name="trash" size={13} color={theme.dangerText} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  function renderRecordSection() {
    const pulseScale = recordPulse.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.12],
    });
    const voTakes = sfxEvents.filter(e => e.sfx_id === 'voiceover_rec');
    const playheadPct = Math.max(0, Math.min(99, (currentTime / Math.max(0.5, safeTotalDur)) * 100));
    return (
      <View testID="voiceover-record-panel" style={styles.sectionStack}>
        {/* Visual Clip Timeline + Draggable Voiceover Lane */}
        <View style={styles.recordTimelineCard}>
          <View style={styles.multiTrackHeader}>
            <Text style={styles.multiTrackTitle}>VOICEOVER TIMELINE</Text>
            <Text style={styles.multiTrackClock}>
              {formatClock(currentTime)} / {formatClock(safeTotalDur)}
            </Text>
          </View>

          <View
            testID="record-voice-lane"
            onLayout={e => {
              const w = e.nativeEvent.layout.width;
              if (w > 40) setRecordLaneWidth(w);
            }}
            style={styles.recordVoiceLane}
          >
            {voTakes.length === 0 ? (
              <Text style={styles.laneEmptyHint}>No voiceover yet</Text>
            ) : (
              voTakes.map(ev => (
                <DraggableSfxCuePin
                  key={ev.event_id}
                  ev={ev}
                  totalDuration={safeTotalDur}
                  laneWidth={recordLaneWidth}
                  styles={styles}
                  onSeek={() => onSeekTo(ev.at_sec)}
                  onMove={nextAt => handleMoveSfxCue(ev.event_id, nextAt)}
                  onDragStateChange={setDraggingVoicePin}
                />
              ))
            )}
            <View style={[styles.lanePlayhead, { left: `${playheadPct}%` }]} />
          </View>

          {videoSegments.length > 0 && (
            <View testID="record-clips-strip" style={styles.recordClipsStrip}>
              {videoSegments.map((seg, idx) => {
                const segStart = seg.timeline_start_sec ?? 0;
                const segEnd = seg.timeline_end_sec ?? segStart + 1;
                const segDur = Math.max(0.2, segEnd - segStart);
                const pct = Math.max(14, (segDur / Math.max(0.5, safeTotalDur)) * 100);
                const activeClip = currentTime >= segStart && currentTime <= segEnd;
                const frameUrl =
                  apiBase && projectId && seg.clip_id
                    ? getClipFrameUrl(apiBase, projectId, seg.clip_id, (seg.source_start_sec ?? 0) + 0.3)
                    : '';
                return (
                  <Pressable
                    key={seg.segment_id}
                    testID={`record-clip-${seg.segment_id}`}
                    onPress={() => onSeekTo(segStart)}
                    style={[
                      styles.recordClipThumbCard,
                      { width: `${pct}%` },
                      activeClip && styles.recordClipThumbCardActive,
                    ]}
                  >
                    {frameUrl ? (
                      <Image source={{ uri: frameUrl }} style={styles.recordClipThumbImg} resizeMode="cover" />
                    ) : null}
                    <View style={styles.recordClipBadge}>
                      <Text numberOfLines={1} style={styles.videoRefClipText}>
                        C{idx + 1} · {segDur.toFixed(1)}s
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.recordCard}>
          <Modal
            visible={audioModalOpen && modalTab === 'record' && showVoTutorial}
            transparent
            animationType="fade"
            onRequestClose={() => setShowVoTutorial(false)}
          >
            <View style={styles.voTutorialOverlay}>
              <View testID="voiceover-tutorial-card" style={styles.voTutorialPopup}>
                <Animated.View style={[styles.voTutorialMicBadge, { transform: [{ scale: pulseScale }] }]}>
                  <StudioIcon name="mic" size={22} color="#ffffff" />
                </Animated.View>
                <Text style={styles.voTutorialTitle}>Voiceover Guide</Text>
                <Text style={styles.voTutorialStep}>
                  Tap clip · Read script · Tap Record
                </Text>
                <Pressable
                  testID="voiceover-tutorial-dismiss"
                  onPress={() => setShowVoTutorial(false)}
                  style={styles.voTutorialBtn}
                >
                  <StudioIcon name="check" size={14} color="#ffffff" />
                  <Text style={styles.voTutorialBtnText}>Got it</Text>
                </Pressable>
              </View>
            </View>
          </Modal>

          <View testID="voiceover-teleprompter-card" style={styles.teleprompterBox}>
            <View style={styles.teleprompterHeader}>
              <Text style={styles.teleprompterLabel}>TELEPROMPTER SCRIPT</Text>
              {!showVoTutorial && (
                <Pressable onPress={() => setShowVoTutorial(true)} style={styles.voGuideMiniBtn}>
                  <Text style={styles.voGuideMiniText}>? Guide</Text>
                </Pressable>
              )}
            </View>
            <TextInput
              testID="voiceover-teleprompter-input"
              value={teleprompterText}
              onChangeText={setTeleprompterText}
              placeholder="Type script to read while recording..."
              placeholderTextColor={theme.textMuted}
              multiline
              style={styles.teleprompterInput}
            />
          </View>

          <View style={styles.recordBarTopRow}>
            <Text style={styles.recordHeading}>
              {isRecordingVo
                ? `Recording · ${recordElapsedSec.toFixed(1)}s`
                : `Voiceover · ${currentTime.toFixed(1)}s`}
            </Text>
            <View style={styles.vuMeterRow}>
              {WAVEFORM_BARS.slice(0, 10).map((b, i) => (
                <View
                  key={`vu_${i}`}
                  style={[
                    styles.vuBar,
                    {
                      height: isRecordingVo
                        ? Math.max(6, Math.round(6 + (liveMicLevel * 18 + ((i * 5) % 10)) * 0.7))
                        : 5 + Math.round(b * 6),
                      backgroundColor: isRecordingVo ? theme.dangerText : theme.textMuted,
                    },
                  ]}
                />
              ))}
            </View>
          </View>

          <View style={styles.recordActionRow}>
            <Animated.View style={{ transform: [{ scale: pulseScale }], flex: 1 }}>
              <Pressable
                testID="voiceover-record-btn"
                onPress={handleToggleVoiceoverRecord}
                style={[styles.recordBigBtn, isRecordingVo && styles.recordBigBtnActive]}
              >
                <StudioIcon name="mic" size={16} color="#ffffff" />
                <Text style={styles.recordBigBtnText}>
                  {isRecordingVo ? `Stop (${recordElapsedSec.toFixed(1)}s)` : 'Record'}
                </Text>
              </Pressable>
            </Animated.View>
            <Pressable
              testID="voiceover-done-btn"
              onPress={() => {
                if (isRecordingVo) {
                  handleToggleVoiceoverRecord();
                }
                setAudioModalOpen(false);
              }}
              style={styles.voDoneBtn}
            >
              <StudioIcon name="check" size={16} color="#ffffff" />
              <Text style={styles.voDoneBtnText}>Done</Text>
            </Pressable>
          </View>
        </View>

        {voTakes.length > 0 && (
          <View style={styles.cuesBox}>
            <Text style={styles.sectionLabel}>Takes ({voTakes.length})</Text>
            {voTakes.map(take => (
              <View key={take.event_id} style={styles.cueRow}>
                <Pressable onPress={() => onSeekTo(take.at_sec)} style={styles.cueTimePill}>
                  <Text style={styles.cueTimeText}>@{take.at_sec.toFixed(1)}s</Text>
                </Pressable>
                <Text numberOfLines={1} style={styles.cueTitle}>
                  🎙 {take.label}
                </Text>
                {(take.local_uri || take.audio_url) && (
                  <Pressable
                    onPress={() => {
                      const uri = take.local_uri || resolveAudioMediaUrl(apiBase, take.audio_url);
                      if (uri) void playAuditionSound(uri, take.volume);
                    }}
                    style={styles.cueStepBtn}
                  >
                    <StudioIcon name="play" size={11} color={theme.primary} />
                  </Pressable>
                )}
                <Pressable
                  onPress={() => handleRemoveSfxEvent(take.event_id)}
                  style={styles.cueDeleteBtn}
                >
                  <StudioIcon name="trash" size={13} color={theme.dangerText} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  function renderAiSpeechSection() {
    const aiTakes = sfxEvents.filter(e => e.sfx_id === 'ai_speech_tts');
    const voices: Array<{ id: 'nova' | 'atlas' | 'aria' | 'echo' | 'orion'; label: string; tag: string }> = [
      { id: 'nova', label: 'Nova', tag: 'Warm Host' },
      { id: 'atlas', label: 'Atlas', tag: 'Studio Doc' },
      { id: 'aria', label: 'Aria', tag: 'Crisp Vlog' },
      { id: 'echo', label: 'Echo', tag: 'Hype Hook' },
      { id: 'orion', label: 'Orion', tag: 'Deep Bass' },
    ];
    return (
      <View testID="ai-speech-section" style={styles.sectionStack}>
        <Text style={styles.sectionLabel}>AI Speech</Text>
        <TextInput
          testID="ai-speech-input"
          value={aiSpeechText}
          onChangeText={setAiSpeechText}
          placeholder="Type script..."
          placeholderTextColor={theme.textMuted}
          multiline
          style={[styles.searchInput, styles.aiSpeechInputBox]}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
          {[
            'Wait till the end for the final glow-up!',
            'Here are 3 studio editing secrets in 15 seconds.',
            'Behind the scenes shot in crisp 4K 60fps.',
          ].map(starter => (
            <Pressable
              key={starter}
              onPress={() => setAiSpeechText(starter)}
              style={styles.miniPill}
            >
              <Text style={styles.miniPillText}>+ {starter.slice(0, 26)}…</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.sectionLabel}>Voice Persona &amp; Pace</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
          {voices.map(v => {
            const active = aiVoiceId === v.id;
            return (
              <Pressable
                key={v.id}
                testID={`ai-voice-${v.id}`}
                onPress={() => setAiVoiceId(v.id)}
                style={[styles.presetTile, active && styles.miniPillActive]}
              >
                <Text style={[styles.presetTitle, active && styles.miniPillTextActive]}>{v.label}</Text>
                <Text style={styles.presetSub}>{v.tag}</Text>
              </Pressable>
            );
          })}
          {[0.9, 1.0, 1.15].map(rt => (
            <Pressable
              key={`rate_${rt}`}
              onPress={() => setAiSpeechRate(rt)}
              style={[styles.miniPill, Math.abs(aiSpeechRate - rt) < 0.04 && styles.miniPillActive]}
            >
              <Text
                style={[
                  styles.miniPillText,
                  Math.abs(aiSpeechRate - rt) < 0.04 && styles.miniPillTextActive,
                ]}
              >
                {rt}x Pace
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Pressable
          testID="ai-speech-generate-btn"
          disabled={generatingAiSpeech}
          onPress={() => void handleGenerateAiSpeech()}
          style={[styles.recordBigBtn, generatingAiSpeech && { opacity: 0.7 }]}
        >
          <StudioIcon name="sparkles" size={16} color="#ffffff" />
          <Text style={styles.recordBigBtnText}>
            {generatingAiSpeech
              ? 'Generating Voiceover...'
              : `Generate & Add at ${currentTime.toFixed(1)}s`}
          </Text>
        </Pressable>

        {aiTakes.length > 0 && (
          <View style={styles.cuesBox}>
            <Text style={styles.sectionLabel}>AI Speech Clips ({aiTakes.length})</Text>
            {aiTakes.map(take => (
              <View key={take.event_id} style={styles.cueRow}>
                <Pressable onPress={() => onSeekTo(take.at_sec)} style={styles.cueTimePill}>
                  <Text style={styles.cueTimeText}>@{take.at_sec.toFixed(1)}s</Text>
                </Pressable>
                <Text numberOfLines={1} style={styles.cueTitle}>
                  🤖 {take.label}
                </Text>
                {take.audio_url && (
                  <Pressable
                    onPress={() => {
                      const url = resolveAudioMediaUrl(apiBase, take.audio_url);
                      if (url) void playAuditionSound(url, take.volume);
                    }}
                    style={styles.cueStepBtn}
                  >
                    <StudioIcon name="play" size={11} color={theme.primary} />
                  </Pressable>
                )}
                <Pressable
                  onPress={() => handleRemoveSfxEvent(take.event_id)}
                  style={styles.cueDeleteBtn}
                >
                  <StudioIcon name="trash" size={13} color={theme.dangerText} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  const actionTiles: Array<{ id: AudioScreenTab; icon: StudioIconName; label: string }> = [
    { id: 'music', icon: 'audio', label: 'Music' },
    { id: 'effects', icon: 'sparkles', label: 'Effect' },
    { id: 'record', icon: 'mic', label: 'Record' },
    { id: 'ai_speech', icon: 'filter', label: 'AI Speech' },
  ];

  return (
    <View style={styles.rootCard}>
      {/* Inline Audio Studio Header + Open Full Screen Modal Trigger */}
      <View style={styles.studioHeader}>
        <View style={styles.flexOne}>
          <Text style={styles.studioTitle}>Audio</Text>
        </View>
        <Pressable
          testID="open-audio-screen-btn"
          onPress={() => openAudioModalAt('music')}
          style={styles.openScreenBtn}
        >
          <StudioIcon name="maximize" size={13} color="#ffffff" />
          <Text style={styles.openScreenBtnText}>Audio Screen</Text>
        </Pressable>
      </View>

      {/* CutFit 4-Tile Audio Action Strip + Quick Standard Controls */}
      <View style={styles.audioActionStrip}>
        {actionTiles.map(tile => (
          <Pressable
            key={tile.id}
            testID={`audio-tile-${tile.id}`}
            onPress={() => openAudioModalAt(tile.id)}
            style={styles.audioActionTile}
          >
            <StudioIcon name={tile.icon} size={16} color={theme.primary} />
            <Text style={styles.audioTileLabel}>{tile.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickFilterRow}
      >
        <Pressable
          testID="audio-quick-mute-clip"
          onPress={() => setOriginalClipAudioMuted(true)}
          style={[styles.miniPill, scopeOriginalMuted && styles.miniPillActive]}
        >
          <Text style={[styles.miniPillText, scopeOriginalMuted && styles.miniPillTextActive]}>
            Mute Speaker
          </Text>
        </Pressable>
        <Pressable
          testID="audio-quick-unmute-clip"
          onPress={() => setOriginalClipAudioMuted(false)}
          style={[styles.miniPill, !scopeOriginalMuted && styles.miniPillActive]}
        >
          <Text style={[styles.miniPillText, !scopeOriginalMuted && styles.miniPillTextActive]}>
            Unmute Speaker
          </Text>
        </Pressable>
        <Pressable
          testID="audio-quick-duck-btn"
          onPress={() => {
            if (!canAudioMaster) {
              triggerAudioUpgrade('audio_duck_master', 'AI Auto-Ducking');
              return;
            }
            updateBgMusic({ duck_enabled: !(bgMusic.duck_enabled ?? true) });
          }}
          style={[
            styles.miniPill,
            (bgMusic.duck_enabled ?? true) && canAudioMaster && styles.miniPillActive,
            !canAudioMaster && styles.miniPillLocked,
          ]}
        >
          <Text style={[styles.miniPillText, (bgMusic.duck_enabled ?? true) && canAudioMaster && styles.miniPillTextActive]}>
            {canAudioMaster ? ((bgMusic.duck_enabled ?? true) ? 'Auto-Duck ON' : 'Auto-Duck OFF') : 'Auto-Duck PRO 🔒'}
          </Text>
        </Pressable>
        <Pressable
          testID="audio-quick-fade-btn"
          onPress={() => {
            const on = !(bgMusic.fade_in && bgMusic.fade_out);
            updateBgMusic({ fade_in: on, fade_out: on });
          }}
          style={[styles.miniPill, Boolean(bgMusic.fade_in && bgMusic.fade_out) && styles.miniPillActive]}
        >
          <Text style={[styles.miniPillText, Boolean(bgMusic.fade_in && bgMusic.fade_out) && styles.miniPillTextActive]}>
            {bgMusic.fade_in && bgMusic.fade_out ? 'Music Fade ON' : 'Music Fade OFF'}
          </Text>
        </Pressable>
        <Pressable
          testID="audio-quick-voicefx-btn"
          onPress={() => openAudioModalAt('voice')}
          style={styles.miniPill}
        >
          <Text style={styles.miniPillText}>Voice FX ({vocalChain.voice_fx || 'Natural'})</Text>
        </Pressable>
        {modalTab !== 'music' && (
          <Pressable
            testID="import-local-audio-btn"
            onPress={() => void handleImportLocalAudio()}
            style={styles.miniPill}
          >
            <Text style={styles.miniPillText}>+ Local Audio</Text>
          </Pressable>
        )}
      </ScrollView>

      {auditionNote ? (
        <View style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{auditionNote}</Text>
        </View>
      ) : null}

      {/* Inline controls rendered ONLY when modal is closed so testIDs stay strictly unique */}
      {!audioModalOpen && (
        <View style={styles.inlineBody}>
          {renderMultiTrackWaveform()}
          {renderMixerSection()}
          {renderVoiceFxSection()}
        </View>
      )}

      {/* Dedicated Fullscreen CutFit Audio Studio Modal */}
      <Modal
        visible={audioModalOpen}
        animationType="none"
        transparent={false}
        onRequestClose={() => setAudioModalOpen(false)}
      >
        {audioModalOpen && (
          <SafeAreaView testID="audio-studio-screen-modal" edges={['top', 'bottom']} style={styles.modalScreen}>
            {/* Top Navigation Bar with Done + Undo */}
            <View style={styles.modalTopBar}>
              <Pressable
                testID="close-audio-screen-btn"
                onPress={() => {
                  if (isRecordingVo) setIsRecordingVo(false);
                  setAudioModalOpen(false);
                  onCloseStudio?.();
                }}
                style={styles.modalBackBtn}
              >
                <StudioIcon name="check" size={14} color="#ffffff" />
                <Text style={styles.modalBackText}>Done</Text>
              </Pressable>

              <View style={styles.modalTitleWrap}>
                <Text style={styles.modalTitle}>Audio Studio</Text>
                <Text style={styles.modalSub}>{activeSongTitle}</Text>
              </View>

              <Pressable
                testID="audio-screen-undo-btn"
                disabled={!canUndo}
                onPress={() => {
                  onUndo?.();
                  setAuditionNote('Undid last edit');
                }}
                style={[styles.undoPillBtn, !canUndo && styles.undoPillDisabled]}
              >
                <StudioIcon name="undo" size={13} color={canUndo ? theme.textPrimary : theme.textMuted} />
                <Text style={[styles.undoPillText, !canUndo && { color: theme.textMuted }]}>Undo</Text>
              </Pressable>

              <Pressable
                testID="modal-audio-scope-btn"
                onPress={onToggleApplyScope}
                style={[styles.scopeBtn, applyScope === 'all' && styles.scopeBtnAll]}
              >
                <StudioIcon
                  name={applyScope === 'all' ? 'doubleCheck' : 'check'}
                  size={12}
                  color={applyScope === 'all' ? '#ffffff' : theme.primary}
                />
                <Text style={[styles.scopeBtnText, applyScope === 'all' && styles.scopeBtnTextAll]}>
                  {applyScope === 'all' ? 'All' : '1 Clip'}
                </Text>
              </Pressable>
            </View>

            {/* Dedicated Music-only screen header with Back button */}
            {modalTab === 'music' ? (
              <View style={styles.musicScreenBackBar}>
                <Pressable
                  testID="music-screen-back-btn"
                  onPress={() => setModalTab(prevModalTab)}
                  style={styles.musicScreenBackBtn}
                >
                  <StudioIcon name="arrowLeft" size={15} color={theme.textPrimary} />
                  <Text style={styles.musicScreenBackText}>Back to Audio</Text>
                </Pressable>
                <View style={styles.bottomAudioQuickRow}>
                  {(
                    [
                      { id: 'mixer', label: 'Mixer & Duck' },
                      { id: 'voice', label: 'Voice FX' },
                    ] as const
                  ).map(extra => (
                    <Pressable
                      key={extra.id}
                      testID={`audio-modal-tab-${extra.id}`}
                      onPress={() => setModalTab(extra.id)}
                      style={styles.modalTabPill}
                    >
                      <Text style={styles.modalTabText}>{extra.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <>
                <View style={styles.recordVisualStage}>
                  <Pressable
                    onPress={() => {
                      if (paused && auditioningSongId) {
                        setAuditioningSongId(null);
                        void stopAuditionSound();
                      }
                      onTogglePlayPause();
                    }}
                    style={styles.recordVisualVideoBox}
                  >
                    {proxyVideoSource ? (
                      <Video
                        source={proxyVideoSource}
                        paused={!audioModalOpen || paused}
                        muted
                        viewType={Platform.OS === 'android' ? 1 : 0}
                        disableFocus
                        mixWithOthers="mix"
                        ignoreSilentSwitch="ignore"
                        resizeMode="contain"
                        onError={() => {}}
                        style={styles.recordVisualVideo}
                      />
                    ) : (
                      <View style={styles.miniMonitorPlaceholder}>
                        <StudioIcon name={paused ? 'play' : 'pause'} size={28} color="#ffffff" />
                      </View>
                    )}
                    <View style={styles.recordStageOverlay}>
                      <Text style={styles.recordStageClock}>
                        {formatClock(currentTime)} / {formatClock(safeTotalDur)}
                      </Text>
                      <View style={styles.monitorSeekRow}>
                        <Pressable onPress={() => onSeekTo(Math.max(0, currentTime - 1))} style={styles.miniSeekBtn}>
                          <Text style={styles.miniSeekText}>-1s</Text>
                        </Pressable>
                        <View style={styles.miniPlayBtn}>
                          <StudioIcon name={paused ? 'play' : 'pause'} size={12} color="#ffffff" />
                          <Text style={styles.miniPlayText}>{paused ? 'Play' : 'Pause'}</Text>
                        </View>
                        <Pressable onPress={() => onSeekTo(Math.min(safeTotalDur, currentTime + 1))} style={styles.miniSeekBtn}>
                          <Text style={styles.miniSeekText}>+1s</Text>
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                </View>

                {/* Audio Facility Options placed directly below Video View */}
                <View style={styles.bottomAudioDockWrap}>
                  <View style={styles.bottom4OptionBar}>
                    {(
                      [
                        { id: 'music', icon: 'audio', label: 'Music' },
                        { id: 'effects', icon: 'sparkles', label: 'FX' },
                        { id: 'record', icon: 'mic', label: 'Record' },
                        { id: 'ai_speech', icon: 'filter', label: 'AI' },
                        { id: 'mixer', icon: 'sliders', label: 'Audio' },
                      ] as Array<{ id: AudioScreenTab; icon: StudioIconName; label: string }>
                    ).map(tab => {
                      const active =
                        tab.id === 'mixer'
                          ? modalTab === 'mixer' || modalTab === 'voice'
                          : modalTab === tab.id;
                      return (
                        <Pressable
                          key={tab.id}
                          testID={`audio-modal-tab-${tab.id}`}
                          onPress={() => {
                            if (tab.id === 'music') {
                              setPrevModalTab(modalTab);
                            }
                            setModalTab(tab.id);
                          }}
                          style={[styles.bottomFacilityTile, active && styles.bottomFacilityTileActive]}
                        >
                          <StudioIcon
                            name={tab.icon}
                            size={17}
                            color={active ? '#ffffff' : theme.primary}
                          />
                          <Text
                            numberOfLines={1}
                            style={[styles.bottomFacilityLabel, active && styles.bottomFacilityLabelActive]}
                          >
                            {tab.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            )}

            {auditionNote ? (
              <View style={[styles.feedbackBanner, styles.modalBanner]}>
                <Text style={styles.feedbackText}>{auditionNote}</Text>
              </View>
            ) : null}

            {/* Selected Facility Data & Controls (Bottom-anchored on Record so video stays big) */}
            <ScrollView
              scrollEnabled={!draggingVoicePin}
              style={modalTab === 'record' ? styles.modalScrollCompact : styles.modalScroll}
              contentContainerStyle={[
                styles.modalScrollContent,
                modalTab === 'record' && styles.modalScrollBottomAlign,
              ]}
              showsVerticalScrollIndicator={false}
            >
              {modalTab === 'mixer' && (
                <>
                  {renderMixerSection()}
                  {renderVoiceFxSection()}
                </>
              )}
              {modalTab === 'music' && renderMusicSection()}
              {modalTab === 'effects' && renderEffectsSection()}
              {modalTab === 'record' && renderRecordSection()}
              {modalTab === 'ai_speech' && renderAiSpeechSection()}
              {modalTab === 'voice' && renderVoiceFxSection()}
            </ScrollView>

            {/* Video Timeline at Bottom */}
            {modalTab === 'music' ? null : (
              <View style={styles.modalWaveformWrap}>
                {renderVideoTimelineStrip()}
              </View>
            )}
          </SafeAreaView>
        )}
      </Modal>
    </View>
  );
});

function createAudioStyles(t: ThemePalette) {
  return StyleSheet.create({
    rootCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: 12,
      borderWidth: 1,
      borderColor: t.border,
      gap: 10,
      ...CARD_ELEVATION,
    },
    flexOne: { flex: 1 },
    quickFilterRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
    studioHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    studioTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900' },
    studioSubtitle: { color: t.textSecondary, fontSize: 11, fontWeight: '600', marginTop: 1 },
    openScreenBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    openScreenBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    guideChip: {
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
      paddingHorizontal: 9,
      paddingVertical: 6,
    },
    guideChipActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    guideChipText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    guideChipTextActive: { color: t.primary },
    guideBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.primary,
      padding: 10,
      gap: 4,
    },
    guideTitle: { color: t.primary, fontSize: 12, fontWeight: '900' },
    guideLine: { color: t.textSecondary, fontSize: 11, lineHeight: 16 },
    audioActionStrip: { flexDirection: 'row', gap: 7 },
    audioActionTile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 9,
      paddingHorizontal: 4,
      gap: 2,
    },
    audioTileLabel: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    audioTileSub: { color: t.textMuted, fontSize: 9, fontWeight: '600' },
    feedbackBanner: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
      borderWidth: 1,
      borderRadius: RADII.sm,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    feedbackText: { color: t.primary, fontSize: 11, fontWeight: '700' },
    inlineBody: { gap: 12 },
    sectionStack: { gap: 9 },
    sectionLabel: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    horizontalRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
    multiTrackCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 9,
      gap: 6,
    },
    multiTrackHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    multiTrackTitle: { color: t.textSecondary, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
    multiTrackClock: { color: t.primary, fontSize: 11, fontWeight: '800' },
    laneContainer: { position: 'relative', gap: 6 },
    lanePlayheadTrackArea: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 58,
      right: 0,
      zIndex: 10,
    },
    lanePlayhead: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 2,
      backgroundColor: t.primary,
    },
    audioLaneRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    laneLabelBox: { width: 52 },
    laneLabelText: { color: t.textPrimary, fontSize: 9, fontWeight: '900' },
    laneSubText: { color: t.textMuted, fontSize: 9, fontWeight: '700' },
    laneWaveTrack: {
      flex: 1,
      height: 28,
      borderRadius: RADII.sm,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingHorizontal: 4,
    },
    laneMuted: { opacity: 0.45 },
    waveBar: { width: 3, borderRadius: 2 },
    laneMusicTrack: {
      flex: 1,
      height: 26,
      borderRadius: RADII.sm,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
    },
    musicSpanBar: {
      position: 'absolute',
      top: 2,
      bottom: 2,
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
      borderWidth: 1,
      borderRadius: RADII.sm,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'hidden',
    },
    musicHandleEdge: {
      width: 14,
      height: '100%',
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    musicHandleGlyph: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
    musicDragBody: {
      flex: 1,
      height: '100%',
      justifyContent: 'center',
      paddingHorizontal: 5,
    },
    musicSpanText: { color: t.primary, fontSize: 10, fontWeight: '800' },
    beatTicksRow: {
      position: 'absolute',
      bottom: 1,
      left: 0,
      right: 0,
      height: 4,
    },
    beatTickDot: {
      position: 'absolute',
      width: 2,
      height: 4,
      backgroundColor: t.primary,
    },
    laneSfxTrack: {
      flex: 1,
      height: 26,
      borderRadius: RADII.sm,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'center',
      position: 'relative',
      paddingHorizontal: 6,
    },
    laneEmptyHint: { color: t.textMuted, fontSize: 10, fontWeight: '600', paddingHorizontal: 4 },
    sfxPinChip: {
      position: 'absolute',
      top: 3,
      bottom: 3,
      maxWidth: 96,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.sm,
      paddingHorizontal: 5,
      justifyContent: 'center',
    },
    sfxPinVoiceover: { backgroundColor: t.dangerBg, borderColor: t.dangerText },
    sfxPinText: { color: t.textPrimary, fontSize: 9, fontWeight: '800' },
    presetTile: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 11,
      paddingVertical: 8,
      minWidth: 116,
    },
    presetTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    presetSub: { color: t.textMuted, fontSize: 10, marginTop: 1 },
    audioInfoCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: t.surfaceSubtle,
      padding: 10,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
    },
    audioTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    audioVal: { color: t.successText, fontSize: 11, fontWeight: '800' },
    actionPill: {
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 6,
    },
    actionPillDanger: { backgroundColor: t.dangerText },
    actionPillText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    miniPill: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    miniPillActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    miniPillDanger: { backgroundColor: t.dangerBg, borderColor: t.dangerText },
    miniPillText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    miniPillTextActive: { color: t.primary, fontWeight: '800' },
    miniPillDangerText: { color: t.dangerText, fontWeight: '800' },
    miniPillLocked: { opacity: 0.68 },
    lockedControlRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    planLockBadge: {
      backgroundColor: 'rgba(245,158,11,0.16)',
      borderColor: 'rgba(245,158,11,0.45)',
      borderWidth: 1,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    planLockBadgeText: { color: '#f59e0b', fontSize: 10, fontWeight: '900' },
    fadeDurRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    fadeDurLabel: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    timingBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 9,
      gap: 7,
    },
    timingMeta: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    trimControlsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    trimBtn: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    trimBtnText: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    localAudioBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.primary,
      padding: 10,
    },
    localAudioTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    localAudioSub: { color: t.textSecondary, fontSize: 11, marginTop: 1 },
    importAudioBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    importAudioBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    searchBarRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    searchInput: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      fontSize: 12,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    clearSearchBtn: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    clearSearchText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    songList: { gap: 8 },
    activeTrackHero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.surfaceElevated,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
    },
    activeArtBox: {
      width: 44,
      height: 44,
      borderRadius: RADII.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    activeTrackTitle: { color: t.textPrimary, fontSize: 14, fontWeight: '900' },
    activeMetaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4 },
    metaChip: {
      backgroundColor: t.surface,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    metaChipText: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    heroActionBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroActionBtnActive: { backgroundColor: t.dangerText },
    timingTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    trimControlsScroll: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
    songRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.surfaceSubtle,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
    },
    songRowCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    songArtworkTile: {
      width: 40,
      height: 40,
      borderRadius: RADII.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    songRowMeta: { flex: 1, gap: 2 },
    songRowTopLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    songActiveBadge: {
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 6,
      paddingVertical: 1.5,
    },
    songActiveBadgeText: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
    songRowActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    songCircleBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    songCircleBtnActive: { backgroundColor: t.primary, borderColor: t.primary },
    songTitle: { color: t.textPrimary, fontSize: 13, fontWeight: '800', flexShrink: 1 },
    songMiniIconText: { color: t.textSecondary, fontSize: 12, fontWeight: '800' },
    songSub: { color: t.textSecondary, fontSize: 11 },
    miniMonitorFrameCompact: { width: 64, height: 74 },
    compactWaveformBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginHorizontal: 14,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    compactWaveformText: { color: t.textSecondary, fontSize: 11, fontWeight: '700', flex: 1 },
    compactWaveformToggle: { color: t.primary, fontSize: 11, fontWeight: '900' },
    collapseWaveBtn: { alignSelf: 'flex-end', paddingTop: 4, paddingHorizontal: 4 },
    cuesBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 9,
      gap: 6,
    },
    cueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surface,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      padding: 6,
    },
    cueTimePill: {
      backgroundColor: t.primarySoft,
      borderRadius: RADII.sm,
      paddingHorizontal: 6,
      paddingVertical: 3,
    },
    cueTimeText: { color: t.primary, fontSize: 10, fontWeight: '900' },
    cueTitle: { flex: 1, color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    cueStepBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cueStepText: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    cueVolText: { color: t.textSecondary, fontSize: 10, fontWeight: '800', width: 34, textAlign: 'center' },
    cueDeleteBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.dangerBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recordCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
      gap: 8,
    },
    recordBarTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    recordHeading: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    recordSub: { color: t.textSecondary, fontSize: 11, textAlign: 'center', lineHeight: 16 },
    vuMeterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      height: 18,
    },
    vuBar: { width: 4, borderRadius: 2 },
    recordBigBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 18,
      paddingVertical: 10,
    },
    recordBigBtnActive: { backgroundColor: t.dangerText },
    recordBigBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
    modalScreen: {
      flex: 1,
      backgroundColor: t.bg,
    },
    modalTopBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      gap: 10,
    },
    modalBackBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    modalBackText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
    modalTitleWrap: { flex: 1 },
    modalTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900' },
    modalSub: { color: t.textSecondary, fontSize: 11, fontWeight: '600' },
    scopeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    scopeBtnAll: { backgroundColor: t.primary, borderColor: t.primary },
    scopeBtnText: { color: t.primary, fontSize: 11, fontWeight: '800' },
    scopeBtnTextAll: { color: '#ffffff' },
    modalMonitorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 12,
    },
    miniMonitorFrame: {
      width: 92,
      height: 116,
      borderRadius: RADII.md,
      backgroundColor: '#000000',
      overflow: 'hidden',
      position: 'relative',
      borderWidth: 1,
      borderColor: t.border,
    },
    miniMonitorVideo: { width: '100%', height: '100%' },
    miniMonitorPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    miniMonitorBadge: {
      position: 'absolute',
      right: 6,
      bottom: 6,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: 'rgba(0,0,0,0.65)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    monitorMetaBox: { flex: 1, gap: 6 },
    monitorTimer: { color: t.textPrimary, fontSize: 16, fontWeight: '900' },
    monitorDetail: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    monitorSeekRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
    miniSeekBtn: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    miniSeekText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    miniPlayBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    miniPlayText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    laneSmRow: { flexDirection: 'row', gap: 4, marginTop: 2 },
    smBtn: {
      width: 20,
      height: 16,
      borderRadius: 4,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smBtnSolo: { backgroundColor: t.primary, borderColor: t.primary },
    smBtnMute: { backgroundColor: t.dangerText, borderColor: t.dangerText },
    smBtnText: { color: t.textMuted, fontSize: 8.5, fontWeight: '900' },
    smBtnTextActive: { color: '#ffffff' },
    eqVizBox: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-around',
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 10,
      paddingHorizontal: 12,
      height: 82,
    },
    eqBandCol: { alignItems: 'center', gap: 4, flex: 1 },
    eqBarShell: {
      width: 14,
      height: 44,
      borderRadius: 7,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    eqBarFill: { width: '100%', backgroundColor: t.primary, borderRadius: 7 },
    eqFreqLabel: { color: t.textMuted, fontSize: 9, fontWeight: '800' },
    voTutorialOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.65)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    voTutorialPopup: {
      width: '100%',
      maxWidth: 300,
      backgroundColor: t.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.primary,
      padding: 18,
      alignItems: 'center',
      gap: 10,
    },
    voTutorialCard: {
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.primary,
      padding: 10,
      marginBottom: 8,
    },
    voTutorialHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    voTutorialMicBadge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    voTutorialTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    voTutorialStep: { color: t.textSecondary, fontSize: 10, marginTop: 2, lineHeight: 14 },
    voTutorialBtn: {
      backgroundColor: t.primary,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    },
    voTutorialBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    teleprompterBox: {
      backgroundColor: t.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      padding: 8,
      marginBottom: 8,
    },
    teleprompterHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    teleprompterLabel: { color: t.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
    voGuideMiniBtn: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: t.surfaceElevated,
    },
    voGuideMiniText: { color: t.primary, fontSize: 10, fontWeight: '700' },
    teleprompterInput: {
      color: t.textPrimary,
      fontSize: 13,
      fontWeight: '600',
      minHeight: 42,
      maxHeight: 84,
      textAlignVertical: 'top',
      padding: 0,
    },
    recordActionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
    voDoneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      backgroundColor: t.primary,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 12,
    },
    voDoneBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
    musicScreenBackBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      marginBottom: 6,
    },
    musicScreenBackBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.surfaceElevated,
    },
    musicScreenBackText: { color: t.textPrimary, fontSize: 12, fontWeight: '700' },
    musicScreenTitle: { color: t.textPrimary, fontSize: 14, fontWeight: '800' },
    modalWaveformWrap: { paddingHorizontal: 14, marginBottom: 6 },
    modalBanner: { marginHorizontal: 14, marginBottom: 6 },
    modalTabsBar: {
      flexDirection: 'row',
      paddingHorizontal: 14,
      gap: 6,
      marginBottom: 8,
      flexWrap: 'wrap',
    },
    modalTabPill: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    modalTabPillActive: { backgroundColor: t.primary, borderColor: t.primary },
    modalTabText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    modalTabTextActive: { color: '#ffffff' },
    modalScroll: { flex: 1 },
    modalScrollContent: { paddingHorizontal: 14, paddingBottom: 20 },
    undoPillBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    undoPillDisabled: { opacity: 0.42 },
    undoPillText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    sfxPinAiSpeech: { backgroundColor: '#7c3aed', borderColor: '#c4b5fd' },
    videoRefStreamRow: {
      flex: 1,
      flexDirection: 'row',
      gap: 3,
      height: 26,
      backgroundColor: t.bg,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      overflow: 'hidden',
    },
    videoRefClipBlock: {
      backgroundColor: t.surfaceElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    videoRefClipText: { color: t.textSecondary, fontSize: 9, fontWeight: '800' },
    aiSpeechInputBox: {
      minHeight: 62,
      textAlignVertical: 'top',
      paddingTop: 9,
      paddingBottom: 9,
    },
    modalScrollCompact: { flexGrow: 0, maxHeight: 330 },
    modalScrollBottomAlign: { flexGrow: 1, justifyContent: 'flex-end' },
    bottomAudioDockWrap: {
      backgroundColor: t.surface,
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: Platform.OS === 'android' ? 18 : 12,
      gap: 7,
    },
    bottomAudioQuickRow: { flexDirection: 'row', gap: 6 },
    bottom4OptionBar: { flexDirection: 'row', gap: 6 },
    bottomFacilityTile: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 9,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    bottomFacilityTileActive: {
      backgroundColor: t.primary,
      borderColor: t.primary,
    },
    bottomFacilityLabel: { color: t.textSecondary, fontSize: 10, fontWeight: '900' },
    bottomFacilityLabelActive: { color: '#ffffff' },
    musicSourceTabs: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      padding: 3,
      gap: 4,
    },
    musicSourceTab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    musicSourceTabActive: { backgroundColor: t.primary },
    musicSourceTabText: { color: t.textSecondary, fontSize: 12, fontWeight: '800' },
    musicSourceTabTextActive: { color: '#ffffff' },
    emptyRecordList: {
      padding: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
    },
    recordVisualStage: {
      flex: 1,
      minHeight: 190,
      paddingHorizontal: 14,
      paddingTop: 8,
      paddingBottom: 6,
    },
    recordVisualVideoBox: {
      flex: 1,
      minHeight: 185,
      borderRadius: RADII.md,
      backgroundColor: '#000000',
      overflow: 'hidden',
      position: 'relative',
      borderWidth: 1,
      borderColor: t.border,
    },
    recordVisualVideo: { width: '100%', height: '100%' },
    recordStageOverlay: {
      position: 'absolute',
      left: 8,
      right: 8,
      bottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(0,0,0,0.58)',
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    recordStageClock: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
    recordTimelineCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 9,
      gap: 6,
    },
    recordVoiceLane: {
      height: 28,
      borderRadius: RADII.sm,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'center',
      position: 'relative',
      paddingHorizontal: 6,
    },
    recordClipsStrip: {
      flexDirection: 'row',
      height: 44,
      borderRadius: RADII.sm,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
      gap: 2,
      padding: 2,
    },
    recordClipThumbCard: {
      height: '100%',
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      position: 'relative',
      justifyContent: 'flex-end',
    },
    recordClipThumbCardActive: { borderColor: t.primary, borderWidth: 1.5 },
    recordClipThumbImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    recordClipBadge: {
      backgroundColor: 'rgba(0,0,0,0.62)',
      paddingHorizontal: 4,
      paddingVertical: 1,
    },
  });
}
