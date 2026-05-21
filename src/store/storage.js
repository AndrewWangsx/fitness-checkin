import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_FITNESS_TYPES } from '../utils/constants';

const KEYS = {
  TODOS: 'fitness_todos',
  CHECKINS: 'fitness_checkins',
  PLANS: 'fitness_plans',
  QUICK_CHECKIN: 'fitness_quick_checkin',
  FITNESS_TYPES: 'fitness_types',
};

// Timezone-safe day difference: positive = dateStr is in the past relative to today
export function dayDiff(dateStr) {
  const today = new Date();
  const target = new Date(dateStr + 'T00:00:00');
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((todayMidnight - targetMidnight) / 86400000);
}

// --- Todos ---

export async function loadTodos() {
  const raw = await AsyncStorage.getItem(KEYS.TODOS);
  return raw ? JSON.parse(raw) : [];
}

export async function saveTodos(todos) {
  await AsyncStorage.setItem(KEYS.TODOS, JSON.stringify(todos));
}

export async function addTodo(todo) {
  const todos = await loadTodos();
  const newTodo = {
    id: Date.now().toString(),
    content: todo.content,
    type: todo.type,
    plannedTime: todo.plannedTime,
    date: todo.date,
    completed: false,
    planId: todo.planId ?? null,
    createdAt: new Date().toISOString(),
  };
  todos.push(newTodo);
  await saveTodos(todos);
  return newTodo;
}

export async function updateTodo(id, updates) {
  const todos = await loadTodos();
  const idx = todos.findIndex(t => t.id === id);
  if (idx === -1) return null;
  todos[idx] = { ...todos[idx], ...updates };
  await saveTodos(todos);
  return todos[idx];
}

export async function deleteTodo(id) {
  const todos = await loadTodos();
  await saveTodos(todos.filter(t => t.id !== id));
}

export async function deleteTodos(ids) {
  const todos = await loadTodos();
  await saveTodos(todos.filter(t => !ids.includes(t.id)));
}

export async function getTodosByDate(dateStr) {
  const todos = await loadTodos();
  return todos.filter(t => t.date === dateStr);
}

// --- Plans ---

export async function loadPlans() {
  const raw = await AsyncStorage.getItem(KEYS.PLANS);
  return raw ? JSON.parse(raw) : [];
}

export async function savePlans(plans) {
  await AsyncStorage.setItem(KEYS.PLANS, JSON.stringify(plans));
}

export async function addPlan(plan) {
  const plans = await loadPlans();
  const newPlan = {
    id: Date.now().toString(),
    content: plan.content,
    type: plan.type,
    plannedTime: plan.plannedTime,
    repeat: plan.repeat,       // 'daily' | 'weekly' | 'monthly'
    weekDays: plan.weekDays ?? [],   // [0-6] for weekly (0=Sun)
    monthDay: plan.monthDay ?? null, // 1-31 for monthly
    enabled: true,
    createdAt: new Date().toISOString(),
    lastGenDate: null,
  };
  plans.push(newPlan);
  await savePlans(plans);
  return newPlan;
}

export async function updatePlan(id, updates) {
  const plans = await loadPlans();
  const idx = plans.findIndex(p => p.id === id);
  if (idx === -1) return null;
  plans[idx] = { ...plans[idx], ...updates };
  await savePlans(plans);
  return plans[idx];
}

export async function deletePlan(id) {
  const [plans, todos] = await Promise.all([loadPlans(), loadTodos()]);
  await savePlans(plans.filter(p => p.id !== id));
  // Clear planId reference on todos generated from this plan
  const updated = todos.map(t => t.planId === id ? { ...t, planId: null } : t);
  await saveTodos(updated);
}

// Check if a plan should fire on a given date
function planMatchesDate(plan, dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const dow = d.getDay();
  const dom = d.getDate();
  if (plan.repeat === 'daily') return true;
  if (plan.repeat === 'weekly') return plan.weekDays.includes(dow);
  if (plan.repeat === 'monthly') return plan.monthDay === dom;
  return false;
}

