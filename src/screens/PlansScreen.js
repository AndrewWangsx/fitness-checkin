import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar,
  TouchableOpacity, FlatList, Alert, Switch,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { getTypeColor } from '../utils/typeColors';
import { loadPlans, updatePlan, deletePlan, loadFitnessTypes } from '../store/storage';

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function repeatDesc(plan) {
  if (plan.repeat === 'daily') return '每天';
  if (plan.repeat === 'weekly') {
    const days = (plan.weekDays ?? []).sort().map(d => '周' + WEEKDAY_LABELS[d]).join('、');
    return `每周 ${days}`;
  }
  if (plan.repeat === 'monthly') return `每月 ${plan.monthDay} 日`;
  return '';
}

const REPEAT_COLORS = {
  daily: { bg: Colors.primary, text: Colors.green },
  weekly: { bg: Colors.blueLight, text: Colors.blue },
  monthly: { bg: Colors.yellowLight, text: Colors.yellow },
};

export default function PlansScreen({ navigation }) {
  const [plans, setPlans] = useState([]);
  const [fitnessTypes, setFitnessTypes] = useState([]);

  const load = useCallback(async () => {
    const [p, types] = await Promise.all([loadPlans(), loadFitnessTypes()]);
    setPlans(p);
    setFitnessTypes(types);
  }, []);
  useFocusEffect(load);

  const toggleEnabled = async (plan) => { await updatePlan(plan.id, { enabled: !plan.enabled }); load(); };

  const handleDelete = (plan) => {
    Alert.alert('删除计划', `确定删除「${plan.content}」？已生成的待办不受影响。`, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: async () => { await deletePlan(plan.id); load(); } },
    ]);
  };

  const renderPlan = ({ item }) => {
    const tc = getTypeColor(item.type, fitnessTypes);
    const rc = REPEAT_COLORS[item.repeat] ?? REPEAT_COLORS.daily;
    return (
      <View style={[styles.card, !item.enabled && styles.cardDisabled]}>
        <View style={[styles.cardAccent, { backgroundColor: tc.text }]} />
        <View style={styles.cardBody}>
          <View style={styles.cardTags}>
            <View style={[styles.tag, { backgroundColor: tc.bg }]}>
              <Text style={[styles.tagText, { color: tc.text }]}>{item.type}</Text>
            </View>
            <View style={[styles.tag, { backgroundColor: rc.bg }]}>
              <Text style={[styles.tagText, { color: rc.text }]}>{repeatDesc(item)}</Text>
            </View>
          </View>
          <Text style={[styles.content, !item.enabled && styles.contentDisabled]} numberOfLines={2}>
            {item.content}
          </Text>
          <Text style={styles.time}>⏰ {item.plannedTime}</Text>
        </View>
        <View style={styles.cardActions}>
          <Switch
            value={item.enabled}
            onValueChange={() => toggleEnabled(item)}
            trackColor={{ false: Colors.border, true: Colors.green }}
            thumbColor={Colors.white}
            style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
          />
          <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
            <Text style={styles.deleteBtnText}>删除</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>计划管理</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('EditTodo', { todo: null })}>
          <Text style={styles.addBtnText}>+ 新建</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.hint}>
        <Text style={styles.hintIcon}>💡</Text>
        <Text style={styles.hintText}>循环计划每天首次打开 App 时自动生成当日待办</Text>
      </View>

      <FlatList
        data={plans}
        keyExtractor={p => p.id}
        renderItem={renderPlan}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>暂无循环计划</Text>
            <Text style={styles.emptyHint}>新增待办时选择重复周期即可创建</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('EditTodo', { todo: null })}>
              <Text style={styles.emptyBtnText}>立即创建</Text>
            </TouchableOpacity>
          </View>
        }
      />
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
  addBtn: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: Colors.green, borderRadius: Radius.full },
  addBtnText: { fontSize: 13, color: Colors.white, fontWeight: '700' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 10 },
  hintIcon: { fontSize: 14 },
  hintText: { fontSize: 13, color: Colors.greenDark, flex: 1 },
  list: { padding: 14, paddingBottom: 40 },
  card: {
    flexDirection: 'row', backgroundColor: Colors.white,
    borderRadius: Radius.lg, marginBottom: 10, overflow: 'hidden', ...Shadow.sm,
  },
  cardDisabled: { opacity: 0.5 },
  cardAccent: { width: 4 },
  cardBody: { flex: 1, padding: 14 },
  cardTags: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
  tagText: { fontSize: 11, fontWeight: '600' },
  content: { fontSize: 15, color: Colors.textDark, fontWeight: '500', marginBottom: 6, lineHeight: 20 },
  contentDisabled: { color: Colors.textGray },
  time: { fontSize: 12, color: Colors.textGray },
  cardActions: { alignItems: 'center', justifyContent: 'center', paddingRight: 12, gap: 8 },
  deleteBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  deleteBtnText: { fontSize: 12, color: Colors.red, fontWeight: '500' },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 52, marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.textMid },
  emptyHint: { fontSize: 13, color: Colors.textGray, marginTop: 6, marginBottom: 24 },
  emptyBtn: { paddingHorizontal: 28, paddingVertical: 12, backgroundColor: Colors.green, borderRadius: Radius.full, ...Shadow.green },
  emptyBtnText: { fontSize: 15, color: Colors.white, fontWeight: '700' },
});
