import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, ScrollView, Modal, Alert,
} from 'react-native';
import { Colors, Radius, Shadow } from '../utils/constants';
import { addTodo, updateTodo, addPlan, todayStr, formatDate, loadFitnessTypes, saveFitnessTypes } from '../store/storage';

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];
const REPEAT_OPTIONS = [
  { value: 'none', label: '不重复', icon: '—' },
  { value: 'daily', label: '每天', icon: '📅' },
  { value: 'weekly', label: '每周', icon: '🗓' },
  { value: 'monthly', label: '每月', icon: '📆' },
];
const TYPE_COLOR_POOL = [
  { bg: '#E3F2FD', text: '#1E88E5' },
  { bg: '#FCE4EC', text: '#E91E63' },
  { bg: '#F3E5F5', text: '#8E24AA' },
  { bg: '#FFF3E0', text: '#F57C00' },
  { bg: '#E8F5E9', text: '#43A047' },
  { bg: '#FFF8E1', text: '#FFB300' },
  { bg: '#E0F2F1', text: '#00897B' },
  { bg: '#EDE7F6', text: '#5E35B1' },
];

function getTypeColor(type, allTypes) {
  const idx = allTypes.indexOf(type);
  return TYPE_COLOR_POOL[idx % TYPE_COLOR_POOL.length] ?? TYPE_COLOR_POOL[0];
}

function buildDateOptions() {
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(Date.now() + (i - 1) * 86400000);
    const str = formatDate(d);
    let label = str.slice(5).replace('-', '/');
    if (i === 0) label = '昨天 ' + label;
    else if (i === 1) label = '今天 ' + label;
    else if (i === 2) label = '明天 ' + label;
    return { value: str, label };
  });
}

