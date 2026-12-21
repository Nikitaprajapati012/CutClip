import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  hasNativeMediaBrowser,
  queryDeviceMedia,
  type DeviceMediaItem,
  type MediaFilterType,
} from '../services/audioBridge';
import { ensureMediaReadWritePermissions } from '../services/storage';
import { CARD_ELEVATION, RADII, type ThemePalette } from '../theme/tokens';
import { StudioIcon } from './StudioIcon';

interface Props {
  visible: boolean;
  theme: ThemePalette;
  initialTab?: MediaFilterType;
  onClose: () => void;
  onConfirmSelection: (items: DeviceMediaItem[]) => void;
  onOpenSystemPicker: (filter: MediaFilterType) => void;
  onError: (msg: string) => void;
}

function formatVideoDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function DeviceMediaBrowserModal({
  visible,
  theme,
  initialTab = 'all',
  onClose,
  onConfirmSelection,
  onOpenSystemPicker,
  onError,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [activeTab, setActiveTab] = useState<MediaFilterType>(initialTab);
  const [allItems, setAllItems] = useState<DeviceMediaItem[]>([]);
  const [selectedUris, setSelectedUris] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) {
      setSelectedUris([]);
      return;
    }
    setActiveTab(initialTab);
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const ok = await ensureMediaReadWritePermissions('all');
        if (!ok) {
          onError('Storage read & write permission is required to select media.');
        }
        if (hasNativeMediaBrowser()) {
          const rows = await queryDeviceMedia('all', 180);
          if (!cancelled) setAllItems(rows);
        } else if (!cancelled) {
          setAllItems([]);
        }
      } catch (err) {
        if (!cancelled) {
          onError(err instanceof Error ? err.message : 'Unable to load device media.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, initialTab, onError]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'video') {
      return allItems.filter(it => it.mediaKind === 'video');
    }
    if (activeTab === 'photo') {
      return allItems.filter(it => it.mediaKind === 'photo');
    }
    return allItems;
  }, [allItems, activeTab]);

  const counts = useMemo(() => {
    let video = 0;
    let photo = 0;
    for (const it of allItems) {
      if (it.mediaKind === 'video') video += 1;
      else photo += 1;
    }
    return { all: allItems.length, video, photo };
  }, [allItems]);

  function toggleSelect(uri: string) {
    setSelectedUris(curr =>
      curr.includes(uri) ? curr.filter(u => u !== uri) : [...curr, uri],
    );
  }

  function handleConfirm() {
    const byUri = new Map(allItems.map(it => [it.uri, it]));
    const ordered = selectedUris
      .map(u => byUri.get(u))
      .filter((it): it is DeviceMediaItem => Boolean(it));
    if (ordered.length === 0) return;
    onConfirmSelection(ordered);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      {visible && (
        <SafeAreaView testID="device-media-browser-modal" edges={['top', 'bottom']} style={styles.screen}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              testID="close-media-browser-btn"
              onPress={onClose}
              style={styles.iconBtn}
            >
              <StudioIcon name="close" size={16} color={theme.textPrimary} />
            </Pressable>
            <Text style={styles.title}>Select Media</Text>
            <Pressable
              testID="media-browser-system-btn"
              onPress={() => onOpenSystemPicker(activeTab)}
              style={styles.filesBtn}
            >
              <StudioIcon name="folder" size={14} color={theme.primary} />
              <Text style={styles.filesBtnText}>Files</Text>
            </Pressable>
            <Pressable
              testID="media-browser-confirm-btn"
              disabled={selectedUris.length === 0}
              onPress={handleConfirm}
              style={[
                styles.nextBtn,
                selectedUris.length === 0 && styles.nextBtnDisabled,
              ]}
            >
              <Text style={styles.nextBtnText}>
                Next{selectedUris.length > 0 ? ` (${selectedUris.length})` : ''}
              </Text>
            </Pressable>
          </View>

          {/* 3-Tab Bar: All | Video | Photo */}
          <View testID="media-browser-tabs" style={styles.tabBar}>
            {(
              [
                { id: 'all', label: 'All', count: counts.all },
                { id: 'video', label: 'Video', count: counts.video },
                { id: 'photo', label: 'Photo', count: counts.photo },
              ] as Array<{ id: MediaFilterType; label: string; count: number }>
            ).map(tab => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  testID={`media-filter-${tab.id}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                    {allItems.length > 0 ? ` (${tab.count})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Media Grid Below */}
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : filteredItems.length === 0 ? (
            <View style={styles.centerBox}>
              <StudioIcon
                name={activeTab === 'photo' ? 'camera' : 'film'}
                size={34}
                color={theme.textMuted}
              />
              <Text style={styles.emptyText}>
                {activeTab === 'photo'
                  ? 'No photos found'
                  : activeTab === 'video'
                    ? 'No videos found'
                    : 'No media found'}
              </Text>
              <Pressable
                testID="media-browser-fallback-btn"
                onPress={() => onOpenSystemPicker(activeTab)}
                style={styles.fallbackBtn}
              >
                <Text style={styles.fallbackBtnText}>Browse Device Library</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              testID="media-browser-grid"
              data={filteredItems}
              keyExtractor={item => item.uri}
              numColumns={3}
              contentContainerStyle={styles.gridContent}
              columnWrapperStyle={styles.gridRow}
              renderItem={({ item }) => {
                const selIdx = selectedUris.indexOf(item.uri);
                const selected = selIdx >= 0;
                return (
                  <Pressable
                    testID={`media-grid-item-${item.mediaKind}`}
                    onPress={() => toggleSelect(item.uri)}
                    style={[styles.gridTile, selected && styles.gridTileSelected]}
                  >
                    <Image
                      source={{ uri: item.uri }}
                      style={styles.gridThumb}
                      resizeMode="cover"
                    />
                    <View
                      style={[
                        styles.orderCircle,
                        selected && styles.orderCircleActive,
                      ]}
                    >
                      {selected ? (
                        <Text style={styles.orderNum}>{selIdx + 1}</Text>
                      ) : null}
                    </View>
                    <View style={styles.kindBadge}>
                      <Text style={styles.kindBadgeText}>
                        {item.mediaKind === 'video'
                          ? formatVideoDuration(item.duration)
                          : 'PHOTO'}
                      </Text>
                    </View>
                  </Pressable>
                );
              }}
            />
          )}
        </SafeAreaView>
      )}
    </Modal>
  );
}

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: t.bg,
      paddingTop: Platform.OS === 'android' ? Math.max(8, (StatusBar.currentHeight ?? 24) * 0.25) : 0,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 16,
      fontWeight: '900',
    },
    filesBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    filesBtnText: {
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '800',
    },
    nextBtn: {
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 15,
      paddingVertical: 8,
      ...CARD_ELEVATION,
    },
    nextBtnDisabled: {
      opacity: 0.45,
    },
    nextBtnText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '900',
    },
    tabBar: {
      flexDirection: 'row',
      marginHorizontal: 14,
      marginVertical: 10,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      padding: 3,
      gap: 4,
    },
    tabItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: RADII.pill,
    },
    tabItemActive: {
      backgroundColor: t.primary,
    },
    tabText: {
      color: t.textSecondary,
      fontSize: 12,
      fontWeight: '800',
    },
    tabTextActive: {
      color: '#ffffff',
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
    },
    emptyText: {
      color: t.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    fallbackBtn: {
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 18,
      paddingVertical: 11,
    },
    fallbackBtnText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '900',
    },
    gridContent: {
      paddingHorizontal: 12,
      paddingBottom: 24,
      gap: 6,
    },
    gridRow: {
      gap: 6,
    },
    gridTile: {
      flex: 1 / 3,
      aspectRatio: 0.85,
      borderRadius: RADII.md,
      overflow: 'hidden',
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.5,
      borderColor: 'transparent',
      position: 'relative',
    },
    gridTileSelected: {
      borderColor: t.primary,
    },
    gridThumb: {
      width: '100%',
      height: '100%',
    },
    orderCircle: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: '#ffffff',
      backgroundColor: 'rgba(15, 23, 42, 0.45)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    orderCircleActive: {
      backgroundColor: t.primary,
      borderColor: '#ffffff',
    },
    orderNum: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '900',
    },
    kindBadge: {
      position: 'absolute',
      bottom: 5,
      right: 5,
      backgroundColor: 'rgba(2, 6, 23, 0.72)',
      borderRadius: 5,
      paddingHorizontal: 5,
      paddingVertical: 2,
    },
    kindBadgeText: {
      color: '#f8fafc',
      fontSize: 10,
      fontWeight: '800',
    },
  });
