// Shift Scheduler - React + Tailwind + Firebase Firestore
import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, getDocs, onSnapshot, deleteDoc, doc } from "firebase/firestore"; 

// --- Настройка Firebase ---
const firebaseConfig = {
  apiKey: "AIzaSyASTUImBuyYhsDCfIPpd4_UxVao8hbaUJM",
  authDomain: "Тshift-scheduler-9a21c.firebaseapp.com",
  projectId: "shift-scheduler-9a21c",
  storageBucket: "shift-scheduler-9a21c.firebasestorage.app",
  messagingSenderId: "722553253857",
  appId: "G-1TJM2C1BX3"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Константы ---
const NAMES = ['Артём', 'Анастасия', 'Ксения', 'Ольга', 'Адель'];
const MAX_PER_SLOT = 2;
const ADMIN_PASSWORD = '9119';

// --- Вспомогательные функции ---
const timeToMinutes = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const diffHours = (start, end) => (timeToMinutes(end) - timeToMinutes(start)) / 60;
const overlaps = (aStart, aEnd, bStart, bEnd) =>
  timeToMinutes(aStart) < timeToMinutes(bEnd) && timeToMinutes(bStart) < timeToMinutes(aEnd);

export default function App() {
  const [name, setName] = useState('');
  const [adminMode, setAdminMode] = useState(false);
  const [password, setPassword] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('15:00');
  const [slots, setSlots] = useState([]);
  const [error, setError] = useState('');

  // --- Загрузка слотов с Firestore в реальном времени ---
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "slots"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setSlots(data);
    });
    return () => unsubscribe();
  }, []);

  const totalHoursForName = (who) => {
    return slots.filter(s => s.name === who && s.date === date)
                .reduce((sum, s) => sum + diffHours(s.start_time, s.end_time), 0);
  };

  const canAddSlot = () => name && timeToMinutes(endTime) > timeToMinutes(startTime);

  const handleAdd = async () => {
    setError('');
    if (!canAddSlot()) return setError('Неправильное время или не выбрано имя');

    const overlapping = slots.filter(s => overlaps(s.start_time, s.end_time, startTime, endTime));
    if (overlapping.length >= MAX_PER_SLOT) return setError(`В выбранном времени уже ${MAX_PER_SLOT} человека(а).`);

    try {
      await addDoc(collection(db, "slots"), { name, date, start_time: startTime, end_time: endTime });
    } catch (e) {
      setError("Ошибка при добавлении слота");
    }
  };

  const handleDelete = async (id) => {
    const slot = slots.find(s => s.id === id);
    if (!slot) return setError("Слот не найден");

    if (!adminMode && slot.name !== name) return setError('Можно удалять только свои слоты');

    try {
      await deleteDoc(doc(db, "slots", id));
    } catch (e) {
      setError("Ошибка при удалении слота");
    }
  };

  const handleAdminLogin = () => {
    if (password === ADMIN_PASSWORD) {
      setAdminMode(true);
      setError('');
    } else {
      setError('Неверный пароль админа');
    }
  };

  const userTotal = useMemo(() => (name ? totalHoursForName(name) : 0), [name, slots, date]);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto bg-white shadow-md rounded-2xl p-6">
        <h1 className="text-2xl font-semibold mb-4">Планировщик смен</h1>

        {!adminMode && (
          <div className="mb-4">
            <label className="block text-sm">Пароль администратора</label>
            <input type="password" className="mt-1 block w-full rounded-md border p-2" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Введите пароль для админа" />
            <button className="mt-2 px-4 py-2 bg-blue-600 text-white rounded" onClick={handleAdminLogin}>Войти как админ</button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div>
            <label className="block text-sm">Имя</label>
            <select className="mt-1 block w-full rounded-md border p-2" value={name} onChange={(e) => setName(e.target.value)}>
              <option value="">-- Выбери имя --</option>
              {NAMES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm">Дата</label>
            <input type="date" className="mt-1 block w-full rounded-md border p-2" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col">
            <label className="block text-sm">Время слота</label>
            <div className="flex gap-2 mt-1">
              <input type="time" className="rounded-md border p-2" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <input type="time" className="rounded-md border p-2" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
            <div className="text-xs text-gray-500 mt-2">Максимум в одном слоте: {MAX_PER_SLOT} человека(а).</div>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <button className={`px-4 py-2 rounded-md ${canAddSlot() ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-700 cursor-not-allowed'}`} onClick={handleAdd} disabled={!canAddSlot()}>Добавить слот</button>
          <div className="flex-1" />
          <div className="text-sm">Текущие часы за {date} для {name || '...'}: <strong>{userTotal.toFixed(2)} ч.</strong></div>
        </div>

        {error && <div className="text-red-600 mb-4">{error}</div>}

        <div>
          <h2 className="text-lg font-medium mb-2">Слоты на {date}</h2>
          {slots.length === 0 && <div className="text-gray-500">Пока нет слотов.</div>}
          {slots.map(s => (
            <div key={s.id} className="flex items-center justify-between border rounded-lg p-3">
              <div>
                <div className="text-sm font-medium">{s.name}</div>
                <div className="text-xs text-gray-600">{s.start_time} — {s.end_time}</div>
              </div>
              <div className="flex items-center gap-2">
                <button className="px-2 py-1 text-sm bg-red-100 rounded" onClick={() => handleDelete(s.id)}>Удалить</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}