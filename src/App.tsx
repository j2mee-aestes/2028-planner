import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useMemo, useState } from 'react';
import { DayDetail } from './components/DayDetail';
import { Potato } from './components/Potato';
import { FocusTimer } from './components/FocusTimer';
import { PracticeReset } from './components/PracticeReset';
import { PostponedSheet, usePostponed } from './components/PostponedSheet';
import { Toaster } from './components/ui';
import { diffDays, kstToday, weekday } from './lib/date';
import { ALLOWED_EMAIL, auth, firebaseEnabled, firestoreBackend, localBackend, login, logout } from './lib/firebase';
import { StoreProvider, useStore } from './lib/store';
import { EXAM_DATE } from './seed/calendar';
import { CalendarView } from './views/CalendarView';
import { ScoresView } from './views/ScoresView';
import { SettingsView } from './views/SettingsView';
import { StatsView } from './views/StatsView';

type View = 'calendar' | 'today' | 'stats' | 'scores' | 'settings';
const NAV: [View, string][] = [
  ['today', '오늘'],
  ['calendar', '달력'],
  ['stats', '통계'],
  ['scores', '성적'],
  ['settings', '설정'],
];

function Shell({ email }: { email?: string | null }) {
  const [view, setView] = useState<View>(() => { try { return (sessionStorage.getItem('view') as View) || 'today'; } catch { return 'today'; } });
  const { loaded } = useStore();
  const today = kstToday();
  useEffect(() => { try { sessionStorage.setItem('view', view); } catch {} }, [view]);
  const dday = diffDays(today, EXAM_DATE);

  // 매주 토요일: 미룬 할 일이 있으면 하루 한 번 자동으로 정리 창 띄우기
  const postponed = usePostponed();
  const [satPrompt, setSatPrompt] = useState(false);
  useEffect(() => {
    if (!loaded || weekday(today) !== 6 || postponed.length === 0) return;
    try {
      if (localStorage.getItem('postponed-prompt') === today) return;
      localStorage.setItem('postponed-prompt', today);
    } catch {}
    setSatPrompt(true);
  }, [loaded, today, postponed.length]);

  // 다크 전환 (설정의 시스템/라이트/다크와 같은 저장값 사용)
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch {}
  };

  return (
    <div className="mx-auto min-h-screen max-w-5xl">
      <header className="glass sticky top-0 z-30 flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6">
        <span className="pill-d on">D-{dday}</span>
        <nav className="ml-auto flex items-center gap-3.5 text-[15px] sm:gap-5">
          {NAV.map(([v, l]) => (
            <button key={v} onClick={() => setView(v)}
              className={`press pb-0.5 ${view === v ? 'border-b-[1.5px] border-[#111] text-[#111] dark:border-zinc-100 dark:text-zinc-100' : 'text-zinc-400'}`}>
              {l}
            </button>
          ))}
          <button onClick={toggleDark} className="press pb-0.5 text-zinc-400">{dark ? '라이트' : '다크'}</button>
        </nav>
      </header>
      <main className="min-w-0 px-4 pb-16 pt-3 md:px-6">
        {!loaded ? <p className="muted">불러오는 중…</p> : (
          <div key={view} className="anim-view">
            {view === 'calendar' && <CalendarView />}
            {view === 'today' && <div className="mx-auto max-w-xl"><DayDetail date={today} /></div>}
            {view === 'stats' && <StatsView />}
            {view === 'scores' && <ScoresView />}
            {view === 'settings' && <SettingsView email={email} />}
          </div>
        )}
      </main>
      <PostponedSheet open={satPrompt} onClose={() => setSatPrompt(false)} saturday />
      {loaded && <FocusTimer />}
      <PracticeReset />
      <Toaster />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(firebaseEnabled ? undefined : null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!firebaseEnabled) return;
    return onAuthStateChanged(auth!, async (u) => {
      if (u && ALLOWED_EMAIL && u.email?.toLowerCase() !== ALLOWED_EMAIL) {
        setErr(`${u.email} 계정은 허용되지 않았습니다.`);
        await logout();
        return;
      }
      setUser(u);
    });
  }, []);

  const backend = useMemo(() => (firebaseEnabled ? (user ? firestoreBackend(user.uid) : null) : localBackend()), [user]);

  if (firebaseEnabled && user === undefined) return <div className="p-8 text-center muted">로딩…</div>;
  if (!backend)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
        <Potato size={80} />
        <h1 className="text-2xl">2028 수능 플래너</h1>
        <button className="btn-primary px-6 py-2.5" onClick={() => login().catch((e) => setErr(e.message))}>Google로 로그인</button>
        {err && <p className="text-sm text-red-600">{err}</p>}
      </div>
    );
  return (
    <StoreProvider backend={backend} key={user?.uid ?? 'local'}>
      <Shell email={user?.email} />
    </StoreProvider>
  );
}
