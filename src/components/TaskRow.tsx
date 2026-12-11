import { useState } from 'react';
import type { TaskActions } from '../lib/actions';
import type { DayTask } from '../lib/stats';
import { subjectOf } from '../seed/subjects';
import { Check } from './ui';

/** 할 일 한 줄: 네모 체크 · 과목 · 제목(눌러서 수정) · 미루기. size='lg' 는 주간 보드용 카드 */
export function TaskRow({ t, date, a, size = 'md', drag, dimmed }: {
  t: DayTask; date: string; a: TaskActions; size?: 'md' | 'lg'; meta?: boolean;
  /** 주간 보드 끌어서 옮기기 핸들러 */
  drag?: { onMouseDown: (e: React.MouseEvent) => void; onTouchStart: (e: React.TouchEvent) => void };
  dimmed?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(t.title);
  const save = () => {
    const v = text.trim();
    if (v && v !== t.title) a.rename(t, date, v);
    setEditing(false);
  };
  const sc = a.scoreByTask[t.id];
  const lg = size === 'lg';
  const sub = subjectOf(t.subject);

  return (
    <li {...drag}
      className={`group relative flex items-start gap-3 transition-opacity ${dimmed ? 'opacity-30' : ''} ${drag ? 'drag-card' : ''} ${
        lg ? 'rounded-2xl bg-white py-3 pl-4 pr-3 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-[#1a1a1a]' : 'border-b border-zinc-100 py-3 dark:border-zinc-800'}`}>
      {lg && <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#111] dark:bg-zinc-200" />}
      <span className="pt-[3px]"><Check checked={t.done} onChange={() => a.toggle(t, date)} label={t.title} /></span>
      {!lg && <span className="w-12 shrink-0 pt-[3px] text-[13px] text-zinc-400">{sub.short === '기' ? '내 일' : sub.name.replace('통합', '')}</span>}
      <div className="min-w-0 flex-1">
        {editing ? (
          <input autoFocus className="input py-1" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }} onBlur={save} />
        ) : (
          <button className={`block w-full text-left ${lg ? 'text-[16px]' : 'text-[16px]'} leading-snug transition-colors duration-300 ${t.done ? 'text-zinc-300 line-through decoration-zinc-300 dark:text-zinc-600' : ''}`}
            onClick={() => { setText(t.title); setEditing(true); }} title="눌러서 수정">
            {t.plan?.book ? <BookTag book={t.plan.book} /> : t.kind === 'mock' && <span className="mr-1.5 rounded-md border border-zinc-300 px-1.5 align-[2px] text-[11px] text-zinc-500 dark:border-zinc-600">모고</span>}
            {t.custom && lg && <span className="mr-1.5 rounded-md bg-[#111] px-1.5 align-[2px] text-[11px] text-white dark:bg-zinc-100 dark:text-[#111]">내 할 일</span>}
            {t.title}
          </button>
        )}
        {(lg || t.plan?.estMin) && (
          <div className="mt-0.5 text-[12px] text-zinc-400">
            {lg ? sub.name : ''}{lg && t.plan?.estMin ? ' · ' : ''}{t.plan?.estMin ? `약 ${t.plan.estMin}분` : ''}{!lg && t.plan?.tentative ? ' · 미확정' : ''}
          </div>
        )}
        {t.kind === 'mock' && t.done && (
          <button className="press mt-1 text-[13px] underline underline-offset-2" onClick={() => a.openScore(t)}>
            {sc ? `점수 ${sc.subjects[t.subject]?.raw ?? '-'}점 · 수정` : '점수 입력'}
          </button>
        )}
      </div>
      <button className="link shrink-0 pt-[3px]" onClick={() => a.postpone(t, date)}>미루기</button>
    </li>
  );
}

/** 교재 꼬리표: 마플 · 한완기 대수 · 수특 · 이감 … */
export function BookTag({ book }: { book: string }) {
  return <span className="mr-1.5 inline-block rounded-md bg-[#efefef] px-1.5 align-[2px] text-[11px] leading-[18px] text-zinc-600 dark:bg-[#2a2a2a] dark:text-zinc-300">{book}</span>;
}