// Simple time picker: hour + minute wheels
function TimePicker({ value, onChange }) {
  const [h, m] = value.split(':').map(Number);
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  return (
    <View style={tp.container}>
      <ScrollView style={tp.col} showsVerticalScrollIndicator={false} contentContainerStyle={tp.colContent}>
        {hours.map(hh => (
          <TouchableOpacity key={hh} style={[tp.item, hh === h && tp.itemActive]} onPress={() => onChange(`${String(hh).padStart(2,'0')}:${String(m).padStart(2,'0')}`)}>
            <Text style={[tp.itemText, hh === h && tp.itemTextActive]}>{String(hh).padStart(2, '0')}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={tp.colon}>:</Text>
      <ScrollView style={tp.col} showsVerticalScrollIndicator={false} contentContainerStyle={tp.colContent}>
        {minutes.map(mm => (
          <TouchableOpacity key={mm} style={[tp.item, mm === m && tp.itemActive]} onPress={() => onChange(`${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`)}>
            <Text style={[tp.itemText, mm === m && tp.itemTextActive]}>{String(mm).padStart(2, '0')}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
const tp = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bg, borderRadius: Radius.md, padding: 8, marginTop: 4 },
  col: { flex: 1, maxHeight: 160 },
  colContent: { alignItems: 'center', gap: 2 },
  colon: { fontSize: 22, fontWeight: '700', color: Colors.textDark, marginHorizontal: 8 },
  item: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: Radius.sm, minWidth: 56, alignItems: 'center' },
  itemActive: { backgroundColor: Colors.green },
  itemText: { fontSize: 18, color: Colors.textMid, fontWeight: '500' },
  itemTextActive: { color: Colors.white, fontWeight: '700' },
});

export default function EditTodoScreen({ navigation, route }) {
  const existing = route.params?.todo ?? null;
  const defaultDate = route.params?.defaultDate ?? todayStr();
  const isEdit = existing !== null;

  const [fitnessTypes, setFitnessTypes] = useState([]);
  const [content, setContent] = useState(existing?.content ?? '');
  const [type, setType] = useState(existing?.type ?? '');
  const [plannedTime, setPlannedTime] = useState(existing?.plannedTime ?? '19:30');
  const [date, setDate] = useState(existing?.date ?? defaultDate);
  const [repeat, setRepeat] = useState('none');
  const [weekDays, setWeekDays] = useState([new Date().getDay()]);
  const [monthDay, setMonthDay] = useState(new Date().getDate());
  const [typeOpen, setTypeOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [typeEditVisible, setTypeEditVisible] = useState(false);
  const [editingTypes, setEditingTypes] = useState([]);
  const [newTypeName, setNewTypeName] = useState('');

  useEffect(() => {
    loadFitnessTypes().then(types => {
      setFitnessTypes(types);
      if (!existing?.type) setType(types[0] ?? '');
    });
  }, []);

  const dateOptions = buildDateOptions();
  const toggleWeekDay = (d) =>
    setWeekDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);

  const handleSave = async () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    if (repeat === 'weekly' && weekDays.length === 0) {
      Alert.alert('提示', '每周计划至少需要选择一天');
      return;
    }
    if (repeat !== 'none') {
      await addPlan({ content: trimmed, type, plannedTime, repeat, weekDays: repeat === 'weekly' ? weekDays : [], monthDay: repeat === 'monthly' ? monthDay : null });
    } else if (isEdit) {
      await updateTodo(existing.id, { content: trimmed, type, plannedTime, date });
    } else {
      await addTodo({ content: trimmed, type, plannedTime, date });
    }
    navigation.goBack();
  };

  const openTypeEdit = () => {
    setEditingTypes([...fitnessTypes]);
    setNewTypeName('');
    setTypeEditVisible(true);
  };

  const addNewType = () => {
    const name = newTypeName.trim();
    if (!name || editingTypes.includes(name)) return;
    setEditingTypes(prev => [...prev, name]);
    setNewTypeName('');
  };

  const removeType = (t) => setEditingTypes(prev => prev.filter(x => x !== t));

  const saveTypes = async () => {
    const valid = editingTypes.filter(t => t.trim());
    await saveFitnessTypes(valid);
    setFitnessTypes(valid);
    if (!valid.includes(type)) setType(valid[0] ?? '');
    setTypeEditVisible(false);
  };

  const tc = getTypeColor(type, fitnessTypes);
  const selectedDateLabel = dateOptions.find(o => o.value === date)?.label ?? date;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <View style={styles.titleBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{isEdit ? '编辑待办' : '新增待办'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">

        {/* Content */}
        <Text style={styles.label}>待办内容</Text>
        <TextInput
          style={styles.input}
          placeholder="请输入健身待办，如跑步30分钟"
          placeholderTextColor={Colors.textGray}
          value={content}
          onChangeText={setContent}
          maxLength={100}
          autoFocus={!isEdit}
        />

        {/* Templates */}
        {!isEdit && (
          <>
            <Text style={styles.label}>快速选择</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateRow}>
              {['跑步30分钟', '俯卧撑20个', '深蹲30个', '瑜伽40分钟', '游泳1小时', '骑行45分钟'].map(t => (
                <TouchableOpacity key={t} style={[styles.templateChip, content === t && styles.templateChipActive]} onPress={() => setContent(t)}>
                  <Text style={[styles.templateText, content === t && styles.templateTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Type */}
        <View style={styles.labelRow}>
          <Text style={styles.label}>健身类型</Text>
          <TouchableOpacity onPress={openTypeEdit}>
            <Text style={styles.labelAction}>管理类型</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.selector, { borderLeftWidth: 4, borderLeftColor: tc.text }]}
          onPress={() => { setTypeOpen(o => !o); setDateOpen(false); setTimeOpen(false); }} activeOpacity={0.7}>
          <View style={[styles.typeTagInline, { backgroundColor: tc.bg }]}>
            <Text style={[styles.typeTagText, { color: tc.text }]}>{type}</Text>
          </View>
          <Text style={styles.arrow}>{typeOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {typeOpen && (
          <View style={styles.dropdown}>
            {fitnessTypes.map(t => {
              const c = getTypeColor(t, fitnessTypes);
              return (
                <TouchableOpacity key={t} style={[styles.dropdownItem, t === type && styles.dropdownItemActive]}
                  onPress={() => { setType(t); setTypeOpen(false); }}>
                  <View style={[styles.typeTagInline, { backgroundColor: c.bg }]}>
                    <Text style={[styles.typeTagText, { color: c.text }]}>{t}</Text>
                  </View>
                  {t === type && <Text style={styles.checkSelected}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Time */}
        <Text style={styles.label}>计划时间</Text>
        <TouchableOpacity style={styles.selector}
          onPress={() => { setTimeOpen(o => !o); setTypeOpen(false); setDateOpen(false); }} activeOpacity={0.7}>
          <Text style={styles.selectorText}>⏰ {plannedTime}</Text>
          <Text style={styles.arrow}>{timeOpen ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {timeOpen && <TimePicker value={plannedTime} onChange={setPlannedTime} />}

        {/* Repeat */}
        <Text style={styles.label}>重复周期</Text>
        <View style={styles.repeatRow}>
          {REPEAT_OPTIONS.map(o => (
            <TouchableOpacity key={o.value}
              style={[styles.repeatChip, o.value === repeat && styles.repeatChipActive]}
              onPress={() => setRepeat(o.value)}>
              <Text style={styles.repeatChipIcon}>{o.icon}</Text>
              <Text style={[styles.repeatChipText, o.value === repeat && styles.repeatChipTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {repeat === 'weekly' && (
          <View style={styles.weekDayPicker}>
            {WEEKDAY_LABELS.map((label, idx) => (
              <TouchableOpacity key={idx}
                style={[styles.weekDayBtn, weekDays.includes(idx) && styles.weekDayBtnActive]}
                onPress={() => toggleWeekDay(idx)}>
                <Text style={[styles.weekDayText, weekDays.includes(idx) && styles.weekDayTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {repeat === 'monthly' && (
          <View style={styles.monthDayPicker}>
            {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
              <TouchableOpacity key={d}
                style={[styles.monthDayBtn, d === monthDay && styles.monthDayBtnActive]}
                onPress={() => setMonthDay(d)}>
                <Text style={[styles.monthDayText, d === monthDay && styles.monthDayTextActive]}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Date (one-time only) */}
        {repeat === 'none' && !isEdit && (
          <>
            <Text style={styles.label}>计划日期</Text>
            <TouchableOpacity style={styles.selector}
              onPress={() => { setDateOpen(o => !o); setTypeOpen(false); setTimeOpen(false); }} activeOpacity={0.7}>
              <Text style={styles.selectorText}>{selectedDateLabel}</Text>
              <Text style={styles.arrow}>{dateOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {dateOpen && (
              <View style={styles.dropdown}>
                {dateOptions.map(o => (
                  <TouchableOpacity key={o.value} style={[styles.dropdownItem, o.value === date && styles.dropdownItemActive]}
                    onPress={() => { setDate(o.value); setDateOpen(false); }}>
                    <Text style={[styles.dropdownText, o.value === date && styles.dropdownTextActive]}>{o.label}</Text>
                    {o.value === date && <Text style={styles.checkSelected}>✓</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        {repeat !== 'none' && (
          <View style={styles.repeatHint}>
            <Text style={styles.repeatHintIcon}>💡</Text>
            <Text style={styles.repeatHintText}>循环计划将自动在对应日期生成待办，可在「计划管理」中查看和暂停</Text>
          </View>
        )}

      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>取消</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, !content.trim() && styles.saveBtnDisabled]}
          onPress={handleSave} disabled={!content.trim()}>
          <Text style={styles.saveText}>{repeat !== 'none' ? '创建计划' : '保存'}</Text>
        </TouchableOpacity>
      </View>

      {/* Type management modal */}
      <Modal visible={typeEditVisible} transparent animationType="slide" onRequestClose={() => setTypeEditVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>管理健身类型</Text>
              <TouchableOpacity onPress={() => setTypeEditVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.typeList} keyboardShouldPersistTaps="handled">
              {editingTypes.map((t, i) => {
                const c = getTypeColor(t, editingTypes);
                return (
                  <View key={i} style={styles.typeEditRow}>
                    <View style={[styles.typeTagInline, { backgroundColor: c.bg }]}>
                      <Text style={[styles.typeTagText, { color: c.text }]}>{t}</Text>
                    </View>
                    <TouchableOpacity onPress={() => removeType(t)} style={styles.typeRemoveBtn}>
                      <Text style={styles.typeRemoveText}>删除</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
              <View style={styles.typeAddRow}>
                <TextInput
                  style={styles.typeAddInput}
                  placeholder="输入新类型名称"
                  placeholderTextColor={Colors.textGray}
                  value={newTypeName}
                  onChangeText={setNewTypeName}
                  maxLength={10}
                />
                <TouchableOpacity style={styles.typeAddBtn} onPress={addNewType}>
                  <Text style={styles.typeAddBtnText}>添加</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setTypeEditVisible(false)}>
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={saveTypes}>
                <Text style={styles.modalSaveText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  titleBar: {
    minHeight: 54, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16,
    paddingTop: StatusBar.currentHeight ?? 0,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backIcon: { fontSize: 22, color: Colors.textDark },
  title: { fontSize: 18, fontWeight: '700', color: Colors.textDark },
  form: { padding: 20, paddingBottom: 110 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 8 },
  label: { fontSize: 12, color: Colors.textGray, marginBottom: 8, marginTop: 20, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  labelAction: { fontSize: 12, color: Colors.green, fontWeight: '600' },
  input: {
    backgroundColor: Colors.bg, borderRadius: Radius.md,
    paddingHorizontal: 14, height: 50, fontSize: 15, color: Colors.textDark,
  },
  templateRow: { gap: 8, paddingBottom: 2 },
  templateChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.bg, borderWidth: 1.5, borderColor: 'transparent',
  },
  templateChipActive: { backgroundColor: Colors.primary, borderColor: Colors.green },
  templateText: { fontSize: 13, color: Colors.textMid },
  templateTextActive: { color: Colors.green, fontWeight: '600' },
  selector: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.bg, borderRadius: Radius.md, paddingHorizontal: 14, height: 50,
    overflow: 'hidden',
  },
  selectorText: { fontSize: 15, color: Colors.textDark },
  typeTagInline: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.sm },
  typeTagText: { fontSize: 13, fontWeight: '600' },
  arrow: { fontSize: 11, color: Colors.textGray },
  dropdown: {
    backgroundColor: Colors.white, borderRadius: Radius.md, marginTop: 4,
    borderWidth: 1, borderColor: Colors.border, ...Shadow.md,
  },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  dropdownItemActive: { backgroundColor: Colors.primary },
  dropdownText: { flex: 1, fontSize: 15, color: Colors.textDark },
  dropdownTextActive: { color: Colors.green, fontWeight: '600' },
  checkSelected: { fontSize: 14, color: Colors.green, fontWeight: '700' },
  repeatRow: { flexDirection: 'row', gap: 8 },
  repeatChip: {
    flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: Radius.md,
    backgroundColor: Colors.bg, borderWidth: 1.5, borderColor: 'transparent',
  },
  repeatChipActive: { backgroundColor: Colors.primary, borderColor: Colors.green },
  repeatChipIcon: { fontSize: 16, marginBottom: 3 },
  repeatChipText: { fontSize: 12, color: Colors.textGray },
  repeatChipTextActive: { color: Colors.green, fontWeight: '700' },
  weekDayPicker: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  weekDayBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  weekDayBtnActive: { backgroundColor: Colors.green },
  weekDayText: { fontSize: 14, color: Colors.textGray, fontWeight: '500' },
  weekDayTextActive: { color: Colors.white, fontWeight: '700' },
  monthDayPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  monthDayBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  monthDayBtnActive: { backgroundColor: Colors.green },
  monthDayText: { fontSize: 13, color: Colors.textGray },
  monthDayTextActive: { color: Colors.white, fontWeight: '700' },
  repeatHint: { flexDirection: 'row', marginTop: 16, padding: 14, backgroundColor: Colors.primary, borderRadius: Radius.md, gap: 8 },
  repeatHintIcon: { fontSize: 16 },
  repeatHintText: { flex: 1, fontSize: 13, color: Colors.greenDark, lineHeight: 20 },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: Colors.border, gap: 12,
  },
  cancelBtn: { flex: 1, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  cancelText: { fontSize: 15, color: Colors.textMid, fontWeight: '500' },
  saveBtn: { flex: 2, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.green, ...Shadow.green },
  saveBtnDisabled: { backgroundColor: Colors.textLight, shadowOpacity: 0 },
  saveText: { fontSize: 16, color: Colors.white, fontWeight: '700' },
  // Type modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%' },
  modalHandle: { width: 36, height: 4, backgroundColor: Colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 17, fontWeight: '700', color: Colors.textDark },
  modalClose: { fontSize: 18, color: Colors.textGray, padding: 4 },
  typeList: { paddingHorizontal: 16, paddingTop: 8 },
  typeEditRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  typeRemoveBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  typeRemoveText: { fontSize: 13, color: Colors.red, fontWeight: '500' },
  typeAddRow: { flexDirection: 'row', gap: 10, paddingVertical: 14, alignItems: 'center' },
  typeAddInput: { flex: 1, backgroundColor: Colors.bg, borderRadius: Radius.md, paddingHorizontal: 12, height: 44, fontSize: 15, color: Colors.textDark },
  typeAddBtn: { paddingHorizontal: 16, height: 44, borderRadius: Radius.md, backgroundColor: Colors.green, alignItems: 'center', justifyContent: 'center' },
  typeAddBtnText: { fontSize: 14, color: Colors.white, fontWeight: '700' },
  modalFooter: { flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  modalCancel: { flex: 1, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  modalCancelText: { fontSize: 15, color: Colors.textMid },
  modalSave: { flex: 2, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.green, ...Shadow.green },
  modalSaveText: { fontSize: 15, color: Colors.white, fontWeight: '700' },
});
