import { useEffect, useState } from 'react';
import { DayDetail } from '../components/DayDetail';
import { WeekBoard } from '../components/WeekBoard';
import { IconChevronLeft, IconChevronRight } from '../components/icons';
import { Sheet } from '../components/ui';
import { addDays, addMonths, eachDay, endOfMonth, fmtMin, isWeekend, kstToday, prettyDate, startOfMonth, startOfWeek, weekday } from '../lib/date';
import { phaseLabel } from '../lib/plan';
import { dayMinutes, tasksOf } from '../lib/stats';
import { useStore } from '../lib/store';
import { PLAN_START } from '../seed/calendar';
import { SUBJECTS, subjectOf } from '../seed/subjects';

type Mode = 'month' | 'week' | 'day';
const WD = ['일', '월', '화', '수', '목', '금', '토'];

const useWide = () => {
  const q = '(min-width: 1024px)';
  const [w, setW] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setW(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return w;
};

function useDaySummary() {
  const { plan, day } = useStore();
  return (d: string) => {
    const rec = day(d);
    const tasks = tasksOf(plan, d, rec);
    const subj = SUBJECTS.map((s) => {
      const ts = tasks.filter((t) => t.subject === s.id);
      return { id: s.id, n: ts.length, done: ts.filter((t) => t.done).length };
    }).filter((x) => x.n);
    return { tasks, subj, min: dayMinutes(rec), off: plan.off.get(d), hol: plan.holidays.get(d) };
  };
}

export function CalendarView() {
  const today = kstToday();
  const [mode, setMode] = useState<Mode>('month');
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [sheet, setSheet] = useState(false);
  const wide = useWide();
  const { plan, data } = useStore();
  const sum = useDaySummary();

  const pick = (d: string) => {
    setSelected(d);
    if ((!wide && mode !== 'day') || mode === 'week') setSheet(true);
  };
  const move = (n: number) =>
    setCursor((c) => (mode === 'month' ? addMonths(c, n) : addDays(c, mode === 'week' ? 7 * n : n)));
  useEffect(() => { if (mode === 'day') setSelected(cursor); }, [cursor, mode]);

  const title =
    mode === 'month'
      ? `${cursor.slice(0, 4)}년 ${Number(cursor.slice(5, 7))}월`
      : mode === 'week'
        ? `${prettyDate(startOfWeek(cursor))}~${prettyDate(addDays(startOfWeek(cursor), 6))}`
        : prettyDate(cursor);

  const header = (
    <div className="mb-3 flex flex-wrap items-end gap-2 px-1">
      <div className="mr-auto flex items-end gap-1">
        <button className="icon-btn h-8 w-8" onClick={() => move(-1)} aria-label="이전"><IconChevronLeft size={18} /></button>
        <h1 className="min-w-[6.5rem] text-center leading-none">
          {mode === 'month' ? (
            <><span className="block text-[13px] text-zinc-400">{cursor.slice(0, 4)}년</span><span className="text-[32px]">{Number(cursor.slice(5, 7))}월</span></>
          ) : <span className="text-lg">{title}</span>}
        </h1>
        <button className="icon-btn h-8 w-8" onClick={() => move(1)} aria-label="다음"><IconChevronRight size={18} /></button>
      </div>
      <button className="pill-d" onClick={() => { setCursor(today); setSelected(today); }}>오늘</button>
      {(['month', 'week', 'day'] as Mode[]).map((v) => (
        <button key={v} className={`pill-d ${mode === v ? 'on' : ''}`} onClick={() => setMode(v)}>{{ month: '월', week: '주', day: '일' }[v]}</button>
      ))}
    </div>
  );

  let body;
  if (mode === 'month') {
    const first = startOfWeek(startOfMonth(cursor));
    const last = addDays(startOfWeek(endOfMonth(cursor)), 6);
    const m = cursor.slice(0, 7);
    const all = [...eachDay(first, last)];
    const weeks = Array.from({ length: all.length / 7 }, (_, i) => all.slice(i * 7, i * 7 + 7));
    const monthMin = all.filter((d) => d.slice(0, 7) === m).reduce((a, d) => a + sum(d).min, 0);
    const studied = all.filter((d) => d.slice(0, 7) === m && sum(d).min > 0).length;
    body = (
      <div>
        <div className="panel mb-3 flex items-end justify-between px-5 py-3.5">
          <div><div className="label">이번 달 순공시간</div>
            <div className="mt-1 text-[30px] leading-none tabular-nums">{Math.floor(monthMin / 60)}<small className="mx-1 text-[14px] text-zinc-400">시간</small>{monthMin % 60}<small className="ml-1 text-[14px] text-zinc-400">분</small></div></div>
          <div className="text-right"><div className="label">공부한 날</div><div className="mt-1 text-[30px] leading-none tabular-nums">{studied}<small className="ml-1 text-[14px] text-zinc-400">일</small></div></div>
        </div>
        <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[13px] text-zinc-400 sm:grid-cols-[repeat(7,minmax(0,1fr))_3.5rem]">
          {WD.map((w, i) => <div key={w} className={i === 0 ? 'text-rose-400' : ''}>{w}</div>)}
          <div className="hidden sm:block">주간</div>
        </div>
        <div className="space-y-1">
        {weeks.map((wk) => (
          <div key={wk[0]} className="grid grid-cols-7 gap-1 sm:grid-cols-[repeat(7,minmax(0,1fr))_3.5rem]">
            {wk.map((d) => {
              const s = sum(d);
              const out = d.slice(0, 7) !== m;
              const red = weekday(d) === 0 || !!s.hol;
              const isSel = selected === d && wide;
              const start = d === PLAN_START;
              return (
                <button key={d} onClick={() => pick(d)}
                  className={`press flex min-h-[4.6rem] flex-col items-center gap-1 rounded-[14px] px-1 pb-1.5 pt-1.5 sm:min-h-[5.6rem] ${
                    out ? 'bg-transparent text-zinc-300 dark:text-zinc-700'
                    : start ? 'bg-[#111] text-white dark:bg-zinc-100 dark:text-[#111]'
                    : s.off ? 'border-[1.5px] border-dashed border-zinc-200 dark:border-zinc-700'
                    : 'bg-[#f5f5f5] dark:bg-[#1c1c1c]'} ${isSel ? 'ring-[1.5px] ring-[#111] dark:ring-zinc-100' : ''}`}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[15px] ${
                    d === today ? 'bg-[#111] text-white dark:bg-zinc-100 dark:text-[#111]' : red && !out && !start ? 'text-rose-400' : ''}`}>
                    {Number(d.slice(8))}
                  </span>
                  {!out && plan.events[d] && <span className="max-w-full truncate px-0.5 text-[10px] text-zinc-500">{plan.events[d][0].title.split(' (')[0].split(' ·')[0]}</span>}
                  {!out && !s.off && s.subj.length > 0 && (
                    <div className="flex w-full gap-[2px] px-1">
                      {s.subj.map((x) => (
                        <span key={x.id} title={`${subjectOf(x.id).name} ${x.done}/${x.n}`}
                          className={`h-[3px] flex-1 rounded-full ${x.done === x.n ? (start ? 'bg-white dark:bg-[#111]' : 'bg-[#111] dark:bg-zinc-100') : 'bg-zinc-300 dark:bg-zinc-700'}`} />
                      ))}
                    </div>
                  )}
                  <span className={`mt-auto text-[11px] tabular-nums ${start ? 'opacity-70' : 'text-zinc-500'}`}>
                    {out ? '' : s.off ? '휴' : start && !s.min ? '시작' : s.min > 0 ? fmtMin(s.min) : ''}
                  </span>
                </button>
              );
            })}
            <div className="hidden items-end justify-center pb-2 text-[13px] tabular-nums sm:flex">
              {(() => { const t = wk.reduce((a, d) => a + sum(d).min, 0); return t ? fmtMin(t) : <span className="muted">-</span>; })()}
            </div>
          </div>
        ))}
        </div>
        <Legend />
      </div>
    );
  } else if (mode === 'week') {
    const ws = startOfWeek(cursor);
    const ds = [...eachDay(ws, addDays(ws, 6))];
    const total = ds.reduce((a, d) => a + sum(d).min, 0);
    const target = ds.reduce((a, d) => a + (plan.off.has(d) ? 0 : isWeekend(d) ? data.settings.targets.weekend : data.settings.targets.weekday), 0);
    body = (
      <div>
        <div className="mb-3 flex items-baseline gap-2 text-sm">
          <span className="muted">이번 주</span>
          <span className="text-lg tabular-nums">{fmtMin(total)}</span>
          <span className="muted">/ 목표 {fmtMin(target)} · {target ? Math.round((total / target) * 100) : 0}%</span>
        </div>
        <WeekBoard days={ds} today={today} onOpen={(d) => { setSelected(d); setSheet(true); }} />
      </div>
    );
  } else {
    body = <DayDetail date={cursor} />;
  }

  return (
    <div className="lg:flex lg:gap-6">
      <div className="min-w-0 flex-1">
        {header}
        <PhaseBar d={mode === 'day' ? cursor : selected} />
        {body}
      </div>
      {wide && mode === 'month' && (
        <aside className="w-[26rem] shrink-0">
          <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto pr-1"><DayDetail date={selected} /></div>
        </aside>
      )}
      {(!wide || mode === 'week') && (
        <Sheet open={sheet} onClose={() => setSheet(false)} title="">
          <DayDetail date={selected} />
        </Sheet>
      )}
    </div>
  );
}

function PhaseBar({ d }: { d: string }) {
  const { plan, data } = useStore();
  const ph = plan.phase(d);
  const exam = data.settings.school.exams.find((e) => d >= addDays(e.start, -data.settings.school.examLeadDays) && d <= e.end);
  return (
    <div className="mb-2 text-xs muted">
      {phaseLabel(d, ph)}
      {exam && ` · ${exam.name} 대비 (시험 ${prettyDate(exam.start)}~${prettyDate(exam.end)})`}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex justify-between text-[12px] text-zinc-400">
      <span>막대 = 과목별 완료 (검정 = 끝)</span><span>점선 = 쉬는 날 · 검정 칸 = 커리 시작</span>
    </div>
  );
}
