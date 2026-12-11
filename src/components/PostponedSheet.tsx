import { useMemo } from 'react';
import { useTaskActions } from '../lib/actions';
import { kstToday, prettyDate, startOfWeek } from '../lib/date';
import { postponedList } from '../lib/stats';
import { useStore } from '../lib/store';
import { subjectOf } from '../seed/subjects';
import { BookTag } from './TaskRow';
import { Sheet } from './ui';
import { WeeklyReview } from './WeeklyReview';

export function usePostponed() {
  const { plan, data } = useStore();
  return useMemo(() => postponedList(plan, data), [plan, data]);
}

/** 미룬 할 일 목록: 오늘 하기 · 되돌리기 · 다른 날로 · 삭제(완전 삭제) */
export function PostponedList() {
  const list = usePostponed();
  const a = useTaskActions();
  const today = kstToday();
  if (!list.length) return <p className="py-8 text-center text-[15px] muted">미룬 할 일이 없어요</p>;
  return (
    <ul>
      {list.map((p) => (
        <li key={`${p.date}:${p.id}`} className="border-b border-zinc-100 py-3 dark:border-zinc-800">
          <div className="flex items-baseline gap-3">
            <span className="w-12 shrink-0 text-[13px] text-zinc-400">{subjectOf(p.subject).name.replace('통합', '')}</span>
            <span className="min-w-0 flex-1 text-[16px] leading-snug">
              {p.book ? <BookTag book={p.book} /> : p.kind === 'mock' && <span className="mr-1.5 rounded-md border border-zinc-300 px-1.5 align-[2px] text-[11px] text-zinc-500">모고</span>}
              {p.title}
            </span>
            <span className="shrink-0 text-[12px] text-zinc-400">{prettyDate(p.date)}</span>
          </div>
          <div className="mt-1.5 flex gap-3 pl-[60px]">
            <button className="link text-[#111] dark:text-zinc-100" onClick={() => a.moveTo(p, today)}>오늘 하기</button>
            <button className="link" onClick={() => a.restore(p)}>되돌리기</button>
            <label className="link relative cursor-pointer">
              다른 날로
              <input type="date" className="absolute inset-0 cursor-pointer opacity-0" min={today}
                onChange={(e) => e.target.value && a.moveTo(p, e.target.value)} aria-label="옮길 날짜" />
            </label>
            <button className="link ml-auto" onClick={() => a.purge(p)}>삭제</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PostponedSheet({ open, onClose, saturday }: { open: boolean; onClose: () => void; saturday?: boolean }) {
  const list = usePostponed();
  const today = kstToday();
  return (
    <Sheet open={open} onClose={onClose} title={saturday ? '토요일 정리 시간' : `미룬 할 일 ${list.length}개`}>
      {saturday && (
        <div className="panel mb-5 p-4">
          <div className="mb-3 text-[15px]">이번 주 회고</div>
          <WeeklyReview ws={startOfWeek(today)} />
        </div>
      )}
      {saturday && <div className="mb-1 text-[15px]">미룬 할 일 {list.length}개</div>}
      <PostponedList />
    </Sheet>
  );
}
