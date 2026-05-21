import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, StatusBar, SafeAreaView, ScrollView, Animated,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { getTypeColor } from '../utils/typeColors';
import {
  getTodosByDate, deleteTodos, updateTodo,
  getMonthStats, todayStr, formatDate, generatePlanTodosForDate,
  loadFitnessTypes,
} from '../store/storage';

function getDateLabel(dateStr) {
  const today = todayStr();
  const yesterday = formatDate(new Date(Date.now() - 86400000));
  const tomorrow = formatDate(new Date(Date.now() + 86400000));
  if (dateStr === today) return '今天';
  if (dateStr === yesterday) return '昨天';
  if (dateStr === tomorrow) return '明天';
  return dateStr.slice(5).replace('-', '/');
}

function buildDateBar() {
  return Array.from({ length: 7 }, (_, i) =>
    formatDate(new Date(Date.now() + (i - 3) * 86400000))
  );
}

function TodoCard({ item, selectMode, isSelected, onPress, onLongPress, onToggle, fitnessTypes }) {
  const strikeAnim = useRef(new Animated.Value(item.completed ? 1 : 0)).current;
  const tc = getTypeColor(item.type, fitnessTypes);

  // Sync strikethrough when item.completed changes from outside (e.g. after load())
  useEffect(() => {
    strikeAnim.setValue(item.completed ? 1 : 0);
  }, [item.completed]);

  const handleToggle = () => {
    const toValue = item.completed ? 0 : 1;
    Animated.timing(strikeAnim, { toValue, duration: 220, useNativeDriver: false }).start();
    onToggle(item);
  };

  return (
    <TouchableOpacity
      style={[styles.todoCard, isSelected && styles.todoCardSelected]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.75}
    >
      {selectMode && (
        <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
          {isSelected && <Text style={styles.checkmarkSm}>✓</Text>}
        </View>
      )}
      <View style={[styles.accentBar, { backgroundColor: tc.text }]} />
      <View style={styles.todoBody}>
        <View style={styles.todoTop}>
          <View style={[styles.typeTag, { backgroundColor: tc.bg }]}>
            <Text style={[styles.typeText, { color: tc.text }]}>{item.type}</Text>
          </View>
          {item.planId && (
            <View style={styles.repeatBadge}>
              <Text style={styles.repeatBadgeText}>循环</Text>
            </View>
          )}
        </View>
        <View>
          <Text style={[styles.todoText, item.completed && styles.todoTextDone]} numberOfLines={2}>
            {item.content}
          </Text>
          <Animated.View style={[styles.strikeBar, {
            width: strikeAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            backgroundColor: tc.text,
          }]} />
        </View>
        <Text style={styles.timeText}>⏰ {item.plannedTime}</Text>
      </View>
      {!selectMode && (
        <TouchableOpacity onPress={handleToggle} style={styles.checkBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <View style={[styles.circle, item.completed && styles.circleDone]}>
            {item.completed && <Text style={styles.checkmark}>✓</Text>}
          </View>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

export default function HomeScreen({ navigation }) {
  const [currentDate, setCurrentDate] = useState(todayStr());
  const [todos, setTodos] = useState([]);
  const [stats, setStats] = useState({ daysInMonth: 30, checkedDays: 0, consecutive: 0 });
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [typeFilter, setTypeFilter] = useState('全部');
  const [fitnessTypes, setFitnessTypes] = useState([]);

  const load = useCallback(async () => {
    const now = new Date();
    await generatePlanTodosForDate(todayStr());
    const [dateTodos, monthStats, types] = await Promise.all([
      getTodosByDate(currentDate),
      getMonthStats(now.getFullYear(), now.getMonth() + 1),
      loadFitnessTypes(),
    ]);
    setTodos(dateTodos);
    setStats(monthStats);
    setFitnessTypes(types);
  }, [currentDate]);

  useFocusEffect(load);

  const toggleComplete = async (todo) => {
    await updateTodo(todo.id, { completed: !todo.completed });
    load();
  };

  const handleLongPress = (todo) => {
    if (selectMode) return;
    setSelectMode(true);
    setSelected([todo.id]);
  };

  const toggleSelect = (id) =>
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const cancelSelect = () => { setSelectMode(false); setSelected([]); };

  const confirmDelete = () => {
    if (!selected.length) return;
    Alert.alert('删除待办', `确定删除选中的 ${selected.length} 个待办？删除后不可恢复`, [
      { text: '取消', style: 'cancel' },
      { text: '确认删除', style: 'destructive', onPress: async () => { await deleteTodos(selected); cancelSelect(); load(); } },
    ]);
  };

  const dateBar = buildDateBar();
  const filteredTodos = typeFilter === '全部' ? todos : todos.filter(t => t.type === typeFilter);
  const incomplete = filteredTodos.filter(t => !t.completed);
  const complete = filteredTodos.filter(t => t.completed);
  const completionRate = filteredTodos.length > 0 ? Math.round(complete.length / filteredTodos.length * 100) : 0;

  const renderTodo = ({ item }) => {
    const isSelected = selected.includes(item.id);
    return (
      <TodoCard
        item={item}
        selectMode={selectMode}
        isSelected={isSelected}
        fitnessTypes={fitnessTypes}
        onPress={() => selectMode ? toggleSelect(item.id) : navigation.navigate('EditTodo', { todo: item })}
        onLongPress={() => handleLongPress(item)}
        onToggle={toggleComplete}
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>健身打卡</Text>
          <Text style={styles.headerTitle}>今日健身</Text>
        </View>
        <View style={styles.headerRight}>
          {selectMode ? (
            <TouchableOpacity onPress={cancelSelect} style={styles.headerBtn}>
              <Text style={styles.headerBtnText}>取消</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity onPress={() => navigation.navigate('Plans')} style={styles.headerIconBtn}>
                <Text style={styles.headerIcon}>📋</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('Stats')} style={styles.headerIconBtn}>
                <Text style={styles.headerIcon}>📊</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Stats Banner */}
      <View style={styles.statsBanner}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.checkedDays}</Text>
          <Text style={styles.statLabel}>本月打卡</Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.consecutive}</Text>
          <Text style={styles.statLabel}>连续天数</Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{completionRate}%</Text>
          <Text style={styles.statLabel}>今日完成</Text>
        </View>
      </View>

      {/* Date Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={styles.dateBar} contentContainerStyle={styles.dateBarContent}>
        {dateBar.map(d => {
          const isActive = d === currentDate;
          const isToday = d === todayStr();
          const isPast = d < todayStr();
          return (
            <TouchableOpacity key={d}
              style={[styles.dateChip, isActive && styles.dateChipActive, isPast && !isActive && styles.dateChipPast]}
              onPress={() => { setCurrentDate(d); setTypeFilter('全部'); cancelSelect(); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.dateChipLabel, isActive && styles.dateChipLabelActive, isPast && !isActive && styles.dateChipLabelPast]}>
                {getDateLabel(d)}
              </Text>
              {isToday && <View style={[styles.todayDot, isActive && styles.todayDotActive]} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Type Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={styles.filterBar} contentContainerStyle={styles.filterBarContent}>
        {['全部', ...fitnessTypes].map(t => (
          <TouchableOpacity key={t}
            style={[styles.filterChip, t === typeFilter && styles.filterChipActive]}
            onPress={() => setTypeFilter(t)} activeOpacity={0.7}
          >
            <Text style={[styles.filterText, t === typeFilter && styles.filterTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      <FlatList
        data={[...incomplete, ...complete]}
        keyExtractor={item => item.id}
        renderItem={renderTodo}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🏋️</Text>
            <Text style={styles.emptyTitle}>
              {typeFilter !== '全部' ? `暂无「${typeFilter}」待办` : '今日暂无待办'}
            </Text>
            <Text style={styles.emptyHint}>点击下方 + 新增健身计划</Text>
          </View>
        }
        ListHeaderComponent={
          incomplete.length > 0 && complete.length > 0
            ? <Text style={styles.sectionLabel}>待完成 · {incomplete.length}</Text>
            : null
        }
        ListFooterComponent={
          complete.length > 0
            ? <Text style={[styles.sectionLabel, { marginTop: 16 }]}>已完成 · {complete.length}</Text>
            : null
        }
      />

      {/* Bottom Bar */}
      <View style={styles.bottomBar}>
        {selectMode ? (
          <TouchableOpacity
            style={[styles.deleteBtn, !selected.length && styles.deleteBtnDisabled]}
            onPress={confirmDelete} disabled={!selected.length}
          >
            <Text style={styles.deleteBtnText}>删除 ({selected.length})</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('Checkin')}>
              <Text style={styles.navBtnIcon}>🏠</Text>
              <Text style={styles.navBtnLabel}>主页</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => navigation.navigate('EditTodo', { todo: null, defaultDate: currentDate })}
            >
              <Text style={styles.addBtnText}>＋ 新建待办</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('Calendar')}>
              <Text style={styles.navBtnIcon}>📅</Text>
              <Text style={styles.navBtnLabel}>日历</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: (StatusBar.currentHeight ?? 0) + 12, paddingBottom: 14,
    backgroundColor: Colors.white,
  },
  headerSub: { fontSize: 12, color: Colors.textGray, marginBottom: 2 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.textDark },
  headerRight: { flexDirection: 'row', gap: 4 },
  headerBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: Colors.bg },
  headerBtnText: { fontSize: 14, color: Colors.textMid },
  headerIconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { fontSize: 18 },

  // Stats
  statsBanner: {
    flexDirection: 'row', backgroundColor: Colors.green,
    paddingVertical: 14, paddingHorizontal: 8,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700', color: Colors.white },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  statSep: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: 6 },

  // Date bar
  dateBar: { backgroundColor: Colors.white, maxHeight: 56, borderBottomWidth: 1, borderBottomColor: Colors.border },
  dateBarContent: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  dateChip: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: Radius.full,
    backgroundColor: Colors.bg, alignItems: 'center',
  },
  dateChipActive: { backgroundColor: Colors.green },
  dateChipPast: { backgroundColor: 'transparent' },
  dateChipLabel: { fontSize: 13, color: Colors.textMid, fontWeight: '500' },
  dateChipLabelActive: { color: Colors.white, fontWeight: '700' },
  dateChipLabelPast: { color: Colors.textLight, fontWeight: '400' },
  todayDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.green, marginTop: 2 },
  todayDotActive: { backgroundColor: Colors.white },

  // Filter
  filterBar: { backgroundColor: Colors.white, maxHeight: 46, borderBottomWidth: 1, borderBottomColor: Colors.border },
  filterBarContent: { paddingHorizontal: 14, paddingVertical: 8, gap: 8, alignItems: 'center' },
  filterChip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: Radius.full, backgroundColor: Colors.bg },
  filterChipActive: { backgroundColor: Colors.primary, borderWidth: 1.5, borderColor: Colors.green },
  filterText: { fontSize: 13, color: Colors.textGray },
  filterTextActive: { color: Colors.green, fontWeight: '600' },

  // List
  listContent: { padding: 14, paddingBottom: 90 },
  sectionLabel: { fontSize: 12, color: Colors.textGray, marginBottom: 8, marginLeft: 2, fontWeight: '600', letterSpacing: 0.5 },

  // Todo card
  todoCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white,
    borderRadius: Radius.lg, marginBottom: 10, overflow: 'hidden',
    ...Shadow.sm,
  },
  todoCardSelected: { borderWidth: 2, borderColor: Colors.green },
  accentBar: { width: 4, alignSelf: 'stretch' },
  todoBody: { flex: 1, paddingVertical: 12, paddingHorizontal: 12 },
  todoTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  typeTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
  typeText: { fontSize: 11, fontWeight: '600' },
  repeatBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: Colors.yellowLight },
  repeatBadgeText: { fontSize: 10, color: Colors.yellow, fontWeight: '600' },
  todoText: { fontSize: 15, color: Colors.textDark, fontWeight: '500', lineHeight: 20 },
  todoTextDone: { color: Colors.textLight },
  strikeBar: { height: 1.5, borderRadius: 1, marginTop: -10, marginBottom: 8 },
  timeText: { fontSize: 12, color: Colors.textGray, marginTop: 4 },
  checkBtn: { paddingRight: 14 },
  circle: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 2,
    borderColor: Colors.textLight, alignItems: 'center', justifyContent: 'center',
  },
  circleDone: { backgroundColor: Colors.green, borderColor: Colors.green },
  checkmark: { color: Colors.white, fontSize: 13, fontWeight: '700' },
  checkbox: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2,
    borderColor: Colors.textLight, marginLeft: 12, alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: Colors.green, borderColor: Colors.green },
  checkmarkSm: { color: Colors.white, fontSize: 11, fontWeight: '700' },

  // Empty
  empty: { alignItems: 'center', paddingTop: 70 },
  emptyEmoji: { fontSize: 52, marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.textMid },
  emptyHint: { fontSize: 13, color: Colors.textGray, marginTop: 6 },

  // Bottom bar
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: 68, backgroundColor: Colors.white,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: Colors.border,
  },
  navBtn: { width: 60, alignItems: 'center' },
  navBtnIcon: { fontSize: 22 },
  navBtnLabel: { fontSize: 11, color: Colors.textGray, marginTop: 2 },
  addBtn: {
    flex: 1, height: 44, borderRadius: Radius.full, backgroundColor: Colors.green,
    alignItems: 'center', justifyContent: 'center', marginHorizontal: 8, ...Shadow.green,
  },
  addBtnText: { color: Colors.white, fontSize: 15, fontWeight: '700' },
  deleteBtn: {
    flex: 1, height: 46, backgroundColor: Colors.red, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  deleteBtnDisabled: { backgroundColor: Colors.textLight },
  deleteBtnText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
});
