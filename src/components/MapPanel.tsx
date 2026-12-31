import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

import type { Theme } from '../theme';

/**
 * Placeholder map panel for the HUD split layout.
 * 
 * This is a UI-only component. Replace the content with a real map
 * integration later without touching the right-side car data panel.
 */
export function MapPanel({ theme, style }: { theme: Theme; style?: any }) {
  return (
    <View style={style}>
      <View style={styles.grid}>
        {Array.from({ length: 144 }).map((_, i) => (
          <View key={i} style={styles.gridCell} />
        ))}
      </View>
      <View style={styles.labelContainer}>
        <Text style={styles.label}>MAPS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridCell: {
    position: 'absolute',
    width: 2,
    height: 2,
    backgroundColor: '#1a1a1a',
  },
  labelContainer: {
    position: 'absolute',
    bottom: 16,
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontFamily: 'Rajdhani_600SemiBold',
    letterSpacing: 2,
    color: '#888888',
  },
});