import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  SafeAreaView, ActivityIndicator, TouchableOpacity, RefreshControl, Dimensions,
} from 'react-native';
import { measurementsApi, Measurement } from '../services/api';
import { SavedDevice } from '../services/deviceStorage';
import { theme } from '../theme';

interface Props {
  route: { params: { device: SavedDevice } };
  navigation: any;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_HEIGHT = 160;
const CHART_PADDING = { top: 16, bottom: 24, left: 8, right: 8 };

// Custom SVG chart — nema vanjskih biblioteka
function LineChartSVG({ values }: { values: number[] }) {
  if (values.length < 2) return null;

  const w = SCREEN_WIDTH - theme.spacing.lg * 2 - theme.spacing.md * 2;
  const h = CHART_HEIGHT;
  const pt = CHART_PADDING.top;
  const pb = CHART_PADDING.bottom;
  const pl = CHART_PADDING.left;
  const pr = CHART_PADDING.right;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const toX = (i: number) => pl + (i / (values.length - 1)) * (w - pl - pr);
  const toY = (v: number) => pt + (1 - (v - min) / range) * (h - pt - pb);

  // Polyline points
  const points = values.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');

  // Area fill path
  const areaPath = [
    `M ${toX(0)},${toY(values[0])}`,
    ...values.slice(1).map((v, i) => `L ${toX(i + 1)},${toY(v)}`),
    `L ${toX(values.length - 1)},${h - pb}`,
    `L ${toX(0)},${h - pb}`,
    'Z',
  ].join(' ');

  // Y axis labels (3 vrijednosti)
  const yLabels = [max, (max + min) / 2, min];

  // X axis labels (prikaži 4 ravnomjerno)
  const xIdxs = [0, Math.floor(values.length / 3), Math.floor((2 * values.length) / 3), values.length - 1];

  return (
    <View style={{ width: w, height: h }}>
      {/* SVG via inline drawing — koristimo View + absolutne pozicije */}
      {/* Y grid lines */}
      {yLabels.map((label, i) => {
        const y = toY(label);
        return (
          <View key={i} style={[styles.gridLine, { top: y }]}>
            <Text style={styles.yLabel}>{label.toFixed(1)}</Text>
            <View style={styles.gridLineBar} />
          </View>
        );
      })}

      {/* Dots na svakoj tački */}
      {values.map((v, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { left: toX(i) - 3, top: toY(v) - 3 },
          ]}
        />
      ))}

      {/* Linija između tačaka — crtamo kao niz malih segmenata */}
      {values.slice(1).map((v, i) => {
        const x1 = toX(i), y1 = toY(values[i]);
        const x2 = toX(i + 1), y2 = toY(v);
        const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x1,
              top: y1 - 1,
              width: length,
              height: 2,
              backgroundColor: theme.colors.accent,
              transform: [{ rotate: `${angle}deg` }],
              transformOrigin: '0 50%',
            }}
          />
        );
      })}

      {/* X axis labels */}
      {xIdxs.map((idx) => (
        <Text
          key={idx}
          style={[styles.xLabel, { left: toX(idx) - 20, top: h - pb + 4 }]}
        >
          {idx + 1}
        </Text>
      ))}
    </View>
  );
}