// Generate todo instances for a date from all enabled plans (idempotent)
export async function generatePlanTodosForDate(dateStr) {
  const [plans, todos] = await Promise.all([loadPlans(), loadTodos()]);
  const enabledPlans = plans.filter(p => p.enabled);
  const newTodos = [];

  for (const plan of enabledPlans) {
    if (!planMatchesDate(plan, dateStr)) continue;
    // Skip if already generated for this date
    const exists = todos.some(t => t.planId === plan.id && t.date === dateStr);
    if (exists) continue;
    newTodos.push({
      id: `${plan.id}_${dateStr}`,
      content: plan.content,
      type: plan.type,
      plannedTime: plan.plannedTime,
      date: dateStr,
      completed: false,
      planId: plan.id,
      createdAt: new Date().toISOString(),
    });
  }

  if (newTodos.length > 0) {
    await saveTodos([...todos, ...newTodos]);
  }
  return newTodos.length;
}

// --- Checkins ---

export async function loadCheckins() {
  const raw = await AsyncStorage.getItem(KEYS.CHECKINS);
  return raw ? JSON.parse(raw) : {};
}

export async function saveCheckins(checkins) {
  await AsyncStorage.setItem(KEYS.CHECKINS, JSON.stringify(checkins));
}

export async function checkin(dateStr, note = '', isMakeup = false) {
  const checkins = await loadCheckins();
  checkins[dateStr] = {
    date: dateStr,
    note,
    isMakeup,
    checkedAt: new Date().toISOString(),
  };
  await saveCheckins(checkins);
}

export async function getCheckin(dateStr) {
  const checkins = await loadCheckins();
  return checkins[dateStr] || null;
}

// --- Stats ---

export async function getMonthStats(year, month) {
  const checkins = await loadCheckins();
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  const checkedDays = Object.keys(checkins).filter(d => d.startsWith(prefix)).length;

  const today = new Date();
  let consecutive = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    if (checkins[formatDate(d)]) consecutive++;
    else break;
  }

  return { daysInMonth, checkedDays, consecutive };
}

export function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayStr() {
  return formatDate(new Date());
}

export async function exportData() {
  const [todos, checkins, plans] = await Promise.all([loadTodos(), loadCheckins(), loadPlans()]);
  return JSON.stringify({ todos, checkins, plans, exportedAt: new Date().toISOString() }, null, 2);
}

export async function clearAllData() {
  await AsyncStorage.multiRemove([KEYS.TODOS, KEYS.CHECKINS, KEYS.PLANS, KEYS.QUICK_CHECKIN, KEYS.FITNESS_TYPES]);
}

// --- Fitness Types ---

export async function loadFitnessTypes() {
  const raw = await AsyncStorage.getItem(KEYS.FITNESS_TYPES);
  return raw ? JSON.parse(raw) : DEFAULT_FITNESS_TYPES;
}

export async function saveFitnessTypes(types) {
  await AsyncStorage.setItem(KEYS.FITNESS_TYPES, JSON.stringify(types));
}

// --- Quick Checkin Config ---

export async function loadQuickCheckinItems() {
  const raw = await AsyncStorage.getItem(KEYS.QUICK_CHECKIN);
  return raw ? JSON.parse(raw) : [];
}

export async function saveQuickCheckinItems(items) {
  await AsyncStorage.setItem(KEYS.QUICK_CHECKIN, JSON.stringify(items));
}

// One-tap checkin: mark today as checked-in and add all quick items as completed todos
export async function doQuickCheckin() {
  const today = todayStr();
  const items = await loadQuickCheckinItems();
  const todos = await loadTodos();

  const newTodos = items.map((item, i) => ({
    id: `quick_${today}_${i}`,
    content: item.content,
    type: item.type,
    plannedTime: item.plannedTime,
    date: today,
    completed: true,
    planId: null,
    createdAt: new Date().toISOString(),
  })).filter(nt => !todos.some(t => t.id === nt.id));

  if (newTodos.length > 0) {
    await saveTodos([...todos, ...newTodos]);
  }
  await checkin(today, '一键打卡', false);
  return items.length;
}
