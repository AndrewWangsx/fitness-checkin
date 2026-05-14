import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  StatusBar, FlatList, Modal, TextInput, Alert, ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { getTypeColor } from '../utils/typeColors';
import {
  loadCheckins, checkin, getTodosByDate, updateTodo,
  getMonthStats, formatDate, loadFitnessTypes,
} from '../store/storage';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function buildCalendarDays(year, month) {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

export default function CalendarScreen({ navigation }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [checkins, setCheckins] = useState({});
  const [todoMap, setTodoMap] = useState({});
  const [stats, setStats] = useState({ daysInMonth: 30, checkedDays: 0, consecutive: 0 });
  const [modalDate, setModalDate] = useState(null);
  const [modalTodos, setModalTodos] = useState([]);
  const [noteVisible, setNoteVisible] = useState(false);
  const [note, setNote] = useState('');
  const [fitnessTypes, setFitnessTypes] = useState([]);

  const load = useCallback(async () => {
    const [allCheckins, monthStats, types] = await Promise.all([
      loadCheckins(),
      getMonthStats(year, month),
      loadFitnessTypes(),
    ]);
    setCheckins(allCheckins);
    setStats(monthStats);
    setFitnessTypes(types);
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const daysInMonth = new Date(year, month, 0).getDate();
    const map = {};
    await Promise.all(
      Array.from({ length: daysInMonth }, (_, i) => {
        const d = `${prefix}-${String(i + 1).padStart(2, '0')}`;
        return getTodosByDate(d).then(todos => { map[d] = todos; });
      })
    );
    setTodoMap(map);
  }, [year, month]);

  useFocusEffect(load);

  const prevMonth = () => month === 1 ? (setYear(y => y - 1), setMonth(12)) : setMonth(m => m - 1);
  const nextMonth = () => month === 12 ? (setYear(y => y + 1), setMonth(1)) : setMonth(m => m + 1);

  const todayDate = formatDate(new Date());

  const getDayStatus = (dateStr) => {
    if (checkins[dateStr]) return 'checked';
    const todos = todoMap[dateStr] || [];
    if (todos.length > 0 && todos.some(t => !t.completed)) return 'pending';
    return 'none';
  };

  const openDay = async (day) => {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const todos = await getTodosByDate(dateStr);
    setModalDate(dateStr);
    setModalTodos(todos);
    setNote('');
  };

  const closeModal = () => { setModalDate(null); setModalTodos([]); setNoteVisible(false); setNote(''); };

  const toggleTodo = async (todo) => {
    await updateTodo(todo.id, { completed: !todo.completed });
    setModalTodos(prev => prev.map(t => t.id === todo.id ? { ...t, completed: !t.completed } : t));
  };

  const confirmCheckin = async () => {
    const today = formatDate(new Date());
    const diff = (new Date(today) - new Date(modalDate)) / 86400000;
    if (modalDate !== today && !(diff > 0 && diff <= 7)) {
      Alert.alert('提示', '只能对今日或近7天未打卡日期进行打卡');
      return;
    }
    await checkin(modalDate, note, modalDate !== today);
    await Promise.all(modalTodos.filter(t => !t.completed).map(t => updateTodo(t.id, { completed: true })));
    setNoteVisible(false);
    setNote('');
    closeModal();
    load();
  };

  const cells = buildCalendarDays(year, month);
  const today = formatDate(new Date());
  const modalDiff = modalDate ? (new Date(today) - new Date(modalDate)) / 86400000 : -1;
  const canCheckin = modalDate && !checkins[modalDate] && (modalDate === today || (modalDiff > 0 && modalDiff <= 7));

  const renderDay = (day, idx) => {
    if (!day) return <View key={`e-${idx}`} style={styles.dayCell} />;
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const status = getDayStatus(dateStr);
    const isToday = dateStr === todayDate;
    const isMakeupDay = checkins[dateStr]?.isMakeup;
    const dayTodos = todoMap[dateStr] || [];
    const pendingCount = dayTodos.filter(t => !t.completed).length;
    const firstTodo = dayTodos[0];

    return (
      <TouchableOpacity key={dateStr} style={styles.dayCell} onPress={() => openDay(day)} activeOpacity={0.7}>
        <View style={[
          styles.dayInner,
          status === 'checked' && styles.dayChecked,
          status === 'pending' && styles.dayPending,
          isToday && status === 'none' && styles.dayToday,
          isToday && status === 'checked' && styles.dayTodayChecked,
        ]}>
          <Text style={[
            styles.dayText,
            status === 'checked' && styles.dayTextChecked,
            status === 'pending' && styles.dayTextPending,
            isToday && status === 'none' && styles.dayTextToday,
          ]}>
            {day}
          </Text>
          {isMakeupDay && <View style={styles.makeupDot} />}
        </View>
        {firstTodo ? (
          <Text style={[styles.todoCount, status === 'checked' && styles.todoCountDone]} numberOfLines={1}>
            {pendingCount > 0 ? firstTodo.content : '✓'}
          </Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.white} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn}>
            <Text style={styles.monthNavIcon}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{year}年{month}月</Text>
          <TouchableOpacity onPress={nextMonth} style={styles.monthNavBtn}>
            <Text style={styles.monthNavIcon}>›</Text>
          </TouchableOpacity>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Stats */}
      <View style={styles.statsBanner}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.daysInMonth}</Text>
          <Text style={styles.statLabel}>总天数</Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.checkedDays}</Text>
          <Text style={styles.statLabel}>已打卡</Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.consecutive}</Text>
          <Text style={styles.statLabel}>连续天数</Text>
        </View>
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        {[
          { color: Colors.green, label: '已打卡' },
          { color: Colors.yellow, label: '有待办' },
          { color: Colors.white, label: '未打卡', border: true },
        ].map(l => (
          <View key={l.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: l.color }, l.border && styles.legendDotBorder]} />
            <Text style={styles.legendText}>{l.label}</Text>
          </View>
        ))}
      </View>

      {/* Weekday headers */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map(d => (
          <View key={d} style={styles.weekCell}>
            <Text style={styles.weekText}>{d}</Text>
          </View>
        ))}
      </View>

      {/* Calendar */}
      <ScrollView contentContainerStyle={styles.calendarContent}>
        <View style={styles.grid}>
          {cells.map((day, idx) => renderDay(day, idx))}
        </View>
        {stats.consecutive >= 7 && (
          <View style={styles.streakBanner}>
            <Text style={styles.streakText}>🔥 连续打卡 {stats.consecutive} 天，继续加油！</Text>
          </View>
        )}
      </ScrollView>

      <TouchableOpacity style={styles.backHomeBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.backHomeText}>返回首页</Text>
      </TouchableOpacity>

      {/* Day Modal */}
      <Modal visible={!!modalDate} transparent animationType="slide" onRequestClose={closeModal}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={closeModal}>
          <TouchableOpacity style={styles.sheet} activeOpacity={1}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {modalDate ? `${modalDate.slice(5, 7)}月${modalDate.slice(8, 10)}日` : ''}
              </Text>
              {checkins[modalDate]?.isMakeup && (
                <View style={styles.makeupTag}><Text style={styles.makeupTagText}>补卡</Text></View>
              )}
            </View>

            {modalTodos.length === 0 ? (
              <Text style={styles.emptyText}>当日暂无待办</Text>
            ) : (
              <FlatList
                data={modalTodos}
                keyExtractor={t => t.id}
                style={styles.modalList}
                renderItem={({ item }) => {
                  const tc = getTypeColor(item.type, fitnessTypes);
                  return (
                    <TouchableOpacity style={styles.modalTodoRow} onPress={() => toggleTodo(item)} activeOpacity={0.7}>
                      <View style={[styles.modalCircle, item.completed && styles.modalCircleDone]}>
                        {item.completed && <Text style={styles.checkmark}>✓</Text>}
                      </View>
                      <View style={[styles.modalTypeBar, { backgroundColor: tc.text }]} />
                      <Text style={[styles.modalTodoText, item.completed && styles.modalTodoDone]} numberOfLines={1}>
                        {item.content}
                      </Text>
                      <Text style={styles.modalTodoTime}>{item.plannedTime}</Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            {checkins[modalDate] ? (
              <View style={styles.checkedBadge}>
                <Text style={styles.checkedBadgeText}>✓ 已打卡</Text>
                {checkins[modalDate].note ? <Text style={styles.checkedNote}>{checkins[modalDate].note}</Text> : null}
              </View>
            ) : canCheckin ? (
              <TouchableOpacity style={styles.checkinBtn} onPress={() => setNoteVisible(true)}>
                <Text style={styles.checkinBtnText}>{modalDate === today ? '立即打卡' : '补卡'}</Text>
              </TouchableOpacity>
            ) : null}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Note Modal */}
      <Modal visible={noteVisible} transparent animationType="slide" onRequestClose={() => setNoteVisible(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setNoteVisible(false)}>
          <TouchableOpacity style={styles.noteSheet} activeOpacity={1}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>打卡备注（可选）</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="如：完成度100%，状态很好"
              placeholderTextColor={Colors.textGray}
              value={note}
              onChangeText={setNote}
              maxLength={100}
            />
            <View style={styles.noteButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setNoteVisible(false)}>
                <Text style={styles.cancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={confirmCheckin}>
                <Text style={styles.confirmText}>确认打卡</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const DAY = 40;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backIcon: { fontSize: 22, color: Colors.textDark },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.textDark, minWidth: 100, textAlign: 'center' },
  monthNavBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  monthNavIcon: { fontSize: 22, color: Colors.green, lineHeight: 26 },
  statsBanner: { flexDirection: 'row', backgroundColor: Colors.green, paddingVertical: 12 },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: Colors.white },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  statSep: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: 6 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 20, paddingVertical: 10, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendDotBorder: { borderWidth: 1.5, borderColor: Colors.textLight },
  legendText: { fontSize: 12, color: Colors.textGray },
  weekRow: { flexDirection: 'row', backgroundColor: Colors.white, paddingVertical: 8 },
  weekCell: { flex: 1, alignItems: 'center' },
  weekText: { fontSize: 12, color: Colors.textGray, fontWeight: '600' },
  calendarContent: { paddingHorizontal: 6, paddingTop: 6, paddingBottom: 80 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, height: 68, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 4 },
  dayInner: {
    width: DAY, height: DAY, borderRadius: DAY / 2,
    alignItems: 'center', justifyContent: 'center',
  },
  dayChecked: { backgroundColor: Colors.green },
  dayPending: { backgroundColor: Colors.yellow },
  dayToday: { borderWidth: 2, borderColor: Colors.green },
  dayTodayChecked: { backgroundColor: Colors.green, borderWidth: 2, borderColor: Colors.greenDark },
  dayText: { fontSize: 14, color: Colors.textDark, fontWeight: '500' },
  dayTextChecked: { color: Colors.white, fontWeight: '700' },
  dayTextPending: { color: Colors.white, fontWeight: '700' },
  dayTextToday: { color: Colors.green, fontWeight: '700' },
  makeupDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.white, position: 'absolute', bottom: 4 },
  todoCount: { fontSize: 9, color: Colors.yellow, fontWeight: '600', marginTop: 2, paddingHorizontal: 2, textAlign: 'center', width: '100%' },
  todoCountDone: { color: Colors.green },
  streakBanner: { margin: 14, padding: 14, backgroundColor: Colors.primary, borderRadius: Radius.lg, alignItems: 'center' },
  streakText: { fontSize: 14, color: Colors.greenDark, fontWeight: '600' },
  backHomeBtn: { position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' },
  backHomeText: { fontSize: 14, color: Colors.textGray },
  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '72%' },
  noteSheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  sheetHandle: { width: 36, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: Colors.textDark },
  makeupTag: { paddingHorizontal: 8, paddingVertical: 3, backgroundColor: Colors.yellowLight, borderRadius: Radius.sm },
  makeupTagText: { fontSize: 12, color: Colors.yellow, fontWeight: '600' },
  modalList: { maxHeight: 240 },
  emptyText: { fontSize: 14, color: Colors.textGray, textAlign: 'center', marginVertical: 24 },
  modalTodoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  modalCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.textLight, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  modalCircleDone: { backgroundColor: Colors.green, borderColor: Colors.green },
  checkmark: { color: Colors.white, fontSize: 11, fontWeight: '700' },
  modalTypeBar: { width: 3, height: 16, borderRadius: 2, marginRight: 8 },
  modalTodoText: { flex: 1, fontSize: 14, color: Colors.textDark },
  modalTodoDone: { color: Colors.textLight, textDecorationLine: 'line-through' },
  modalTodoTime: { fontSize: 12, color: Colors.textGray, marginLeft: 8 },
  checkedBadge: { marginTop: 16, padding: 14, backgroundColor: Colors.primary, borderRadius: Radius.md, alignItems: 'center' },
  checkedBadgeText: { fontSize: 15, color: Colors.green, fontWeight: '700' },
  checkedNote: { fontSize: 13, color: Colors.textMid, marginTop: 4 },
  checkinBtn: { marginTop: 16, height: 48, backgroundColor: Colors.green, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', ...Shadow.green },
  checkinBtnText: { fontSize: 16, color: Colors.white, fontWeight: '700' },
  noteInput: { backgroundColor: Colors.bg, borderRadius: Radius.md, paddingHorizontal: 14, height: 48, fontSize: 15, color: Colors.textDark, marginBottom: 16 },
  noteButtons: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, height: 46, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  cancelText: { fontSize: 15, color: Colors.textMid },
  confirmBtn: { flex: 1, height: 46, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.green },
  confirmText: { fontSize: 15, color: Colors.white, fontWeight: '700' },
});
