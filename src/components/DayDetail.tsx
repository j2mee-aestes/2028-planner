import { useEffect, useMemo, useState } from 'react';
import { useTaskActions } from '../lib/actions';
import { diffDays, fmtClock, fmtHM, isWeekend, kstToday, prettyDate, uid, weekday } from '../lib/date';
import { phaseLabel } from '../lib/plan';
import { dayMinutes, overdue, tasksOf } from '../lib/stats';
import { useStore } from '../lib/store';
import { elapsedMs, useTimer } from '../lib/timer';
import type { TaskKind } from '../lib/types';
import { EXAM_DATE } from '../seed/calendar';
import { SUBJECTS, subjectOf } from '../seed/subjects';
import { openFocus } from './FocusTimer';
import { Potato } from './Potato';
import { PostponedList, PostponedSheet, usePostponed } from './PostponedSheet';
import { BookTag, TaskRow } from './TaskRow';
import { Timeline } from './Timeline';
import { Check, Disclosure, Sheet, SubjectSelect, Tabs } from './ui';

type Tab = 'tasks' | 'time' | 'later' | 'memo';
const ORDER = Object.fromEntries(SUBJECTS.map((s, i) => [s.id, i]));
const HM = ({ min }: { min: number }) => (
  <span className="tabular-nums">
    {Math.floor(min / 60)}<small className="mx-1 text-[15px] text-zinc-400">시간</small>
    {Math.round(min % 60)}<small className="ml-1 text-[15px] text-zinc-400">분</small>
  </span>
);

