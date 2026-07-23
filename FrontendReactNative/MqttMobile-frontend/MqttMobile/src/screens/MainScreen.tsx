import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Alert, SafeAreaView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SavedDevice, deviceStorage } from '../services/deviceStorage';
import { theme } from '../theme';

interface Props {
  navigation: any;
}

export default function MainScreen({ navigation }: Props) {
  const [devices, setDevices] = useState<SavedDevice[]>([]);

  // Osvježi listu svaki put kad se ekran fokusira (npr. nakon dodavanja uredjaja)
  useFocusEffect(
    useCallback(() => {
      deviceStorage.getAll().then(setDevices);
    }, [])
  );

  const handleDelete = (username: string, label: string) => {
    Alert.alert(
      'Ukloni uredjaj',
      `Da li si siguran da želiš ukloniti "${label}"?`,
      [
        { text: 'Odustani', style: 'cancel' },
        {
          text: 'Ukloni',
          style: 'destructive',
          onPress: async () => {
            await deviceStorage.remove(username);
            setDevices(prev => prev.filter(d => d.username !== username));
          },
        },
      ]
    );
  };

  const renderDevice = ({ item }: { item: SavedDevice }) => (
    <TouchableOpacity
      style={styles.deviceCard}
      onPress={() => navigation.navigate('Measurements', { device: item })}
      onLongPress={() => handleDelete(item.username, item.label)}
      activeOpacity={0.7}
    >
      <View style={styles.deviceIcon}>
        <Text style={styles.deviceIconText}>📡</Text>
      </View>
      <View style={styles.deviceInfo}>
        <Text style={styles.deviceLabel}>{item.label}</Text>
        <Text style={styles.deviceUsername}>{item.username}</Text>
      </View>
      <View style={styles.chevron}>
        <Text style={styles.chevronText}>›</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>Moji uredjaji</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('AddDevice')}
          activeOpacity={0.8}
        >
          <Text style={styles.addBtnText}>+ Dodaj</Text>
        </TouchableOpacity>
      </View>

      {devices.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>📡</Text>
          <Text style={styles.emptyTitle}>Nema uredjaja</Text>
          <Text style={styles.emptyText}>
            Dodaj uredjaj unosom korisničkih podataka koji su priloženi uz uredjaj.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => navigation.navigate('AddDevice')}
            activeOpacity={0.8}
          >
            <Text style={styles.emptyBtnText}>Dodaj prvi uredjaj</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={devices}
          keyExtractor={item => item.username}
          renderItem={renderDevice}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      {devices.length > 0 && (
        <Text style={styles.hint}>Dugi pritisak na uredjaj za uklanjanje</Text>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  heading: {
    fontSize: theme.font.sizes.xl,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  addBtn: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
  },
  addBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: theme.font.sizes.sm,
  },
  list: {
    padding: theme.spacing.lg,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  deviceIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.accentDim,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deviceIconText: {
    fontSize: 20,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceLabel: {
    fontSize: theme.font.sizes.md,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  deviceUsername: {
    fontSize: theme.font.sizes.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  chevron: {
    padding: 4,
  },
  chevronText: {
    fontSize: 22,
    color: theme.colors.textSecondary,
  },
  separator: {
    height: theme.spacing.sm,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  emptyIcon: {
    fontSize: 52,
    marginBottom: theme.spacing.sm,
  },
  emptyTitle: {
    fontSize: theme.font.sizes.lg,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  emptyText: {
    fontSize: theme.font.sizes.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyBtn: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.sm,
  },
  emptyBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: theme.font.sizes.md,
  },
  hint: {
    textAlign: 'center',
    color: theme.colors.textSecondary,
    fontSize: theme.font.sizes.xs,
    paddingBottom: theme.spacing.lg,
  },
});