export default function MeasurementsScreen({ route, navigation }: Props) {
  const { device } = route.params;
  const [latest, setLatest] = useState<Measurement | null>(null);
  const [history, setHistory] = useState<Measurement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: device.label });
  }, [device]);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [latestRes, historyRes] = await Promise.all([
        measurementsApi.getLatest(device.token),
        measurementsApi.getHistory(device.token, 50),
      ]);
      setLatest(latestRes[0] ?? null);
      setHistory(historyRes.reverse());
    } catch {
      setError('Nije moguće učitati mjerenja. Provjeri konekciju.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [device.token]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const formatDate = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleDateString('bs-BA', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const chartValues = history.slice(-20).map(m => m.value);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />}
      >
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={fetchData}>
              <Text style={styles.retryText}>Pokušaj ponovo</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Trenutna vrijednost */}
        <View style={styles.currentCard}>
          <Text style={styles.currentLabel}>Trenutna vrijednost</Text>
          {latest ? (
            <>
              <View style={styles.currentValueRow}>
                <Text style={styles.currentValue}>{latest.value.toFixed(1)}</Text>
                <Text style={styles.currentUnit}>{latest.unit}</Text>
              </View>
              <Text style={styles.currentTime}>
                {formatDate(latest.timestamp)} u {formatTime(latest.timestamp)}
              </Text>
            </>
          ) : (
            <Text style={styles.noData}>Još nema mjerenja</Text>
          )}
        </View>

        {/* Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.sectionTitle}>Historija mjerenja</Text>
          {chartValues.length > 1 ? (
            <>
              <Text style={styles.chartSubtitle}>Posljednjih {chartValues.length} mjerenja</Text>
              <View style={styles.chartWrap}>
                <LineChartSVG values={chartValues} />
              </View>
            </>
          ) : (
            <Text style={styles.noData}>Potrebno je barem 2 mjerenja za prikaz grafa.</Text>
          )}
        </View>

        {/* Lista zadnjih mjerenja */}
        {history.length > 0 && (
          <View style={styles.listCard}>
            <Text style={styles.sectionTitle}>Zadnja mjerenja</Text>
            {[...history].reverse().slice(0, 10).map((m, i) => (
              <View key={m.id} style={[styles.row, i > 0 && styles.rowBorder]}>
                <Text style={styles.rowValue}>
                  {m.value.toFixed(1)} <Text style={styles.rowUnit}>{m.unit}</Text>
                </Text>
                <Text style={styles.rowTime}>
                  {formatDate(m.timestamp)}, {formatTime(m.timestamp)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  centered: { flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.md },
  errorBox: { backgroundColor: '#3B1515', borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs },
  errorText: { color: theme.colors.danger, fontSize: theme.font.sizes.sm },
  retryText: { color: theme.colors.accent, fontSize: theme.font.sizes.sm, fontWeight: '600' },
  currentCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, alignItems: 'center', gap: theme.spacing.xs },
  currentLabel: { fontSize: theme.font.sizes.sm, color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '600' },
  currentValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  currentValue: { fontSize: 56, fontWeight: '700', color: theme.colors.accent, lineHeight: 64 },
  currentUnit: { fontSize: theme.font.sizes.xl, color: theme.colors.textSecondary, marginBottom: 10, fontWeight: '500' },
  currentTime: { fontSize: theme.font.sizes.sm, color: theme.colors.textSecondary },
  noData: { fontSize: theme.font.sizes.md, color: theme.colors.textSecondary, textAlign: 'center', paddingVertical: theme.spacing.md },
  chartCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.md, gap: theme.spacing.sm },
  sectionTitle: { fontSize: theme.font.sizes.md, fontWeight: '700', color: theme.colors.textPrimary, paddingHorizontal: theme.spacing.xs },
  chartSubtitle: { fontSize: theme.font.sizes.xs, color: theme.colors.textSecondary, paddingHorizontal: theme.spacing.xs },
  chartWrap: { paddingVertical: theme.spacing.sm, overflow: 'hidden' },
  gridLine: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  gridLineBar: { flex: 1, height: 1, backgroundColor: theme.colors.border, opacity: 0.5 },
  yLabel: { fontSize: 9, color: theme.colors.textSecondary, width: 28, textAlign: 'right', marginRight: 4 },
  xLabel: { position: 'absolute', fontSize: 9, color: theme.colors.textSecondary, width: 40, textAlign: 'center' },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.accent },
  listCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.md, gap: theme.spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: theme.spacing.sm },
  rowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border },
  rowValue: { fontSize: theme.font.sizes.md, fontWeight: '600', color: theme.colors.textPrimary },
  rowUnit: { color: theme.colors.textSecondary, fontWeight: '400' },
  rowTime: { fontSize: theme.font.sizes.sm, color: theme.colors.textSecondary },
});
