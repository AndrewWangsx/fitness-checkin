import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar,
  TouchableOpacity, ScrollView, Platform, Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { getTypeColor } from '../utils/typeColors';
import { loadTodos, loadCheckins, exportData, clearAllData, formatDate, loadFitnessTypes } from '../store/storage';

function ProgressBar({ value, total, color }) {
  const pct = total > 0 ? Math.min(value / total, 1) : 0;
  return (
    <View style={pb.track}>
      <View style={[pb.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}
const pb = StyleSheet.create({
  track: { height: 6, backgroundColor: Colors.bg, borderRadius: 3, overflow: 'hidden', flex: 1 },
  fill: { height: '100%', borderRadius: 3 },
});

export default function StatsScreen({ navigation }) {
  const [todos, setTodos] = useState([]);
  const [checkins, setCheckins] = useState({});
  const [fitnessTypes, setFitnessTypes] = useState([]);

  const load = useCallback(async () => {
    const [t, c, types] = await Promise.all([loadTodos(), loadCheckins(), loadFitnessTypes()]);
    setTodos(t);
    setCheckins(c);
    setFitnessTypes(types);
  }, []);

  useFocusEffect(load);

  const totalTodos = todos.length;
  const completedTodos = todos.filter(t => t.completed).length;
  const completionRate = totalTodos > 0 ? Math.round(completedTodos / totalTodos * 100) : 0;

  const typeStats = fitnessTypes.map(type => {
    const list = todos.filter(t => t.type === type);
    return { type, total: list.length, done: list.filter(t => t.completed).length };
  }).filter(s => s.total > 0);

  const totalCheckins = Object.keys(checkins).length;
  const makeupCheckins = Object.values(checkins).filter(c => c.isMakeup).length;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    return { date: formatDate(d), label: `${d.getMonth() + 1}/${d.getDate()}`, checked: !!checkins[formatDate(d)] };
  });

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = formatDate(new Date(Date.now() - i * 86400000));
    if (checkins[d]) streak++; else break;
  }

  let bestStreak = 0, cur = 0, prevDate = null;
  for (const d of Object.keys(checkins).sort()) {
    cur = prevDate && (new Date(d) - new Date(prevDate)) / 86400000 === 1 ? cur + 1 : 1;
    if (cur > bestStreak) bestStreak = cur;
    prevDate = d;
  }

  const handleExport = async () => {
    const json = await exportData();
    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fitness-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      try {
        const FileSystem = require('expo-file-system');
        const Sharing = require('expo-sharing');
        const filename = `fitness-data-${new Date().toISOString().slice(0, 10)}.json`;
        const fileUri = FileSystem.documentDirectory + filename;
        await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: '导出健身数据' });
        } else {
          Alert.alert('导出成功', `文件已保存至：${fileUri}`);
        }
      } catch (e) {
        Alert.alert('导出失败', e.message);
      }
    }
  };

  const handleClear = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('确定要清空所有待办和打卡记录吗？此操作不可恢复！')) {
        clearAllData().then(() => load());
      }
    } else {
      Alert.alert('清空数据', '确定要清空所有待办和打卡记录吗？此操作不可恢复！', [
        { text: '取消', style: 'cancel' },
        { text: '确认清空', style: 'destructive', onPress: async () => { await clearAllData(); load(); } },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>数据统计</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>

        {/* Top cards */}
        <View style={styles.cardRow}>
          {[
            { value: totalCheckins, label: '累计打卡', color: Colors.green, bg: Colors.primary },
            { value: streak, label: '当前连续', color: Colors.yellow, bg: Colors.yellowLight },
            { value: bestStreak, label: '最长连续', color: '#E91E63', bg: '#FCE4EC' },
          ].map(c => (
            <View key={c.label} style={[styles.topCard, { backgroundColor: c.bg }]}>
              <Text style={[styles.topCardValue, { color: c.color }]}>{c.value}</Text>
              <Text style={styles.topCardLabel}>{c.label}</Text>
            </View>
          ))}
        </View>

        {/* Completion rate */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>待办完成率</Text>
          <View style={styles.rateRow}>
            <Text style={styles.rateNum}>{completionRate}%</Text>
            <View style={{ flex: 1 }}>
              <ProgressBar value={completedTodos} total={totalTodos} color={Colors.green} />
              <Text style={styles.rateDetail}>{completedTodos} / {totalTodos} 条已完成</Text>
            </View>
          </View>
        </View>

        {/* Last 7 days */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>近7天打卡</Text>
          <View style={styles.weekRow}>
            {last7.map(d => (
              <View key={d.date} style={styles.weekItem}>
                <View style={[styles.weekDot, d.checked && styles.weekDotChecked]}>
                  {d.checked && <Text style={styles.weekDotCheck}>✓</Text>}
                </View>
                <Text style={styles.weekLabel}>{d.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Type breakdown */}
        {typeStats.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>类型分布</Text>
            {typeStats.map(s => {
              const tc = getTypeColor(s.type, fitnessTypes);
              return (
                <View key={s.type} style={styles.typeRow}>
                  <View style={[styles.typeTag, { backgroundColor: tc.bg }]}>
                    <Text style={[styles.typeTagText, { color: tc.text }]}>{s.type}</Text>
                  </View>
                  <ProgressBar value={s.done} total={s.total} color={tc.text} />
                  <Text style={styles.typeCount}>{s.done}/{s.total}</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Makeup */}
        {makeupCheckins > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>补卡记录</Text>
            <Text style={styles.makeupText}>共补卡 <Text style={{ color: Colors.yellow, fontWeight: '700' }}>{makeupCheckins}</Text> 次</Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>数据管理</Text>
          <TouchableOpacity style={styles.actionRow} onPress={handleExport}>
            <View style={[styles.actionIcon, { backgroundColor: Colors.blueLight }]}>
              <Text style={styles.actionEmoji}>📤</Text>
            </View>
            <Text style={styles.actionText}>导出数据</Text>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>
          <View style={styles.actionDivider} />
          <TouchableOpacity style={styles.actionRow} onPress={handleClear}>
            <View style={[styles.actionIcon, { backgroundColor: Colors.redLight }]}>
              <Text style={styles.actionEmoji}>🗑️</Text>
            </View>
            <Text style={[styles.actionText, { color: Colors.red }]}>清空所有数据</Text>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: (StatusBar.currentHeight ?? 0) + 12, paddingBottom: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backIcon: { fontSize: 22, color: Colors.textDark },
  title: { fontSize: 18, fontWeight: '700', color: Colors.textDark },
  content: { padding: 16, paddingBottom: 40 },
  cardRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  topCard: { flex: 1, borderRadius: Radius.lg, padding: 16, alignItems: 'center' },
  topCardValue: { fontSize: 28, fontWeight: '700' },
  topCardLabel: { fontSize: 11, color: Colors.textGray, marginTop: 4 },
  section: { backgroundColor: Colors.white, borderRadius: Radius.lg, padding: 18, marginBottom: 12, ...Shadow.sm },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textMid, marginBottom: 16, letterSpacing: 0.5, textTransform: 'uppercase' },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rateNum: { fontSize: 32, fontWeight: '700', color: Colors.green, width: 72 },
  rateDetail: { fontSize: 12, color: Colors.textGray, marginTop: 6 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekItem: { alignItems: 'center', gap: 6 },
  weekDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.bg, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  weekDotChecked: { backgroundColor: Colors.green, borderColor: Colors.green },
  weekDotCheck: { color: Colors.white, fontSize: 13, fontWeight: '700' },
  weekLabel: { fontSize: 11, color: Colors.textGray },
  typeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  typeTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.sm, minWidth: 72, alignItems: 'center' },
  typeTagText: { fontSize: 11, fontWeight: '600' },
  typeCount: { fontSize: 12, color: Colors.textGray, width: 36, textAlign: 'right' },
  makeupText: { fontSize: 14, color: Colors.textMid },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 12 },
  actionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  actionEmoji: { fontSize: 18 },
  actionText: { flex: 1, fontSize: 15, color: Colors.textDark },
  actionArrow: { fontSize: 20, color: Colors.textLight },
  actionDivider: { height: 1, backgroundColor: Colors.divider, marginVertical: 8 },
});