export function DayDetail({ date }: { date: string }) {
  const { plan, data, day, updateDay } = useStore();
  const rec = day(date);
  const today = kstToday();
  const isToday = date === today;
  const tasks = tasksOf(plan, date, rec).sort((x, y) => Number(x.done) - Number(y.done) || (ORDER[x.subject] ?? 99) - (ORDER[y.subject] ?? 99));
  const total = dayMinutes(rec);
  const target = isWeekend(date) ? data.settings.targets.weekend : data.settings.targets.weekday;
  const off = plan.off.get(date);
  const hol = plan.holidays.get(date);
  const late = useMemo(() => (isToday ? overdue(plan, data, today) : []), [isToday, today, plan, data]);
  const a = useTaskActions();
  const postponed = usePostponed();
  const { rt, start } = useTimer();
  const [tab, setTab] = useState<Tab>('tasks');
  const [picker, setPicker] = useState(false);
  const [satSheet, setSatSheet] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!rt || rt.pausedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [rt]);

  // 진행 중인 타이머 시간도 오늘 진행에 반영
  const live = isToday && rt ? Math.floor(elapsedMs(rt, now) / 60000) : 0;
  const done = total + live;
  const left = Math.max(0, target - done);
  const pct = Math.min(100, (done / Math.max(1, target)) * 100);
  const mood = left === 0 && done > 0 ? 'done' : rt && !rt.pausedAt && isToday ? 'study' : 'idle';
  const next = tasks.find((t) => !t.done);

  // 할 일 추가 · 시간 직접 입력
  const [nSub, setNSub] = useState('etc');
  const [nTitle, setNTitle] = useState('');
  const [nKind, setNKind] = useState<TaskKind>('study');
  const addTask = () => {
    if (!nTitle.trim()) return;
    updateDay(date, (d) => ({ ...d, custom: [...d.custom, { id: `c-${uid()}`, subject: nSub, title: nTitle.trim(), kind: nKind }] }));
    setNTitle('');
  };
  const [mSub, setMSub] = useState('math');
  const [mH, setMH] = useState('');
  const [mM, setMM] = useState('');
  const addLog = () => {
    const min = (Number(mH) || 0) * 60 + (Number(mM) || 0);
    if (min <= 0) return;
    updateDay(date, (d) => ({ ...d, logs: [...d.logs, { id: uid(), subject: mSub, min, src: 'manual' }] }));
    setMH('');
    setMM('');
  };
  const doneN = tasks.filter((t) => t.done).length;
  const sat = isToday && weekday(today) === 6 && postponed.length > 0;

  return (
    <div className="space-y-4">
      {/* 날짜 · 단계 · 일정 */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-1">
        <h2 className="text-xl">{prettyDate(date)}</h2>
        <span className="text-[13px] text-zinc-400">{phaseLabel(date, plan.phase(date))}</span>
        {hol && <span className="text-[13px] text-rose-400">{hol}</span>}
        {off && <span className="text-[13px] text-zinc-400">· 쉬는 날</span>}
        {plan.events[date]?.map((e) => <span key={e.title} className="pill-d">{e.title.split(' (')[0]}</span>)}
      </div>

      {/* 회색 패널: 목표까지 남은 시간 + 감자 진행 선 + 순공시간 */}
      <section className="panel px-5 pb-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label">{left > 0 ? (isToday ? '오늘 목표까지' : '목표까지') : '오늘 목표'}</div>
            <div className="mt-1 text-[40px] leading-none">{left > 0 ? <HM min={left} /> : '달성!'}</div>
          </div>
          <div className="min-w-0 text-right">
            {rt && isToday ? (
              <><div className="text-[17px]">지금 {subjectOf(rt.subject).name}</div><div className="label">{rt.pausedAt ? '일시정지' : '공부 중'}</div></>
            ) : next ? (
              <><div className="label">다음 할 일</div><div className="max-w-[11rem] truncate text-[15px]">{next.title}</div></>
            ) : null}
          </div>
        </div>
        <div className="relative mt-2 h-[78px]">
          <div className="absolute inset-x-0 bottom-[10px] h-[1.5px] rounded bg-zinc-300 dark:bg-zinc-700" />
          <div className="absolute bottom-[9.5px] left-0 h-[2.5px] rounded bg-[#111] transition-[width] duration-700 dark:bg-zinc-100"
            style={{ width: `${pct}%`, transitionTimingFunction: 'var(--ease-spring)' }} />
          <div className="absolute bottom-[6px] text-[#111] transition-[left] duration-700 dark:text-zinc-100"
            style={{ left: `clamp(0px, calc(${pct}% - 40px), calc(100% - 78px))`, transitionTimingFunction: 'var(--ease-spring)' }}>
            <Potato mood={mood} size={64} fill="var(--potato-fill, #fff)" />
          </div>
        </div>
        <div className="flex justify-between text-[12px] text-zinc-400"><span>0시간</span><span>목표 {fmtHM(target)}</span></div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <div className="label">{isToday ? '오늘 순공시간' : '순공시간'}</div>
            <div className="mt-1 text-[34px] leading-none"><HM min={done} /></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-[13px] text-zinc-400 min-[380px]:inline">수능 D-{diffDays(today, EXAM_DATE)}</span>
            {isToday && (rt ? (
              <button className="btn-primary" onClick={openFocus}>{fmtClock(elapsedMs(rt, now)).slice(0, 5)} 열기</button>
            ) : (
              <button className="btn-outline" onClick={() => setPicker(true)}>공부 시작</button>
            ))}
          </div>
        </div>
      </section>

      {/* 기록 칩 + 직접 입력 */}
      <Disclosure className="px-1" title={
        <span className="text-[13px] text-zinc-400">
          {rec.logs.length ? `기록 ${rec.logs.length}개 · ` : ''}시간 직접 입력
        </span>}>
        <div className="space-y-2 pt-2">
          {rec.logs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {rec.logs.map((l) => (
                <span key={l.id} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 py-0.5 pl-2.5 pr-1 text-[13px] dark:border-zinc-700">
                  {subjectOf(l.subject).name} {fmtHM(l.min)}{l.src === 'timer' ? ' ⋅ 타이머' : ''}
                  <button className="link px-1" onClick={() => updateDay(date, (d) => ({ ...d, logs: d.logs.filter((x) => x.id !== l.id) }))}>삭제</button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <SubjectSelect value={mSub} onChange={setMSub} className="!w-24 shrink-0 py-1.5" />
            <input className="input !w-16 min-w-0 px-2 py-1.5" inputMode="numeric" placeholder="시간" value={mH} onChange={(e) => setMH(e.target.value)} />
            <input className="input !w-16 min-w-0 px-2 py-1.5" inputMode="numeric" placeholder="분" value={mM} onChange={(e) => setMM(e.target.value)} />
            <button className="btn-primary ml-auto" onClick={addLog}>기록</button>
          </div>
        </div>
      </Disclosure>

      {sat && (
        <button onClick={() => setSatSheet(true)} className="press flex w-full items-center justify-between rounded-2xl bg-[#111] px-4 py-3 text-left text-[15px] text-white dark:bg-zinc-100 dark:text-[#111]">
          토요일 정리 시간 · 미룬 할 일 {postponed.length}개 <span className="text-[13px] opacity-70">정리하기</span>
        </button>
      )}

      <div>
        <Tabs value={tab} onChange={setTab} options={[
          ['tasks', '할 일'], ['time', '타임라인'], ['later', `미룬 일${postponed.length ? ` ${postponed.length}` : ''}`], ['memo', '메모'],
        ]} />

        {tab === 'tasks' && (
          <div>
            {late.length > 0 && (
              <Disclosure className="border-b border-zinc-100 py-3 dark:border-zinc-800"
                title={<span className="text-[14px] text-zinc-500">밀린 항목 {late.length}개 · 최근 2주</span>}>
                <ul className="pt-1">
                  {late.map((t) => (
                    <li key={`${t.date}-${t.id}`} className="flex items-center gap-3 py-1.5 text-[15px]">
                      <Check checked={false} onChange={() => a.toggle(t, t.date)} label={t.title} />
                      <span className="min-w-0 flex-1 truncate">{t.plan?.book && <BookTag book={t.plan.book} />}{t.title}</span>
                      <span className="text-[12px] text-zinc-400">{prettyDate(t.date)}</span>
                      <button className="link" onClick={() => a.postpone(t, t.date)}>미루기</button>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            )}
            {tasks.length === 0 && (
              <div className="flex flex-col items-center gap-1 py-8 text-[15px] text-zinc-400">
                <Potato size={44} />
                {off ? '오늘은 쉬는 날이에요' : '배정된 할 일이 없어요'}
              </div>
            )}
            <ul>{tasks.map((t) => <TaskRow key={t.id} t={t} date={date} a={a} />)}</ul>
            <div className="flex items-center gap-2 border-b border-zinc-100 py-2 dark:border-zinc-800">
              <SubjectSelect value={nSub} onChange={setNSub} className="!w-[4.5rem] shrink-0 bg-transparent px-0 py-1 text-[13px] text-zinc-400" />
              <input className="min-w-0 flex-1 bg-transparent py-1 text-[16px] outline-none placeholder:text-zinc-300"
                placeholder="+ 할 일을 적고 Enter" value={nTitle} onChange={(e) => setNTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTask()} />
              <button className={`pill-d ${nKind === 'mock' ? 'on' : ''}`} onClick={() => setNKind(nKind === 'mock' ? 'study' : 'mock')}>모고</button>
            </div>
            <div className="mt-2 text-right text-[12px] text-zinc-400 tabular-nums">{doneN} / {tasks.length}</div>
          </div>
        )}
        {tab === 'time' && <div className="pt-3"><Timeline date={date} tasks={tasks} /></div>}
        {tab === 'later' && <PostponedList />}
        {tab === 'memo' && (
          <textarea className="input mt-3 min-h-[8rem]" placeholder="오늘의 메모" value={rec.memo ?? ''}
            onChange={(e) => updateDay(date, (d) => ({ ...d, memo: e.target.value }))} />
        )}
      </div>

      <Sheet open={picker} onClose={() => setPicker(false)} title="어떤 과목을 공부할까요?">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {SUBJECTS.filter((s) => s.active).map((s) => (
            <button key={s.id} className="btn-outline py-3" onClick={() => { start(s.id); setPicker(false); openFocus(); }}>{s.name}</button>
          ))}
        </div>
      </Sheet>
      {a.scoreModal}
      <PostponedSheet open={satSheet} onClose={() => setSatSheet(false)} saturday />
    </div>
  );
}
