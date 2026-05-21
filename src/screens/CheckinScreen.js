import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar,
  TouchableOpacity, ScrollView, Animated, Platform,
  Modal, Vibration, Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { getTypeColor } from '../utils/typeColors';
import {
  loadQuickCheckinItems, saveQuickCheckinItems, doQuickCheckin,
  loadCheckins, saveCheckins, getTodosByDate, deleteTodos,
  getMonthStats, todayStr, formatDate, loadPlans, loadFitnessTypes,
} from '../store/storage';

const { width: SW, height: SH } = Dimensions.get('window');

const CONFETTI_COLORS = ['#4CAF50', '#FFB300', '#E91E63', '#1E88E5', '#8E24AA', '#F57C00', '#00897B'];
const CONFETTI_COUNT = 28;

function ConfettiPiece({ anim, color, startX, size, rotation, midX, endX }) {
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-20, SH * 0.75] });
  const translateX = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, midX, endX] });
  const opacity = anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rotation}deg`] });
  return (
    <Animated.View style={{
      position: 'absolute', top: 0, left: startX,
      width: size, height: size * 0.5, borderRadius: 2,
      backgroundColor: color,
      transform: [{ translateY }, { translateX }, { rotate }],
      opacity,
    }} />
  );
}

function ConfettiOverlay({ visible, onDone }) {
  const pieces = useRef(
    Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      anim: new Animated.Value(0),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      startX: (SW / CONFETTI_COUNT) * i + Math.random() * (SW / CONFETTI_COUNT),
      size: 8 + Math.random() * 8,
      rotation: 180 + Math.random() * 540,
      midX: (Math.random() - 0.5) * 80,
      endX: (Math.random() - 0.5) * 120,
    }))
  ).current;

  const runAnim = useCallback(() => {
    pieces.forEach(p => p.anim.setValue(0));
    Animated.stagger(18, pieces.map(p =>
      Animated.timing(p.anim, { toValue: 1, duration: 1400 + Math.random() * 400, useNativeDriver: true })
    )).start(() => onDone());
  }, []);

  useEffect(() => { if (visible) runAnim(); }, [visible]);

  if (!visible) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' }}>
      {pieces.map((p, i) => <ConfettiPiece key={i} {...p} />)}
    </View>
  );
}

function WeekStrip({ checkins }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    return {
      date: formatDate(d),
      dow: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
      dom: d.getDate(),
      isToday: i === 6,
      checked: !!checkins[formatDate(d)],
    };
  });
  return (
    <View style={ws.row}>
      {days.map(d => (
        <View key={d.date} style={ws.item}>
          <Text style={ws.dow}>{d.dow}</Text>
          <View style={[ws.dot, d.checked && ws.dotChecked, d.isToday && !d.checked && ws.dotToday]}>
            {d.checked
              ? <Text style={ws.dotCheck}>✓</Text>
              : <Text style={[ws.dotNum, d.isToday && ws.dotNumToday]}>{d.dom}</Text>
            }
          </View>
        </View>
      ))}
    </View>
  );
}
const ws = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14 },
  item: { alignItems: 'center', gap: 6 },
  dow: { fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  dot: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  dotChecked: { backgroundColor: Colors.white },
  dotToday: { borderWidth: 2, borderColor: Colors.white },
  dotCheck: { fontSize: 14, color: Colors.green, fontWeight: '700' },
  dotNum: { fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  dotNumToday: { color: Colors.white, fontWeight: '700' },
});

export default function CheckinScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [checkins, setCheckins] = useState({});
  const [stats, setStats] = useState({ daysInMonth: 30, checkedDays: 0, consecutive: 0 });
  const [done, setDone] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [editPlans, setEditPlans] = useState([]);
  const [editTodos, setEditTodos] = useState([]);
  const [editSelected, setEditSelected] = useState([]);
  const [fitnessTypes, setFitnessTypes] = useState([]);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const today = todayStr();

  const load = useCallback(async () => {
    const now = new Date();
    const [qItems, allCheckins, monthStats, types] = await Promise.all([
      loadQuickCheckinItems(),
      loadCheckins(),
      getMonthStats(now.getFullYear(), now.getMonth() + 1),
      loadFitnessTypes(),
    ]);
    setItems(qItems);
    setCheckins(allCheckins);
    setFitnessTypes(types);
    setStats(monthStats);
    setDone(!!allCheckins[today]);
  }, [today]);

  useFocusEffect(load);

  const handleCheckin = async () => {
    if (done) return;
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 0.92, useNativeDriver: true, speed: 30 }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 20 }),
    ]).start();
    if (Platform.OS !== 'web') Vibration.vibrate([0, 80, 60, 120]);
    await doQuickCheckin();
    setDone(true);
    setShowConfetti(true);
    load();
  };

  const handleReset = () => {
    const msg = '确定要重置今日打卡吗？打卡记录和今日快速打卡生成的待办将被删除。';
    const doReset = async () => {
      // Remove today's checkin record
      const allCheckins = await loadCheckins();
      delete allCheckins[today];
      await saveCheckins(allCheckins);
      // Remove quick-checkin todos for today (id pattern: quick_<date>_<i>)
      const todayTodos = await getTodosByDate(today);
      const quickIds = todayTodos.filter(t => t.id.startsWith(`quick_${today}_`)).map(t => t.id);
      if (quickIds.length > 0) await deleteTodos(quickIds);
      setDone(false);
      load();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) doReset();
    } else {
      const { Alert } = require('react-native');
      Alert.alert('重置打卡', msg, [
        { text: '取消', style: 'cancel' },
        { text: '确认重置', style: 'destructive', onPress: doReset },
      ]);
    }
  };

  // Edit modal helpers
  const openEdit = async () => {
    const [plans, todayTodos] = await Promise.all([
      loadPlans(),
      getTodosByDate(today),
    ]);
    setEditPlans(plans.filter(p => p.enabled !== false));
    setEditTodos(todayTodos.filter(t => !t.id.startsWith(`quick_${today}_`)));
    setEditSelected(items.map(i => ({ content: i.content, type: i.type, plannedTime: i.plannedTime })));
    setEditVisible(true);
  };

  const toggleEditItem = (item) => {
    setEditSelected(prev => {
      const exists = prev.some(s => s.content === item.content && s.type === item.type);
      if (exists) return prev.filter(s => !(s.content === item.content && s.type === item.type));
      return [...prev, { content: item.content, type: item.type, plannedTime: item.plannedTime }];
    });
  };

  const saveEdit = async () => {
    await saveQuickCheckinItems(editSelected);
    setEditVisible(false);
    load();
  };

  const renderEditItem = (item, isPlan = false) => {
    const tc = getTypeColor(item.type, fitnessTypes);
    const sel = editSelected.some(s => s.content === item.content && s.type === item.type);
    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.editItemRow, sel && styles.editItemRowSelected]}
        onPress={() => toggleEditItem(item)}
        activeOpacity={0.7}
      >
        <View style={[styles.editItemCheck, sel && styles.editItemCheckDone]}>
          {sel && <Text style={styles.editItemCheckMark}>✓</Text>}
        </View>
        <View style={[styles.editItemAccent, { backgroundColor: tc.text }]} />
        <View style={styles.editItemBody}>
          <View style={styles.editItemTop}>
            <View style={[styles.editItemTag, { backgroundColor: tc.bg }]}>
              <Text style={[styles.editItemTagText, { color: tc.text }]}>{item.type}</Text>
            </View>
            {isPlan && <View style={styles.repeatBadge}><Text style={styles.repeatBadgeText}>循环</Text></View>}
          </View>
          <Text style={styles.editItemContent} numberOfLines={1}>{item.content}</Text>
        </View>
        <Text style={styles.editItemTime}>{item.plannedTime}</Text>
      </TouchableOpacity>
    );
  };

  const now = new Date();
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日`;
  const weekLabel = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Hero section */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroDate}>{dateLabel} {weekLabel}</Text>
            <Text style={styles.heroTitle}>{done ? '今日已打卡 🎉' : '准备好了吗？'}</Text>
          </View>
          <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('Home')}>
            <Text style={styles.navBtnText}>待办</Text>
          </TouchableOpacity>
        </View>

        {/* Stats row */}
        <View style={styles.heroStats}>
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatValue}>{stats.checkedDays}</Text>
            <Text style={styles.heroStatLabel}>本月打卡</Text>
          </View>
          <View style={styles.heroStatSep} />
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatValue}>{stats.consecutive}</Text>
            <Text style={styles.heroStatLabel}>连续天数</Text>
          </View>
          <View style={styles.heroStatSep} />
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatValue}>{stats.daysInMonth - new Date().getDate()}</Text>
            <Text style={styles.heroStatLabel}>剩余天数</Text>
          </View>
        </View>

        {/* Week strip */}
        <WeekStrip checkins={checkins} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>

        {/* One-tap checkin button */}
        <View style={styles.checkinSection}>
          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <TouchableOpacity
              style={[styles.checkinBtn, done && styles.checkinBtnDone]}
              onPress={handleCheckin}
              disabled={done}
              activeOpacity={0.85}
            >
              <Text style={styles.checkinBtnIcon}>{done ? '✅' : '💪'}</Text>
              <Text style={styles.checkinBtnText}>{done ? '已完成打卡' : '一键打卡'}</Text>
              {!done && <Text style={styles.checkinBtnSub}>完成今日 {items.length} 项训练</Text>}
            </TouchableOpacity>
          </Animated.View>
          {done && (
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
              <Text style={styles.resetBtnText}>重置今日打卡</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Today's quick items */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>打卡内容</Text>
            <TouchableOpacity onPress={openEdit} style={styles.editBtn}>
              <Text style={styles.editBtnText}>编辑</Text>
            </TouchableOpacity>
          </View>

          {items.map((item, idx) => {
            const tc = getTypeColor(item.type, fitnessTypes);
            return (
              <View key={idx} style={[styles.itemCard, done && styles.itemCardDone]}>
                <View style={[styles.itemAccent, { backgroundColor: tc.text }]} />
                <View style={styles.itemBody}>
                  <View style={[styles.itemTag, { backgroundColor: tc.bg }]}>
                    <Text style={[styles.itemTagText, { color: tc.text }]}>{item.type}</Text>
                  </View>
                  <Text style={[styles.itemContent, done && styles.itemContentDone]}>{item.content}</Text>
                  <Text style={styles.itemTime}>⏰ {item.plannedTime}</Text>
                </View>
                {done && <Text style={styles.itemCheck}>✓</Text>}
              </View>
            );
          })}

          {items.length === 0 && (
            <View style={styles.emptyItems}>
              <Text style={styles.emptyItemsText}>还没有打卡内容</Text>
              <TouchableOpacity style={styles.emptyItemsBtn} onPress={() => navigation.navigate('Plans')}>
                <Text style={styles.emptyItemsBtnText}>去添加计划 →</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Quick nav */}
        <View style={styles.quickNav}>
          {[
            { icon: '📅', label: '日历', screen: 'Calendar' },
            { icon: '📋', label: '计划', screen: 'Plans' },
            { icon: '📊', label: '统计', screen: 'Stats' },
          ].map(n => (
            <TouchableOpacity key={n.screen} style={styles.quickNavItem} onPress={() => navigation.navigate(n.screen)}>
              <Text style={styles.quickNavIcon}>{n.icon}</Text>
              <Text style={styles.quickNavLabel}>{n.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

      </ScrollView>

      <ConfettiOverlay visible={showConfetti} onDone={() => setShowConfetti(false)} />

      {/* Edit Modal */}      <Modal visible={editVisible} transparent animationType="slide" onRequestClose={() => setEditVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>选择打卡内容</Text>
              <TouchableOpacity onPress={() => setEditVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.editList}>
              {editPlans.length === 0 && editTodos.length === 0 ? (
                <Text style={styles.editEmptyText}>暂无可选内容{'\n'}请先在「计划」或「待办」中添加训练项目</Text>
              ) : (
                <>
                  {editPlans.length > 0 && (
                    <>
                      <Text style={styles.editSectionLabel}>循环计划</Text>
                      {editPlans.map(p => renderEditItem(p, true))}
                    </>
                  )}
                  {editTodos.length > 0 && (
                    <>
                      <Text style={styles.editSectionLabel}>今日待办</Text>
                      {editTodos.map(t => renderEditItem(t, false))}
                    </>
                  )}
                </>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setEditVisible(false)}>
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={saveEdit}>
                <Text style={styles.modalSaveText}>保存{editSelected.length > 0 ? ` (${editSelected.length})` : ''}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },

  // Hero
  hero: { backgroundColor: Colors.green, paddingHorizontal: 20, paddingTop: (StatusBar.currentHeight ?? 0) + 8, paddingBottom: 4 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  heroDate: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginBottom: 3 },
  heroTitle: { fontSize: 24, fontWeight: '700', color: Colors.white },
  navBtn: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: Radius.full },
  navBtnText: { fontSize: 13, color: Colors.white, fontWeight: '600' },
  heroStats: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.12)', borderRadius: Radius.lg, paddingVertical: 12, marginBottom: 4 },
  heroStatItem: { flex: 1, alignItems: 'center' },
  heroStatValue: { fontSize: 22, fontWeight: '700', color: Colors.white },
  heroStatLabel: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  heroStatSep: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 4 },

  // Body
  body: { padding: 16, paddingBottom: 40 },

  // Checkin button
  checkinSection: { marginBottom: 20 },
  checkinBtn: {
    borderRadius: Radius.xl, backgroundColor: Colors.white,
    paddingVertical: 28, alignItems: 'center', ...Shadow.md,
    borderWidth: 2, borderColor: Colors.green,
  },
  checkinBtnDone: { backgroundColor: Colors.primary, borderColor: Colors.greenLight },
  checkinBtnIcon: { fontSize: 44, marginBottom: 8 },
  checkinBtnText: { fontSize: 22, fontWeight: '700', color: Colors.green },
  checkinBtnSub: { fontSize: 13, color: Colors.textGray, marginTop: 4 },
  resetBtn: {
    marginTop: 10, paddingVertical: 10, alignItems: 'center',
    borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  resetBtnText: { fontSize: 13, color: Colors.textGray },

  // Items section
  section: { backgroundColor: Colors.white, borderRadius: Radius.lg, padding: 16, marginBottom: 16, ...Shadow.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.textDark },
  editBtn: { paddingHorizontal: 12, paddingVertical: 5, backgroundColor: Colors.bg, borderRadius: Radius.full },
  editBtnText: { fontSize: 13, color: Colors.green, fontWeight: '600' },
  itemCard: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.md, backgroundColor: Colors.bg, marginBottom: 8, overflow: 'hidden' },
  itemCardDone: { opacity: 0.75 },
  itemAccent: { width: 4, alignSelf: 'stretch' },
  itemBody: { flex: 1, padding: 12 },
  itemTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm, marginBottom: 5 },
  itemTagText: { fontSize: 11, fontWeight: '600' },
  itemContent: { fontSize: 14, color: Colors.textDark, fontWeight: '500' },
  itemContentDone: { textDecorationLine: 'line-through', color: Colors.textGray },
  itemTime: { fontSize: 12, color: Colors.textGray, marginTop: 3 },
  itemCheck: { fontSize: 18, color: Colors.green, paddingRight: 14, fontWeight: '700' },
  emptyItems: { paddingVertical: 24, alignItems: 'center', gap: 12 },
  emptyItemsText: { fontSize: 14, color: Colors.textGray },
  emptyItemsBtn: { paddingHorizontal: 20, paddingVertical: 9, backgroundColor: Colors.green, borderRadius: Radius.full },
  emptyItemsBtnText: { fontSize: 13, color: Colors.white, fontWeight: '700' },

  // Quick nav
  quickNav: { flexDirection: 'row', gap: 10 },
  quickNavItem: { flex: 1, backgroundColor: Colors.white, borderRadius: Radius.lg, paddingVertical: 16, alignItems: 'center', gap: 6, ...Shadow.sm },
  quickNavIcon: { fontSize: 24 },
  quickNavLabel: { fontSize: 12, color: Colors.textMid, fontWeight: '500' },

  // Edit modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%' },
  modalHandle: { width: 36, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 17, fontWeight: '700', color: Colors.textDark },
  modalClose: { fontSize: 18, color: Colors.textGray, padding: 4 },
  editList: { paddingHorizontal: 16, paddingTop: 4 },
  editSectionLabel: { fontSize: 12, fontWeight: '700', color: Colors.textGray, letterSpacing: 0.5, marginTop: 14, marginBottom: 6, marginLeft: 2 },
  editEmptyText: { fontSize: 14, color: Colors.textGray, textAlign: 'center', lineHeight: 22, paddingVertical: 40 },
  editItemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderRadius: Radius.md, marginBottom: 6, paddingHorizontal: 8, backgroundColor: Colors.bg },
  editItemRowSelected: { backgroundColor: Colors.primary, borderWidth: 1.5, borderColor: Colors.green },
  editItemCheck: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.textLight, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  editItemCheckDone: { backgroundColor: Colors.green, borderColor: Colors.green },
  editItemCheckMark: { color: Colors.white, fontSize: 11, fontWeight: '700' },
  editItemAccent: { width: 3, height: 32, borderRadius: 2, marginRight: 10 },
  editItemBody: { flex: 1 },
  editItemTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  editItemTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.sm },
  editItemTagText: { fontSize: 11, fontWeight: '600' },
  editItemContent: { fontSize: 14, color: Colors.textDark, fontWeight: '500' },
  editItemTime: { fontSize: 12, color: Colors.textGray, marginLeft: 8 },
  repeatBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: Colors.yellowLight },
  repeatBadgeText: { fontSize: 10, color: Colors.yellow, fontWeight: '600' },
  modalFooter: { flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  modalCancel: { flex: 1, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  modalCancelText: { fontSize: 15, color: Colors.textMid },
  modalSave: { flex: 2, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.green, ...Shadow.green },
  modalSaveText: { fontSize: 15, color: Colors.white, fontWeight: '700' },
});
