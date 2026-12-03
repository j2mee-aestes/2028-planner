import { useState } from 'react';
import { diffDays, kstToday, uid } from '../lib/date';
import { useStore } from '../lib/store';
import { EVENTS, EXAM_DATE } from '../seed/calendar';

/** 시험 · D-day: 내신·학평·모평·수능은 자동, 직접 추가도 가능. 가장 가까운 시험은 검정 알약 */
export function DdayCard() {
  const { data, updateSettings } = useStore();
  const today = kstToday();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const custom = data.settings.ddays ?? [];
  const items = [
    ...data.settings.school.exams.map((e) => ({ id: `s-${e.name}`, name: e.name, date: e.start, auto: true, tentative: false })),
    ...EVENTS.map((e) => ({ id: `e-${e.date}`, name: e.title.split(' (')[0].split(' ·')[0], date: e.date, auto: true, tentative: !!e.tentative })),
    { id: 'csat', name: '2028 수능', date: EXAM_DATE, auto: true, tentative: false },
    ...custom.map((c) => ({ ...c, auto: false, tentative: false })),
  ].filter((x) => x.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const add = () => {
    if (!name.trim() || !date) return;
    updateSettings((s) => ({ ...s, ddays: [...(s.ddays ?? []), { id: uid(), name: name.trim(), date }] }));
    setName('');
    setDate('');
  };

  return (
    <section className="card px-5 py-4">
      <div className="flex items-center gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
        <input className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-300" placeholder="시험 이름" value={name}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <input type="date" className="w-[8.5rem] bg-transparent text-[13px] text-zinc-500 outline-none" value={date} onChange={(e) => setDate(e.target.value)} aria-label="날짜" />
        <button className="btn-primary rounded-xl px-3 py-1 text-[13px]" onClick={add}>추가</button>
      </div>
      <ul>
        {items.map((x, i) => (
          <li key={x.id} className="flex items-center gap-3 border-b border-zinc-100 py-2.5 last:border-0 dark:border-zinc-800">
            <span className="min-w-0 flex-1 truncate text-[16px]">{x.name}{x.tentative && <span className="ml-1 text-[12px] text-zinc-400">미확정</span>}</span>
            <span className="text-[13px] tabular-nums text-zinc-400">{Number(x.date.slice(5, 7))}/{Number(x.date.slice(8))}</span>
            <span className={`pill-d ${i === 0 ? 'on' : ''}`}>{diffDays(today, x.date) === 0 ? 'D-day' : `D-${diffDays(today, x.date)}`}</span>
            {x.auto ? <span className="w-6" /> : (
              <button className="link w-6" onClick={() => updateSettings((s) => ({ ...s, ddays: (s.ddays ?? []).filter((c) => c.id !== x.id) }))}>삭제</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
