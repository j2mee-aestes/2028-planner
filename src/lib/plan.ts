import { CURRICULUM } from '../seed/curriculum';
import { CATCHUP_UNTIL, EVENTS, HOLIDAYS, PERSONAL_OFF, PLAN_END, PLAN_START, REPLAN_FROM } from '../seed/calendar';
import { addDays, eachDay, fmtHM, isWeekend, weekday } from './date';
import type { DayRecord, Holiday, PhaseId, PlanTask, SchoolCalendar, Settings, Track, WrongNote } from './types';

/** 단계 이름 (12/15 이전은 연습 기간) */
export const phaseLabel = (d: string, ph: PhaseId) => (d < PLAN_START ? '연습 기간' : PHASE_LABEL[ph]);

export const PHASE_LABEL: Record<PhaseId, string> = {
  winter: '겨울방학',
  sem1: '1학기',
  exam: '내신기간',
  summer: '여름방학',
  sem2: '2학기',
};

export function holidayMap(extra: Holiday[] = []) {
  const m = new Map<string, string>();
  for (const h of [...HOLIDAYS, ...extra]) m.set(h.date, m.has(h.date) ? `${m.get(h.date)}·${h.name}` : h.name);
  return m;
}

/**
 * 공부 금지일 계산
 * - 휴일(공휴일)·주말이 이어진 블록 중 공휴일이 하나 이상 포함된 것을 연휴 후보로 본다.
 * - 토·일 두 날만으로 된 블록은 연휴가 아님 → 그 안의 공휴일 당일만 금지.
 * - 그 외 2일 이상 블록(금토일, 토일월, 설 연휴 등)은 첫날만 금지, 1일짜리 공휴일은 당일 금지.
 * - 개인 금지일·추가 금지일은 항상 금지, 강제 공부일은 제외.
 */
export function computeOffDays(settings: Pick<Settings, 'extraHolidays' | 'extraOff' | 'extraStudy'>) {
  const hol = holidayMap(settings.extraHolidays);
  const off = new Map<string, string>();
  const from = addDays(PLAN_START, -7);
  const to = addDays(PLAN_END, 7);
  let block: string[] = [];
  const flush = () => {
    if (block.length && block.some((d) => hol.has(d))) {
      const onlyWeekend = block.length <= 2 && block.every(isWeekend);
      if (onlyWeekend || block.length === 1) {
        for (const d of block) if (hol.has(d)) off.set(d, hol.get(d)!);
      } else {
        off.set(block[0], `연휴 첫날 (${hol.get(block.find((d) => hol.has(d))!)})`);
      }
    }
    block = [];
  };
  for (const d of eachDay(from, to)) {
    if (hol.has(d) || isWeekend(d)) block.push(d);
    else flush();
  }
  flush();
  for (const p of PERSONAL_OFF) off.set(p.date, p.name);
  for (const d of settings.extraOff) off.set(d, '추가 휴무');
  for (const d of settings.extraStudy) off.delete(d);
  return off;
}

export function phaseOf(d: string, s: SchoolCalendar): PhaseId {
  for (const e of s.exams) if (d >= addDays(e.start, -s.examLeadDays) && d <= e.end) return 'exam';
  if (d <= s.winterEnd) return 'winter';
  if (d < s.summerStart) return 'sem1';
  if (d <= s.summerEnd) return 'summer';
  return 'sem2';
}

/** 교재 꼬리표와 겹치는 제목 앞부분 빼기 (예: [수특] 수능특강 국어 3/30 → 국어 3/30) */
const BOOK_ALIAS: Record<string, string[]> = {
  수특: ['수능특강', '수특'], 수완: ['수능완성', '수완'], 'N제 S1': ['N제 시즌1'], 'N제 S2': ['N제 시즌2'],
  '이지영 올인원': ['올인원'], '이지영 고양이': ['고양이'], '포시즌·사설': ['포시즌·사설'], 최태성: ['최태성'],
  'EBS 연계': ['EBS'], '이해원 모고': ['이해원 모의고사'], 한완기: ['한완기'],
};
export function cleanTitle(title: string, book?: string) {
  if (!book) return title;
  for (const c of [book, ...(BOOK_ALIAS[book] ?? [])])
    if (title.startsWith(c + ' ') && title.length > c.length + 3) return title.slice(c.length + 1);
  return title;
}

export interface TrackStat {
  track: Track;
  total: number;
  assigned: number;
  first?: string;
  last?: string;
}

export interface Plan {
  byDate: Record<string, PlanTask[]>;
  byId: Record<string, PlanTask>;
  off: Map<string, string>;
  holidays: Map<string, string>;
  phase: (d: string) => PhaseId;
  events: Record<string, { title: string; tentative?: boolean }[]>;
  stats: TrackStat[];
}

export interface PlanOpts {
  /** 이 날 전에는 고정(체크)된 할 일만 남기고 나머지는 이 날부터 다시 배치. '' 이면 다시 짜기 없음 */
  replanFrom?: string;
  /** 할 일 id → 고정 날짜(체크한 날의 기록), null 이면 커리에서 빠짐(완전 삭제·다른 날로 옮김) */
  pinned?: Record<string, string | null>;
  catchupUntil?: string;
}

/** 일별 기록에서 고정할 할 일: 체크한 커리 할 일은 그 날짜에, 삭제·옮긴 할 일은 다시 배치하지 않음 */
export function pinnedFrom(days: Record<string, Partial<DayRecord>>): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [date, d] of Object.entries(days))
    for (const id of Object.keys(d.checks ?? {})) if (id.includes(':') && !id.startsWith('wrong-review:')) out[id] = date;
  for (const d of Object.values(days))
    for (const [id, e] of Object.entries(d.edits ?? {})) if (e.deleted || e.movedTo) out[id] = null;
  return out;
}

export function generatePlan(settings: Settings, tracks: Track[] = CURRICULUM, opts: PlanOpts = {}): Plan {
  const replan = opts.replanFrom ?? REPLAN_FROM;
  const pinned = opts.pinned ?? {};
  const catchupUntil = opts.catchupUntil ?? CATCHUP_UNTIL;
  const base = replan ? generatePlan(settings, tracks, { replanFrom: '', pinned: {} }) : null;
  const baseLast = new Map(base?.stats.map((s) => [s.track.id, s.last]) ?? []);
  const off = computeOffDays(settings);
  const holidays = holidayMap(settings.extraHolidays);
  const phase = (d: string) => phaseOf(d, settings.school);
  const byDate: Record<string, PlanTask[]> = {};
  const byId: Record<string, PlanTask> = {};
  const lastOf: Record<string, string | undefined> = {};
  const stats: TrackStat[] = [];

  const days = [...eachDay(PLAN_START, PLAN_END)].filter((d) => !off.has(d));
  const phases = new Map(days.map((d) => [d, phase(d)]));

  for (const t of tracks) {
    let first: string | undefined;
    let last: string | undefined;
    const put = (task: PlanTask) => {
      (byDate[task.date] ??= []).push(task);
      byId[task.id] = task;
      if (!first || task.date < first) first = task.date;
      if (!last || task.date > last) last = task.date;
    };
    const isPinned = (id: string) => Object.prototype.hasOwnProperty.call(pinned, id);
    // 고정된 할 일: 체크한 날짜에 그대로
    for (const u of t.blocks ? [] : t.units) {
      const id = `${t.id}:${u.id}`;
      const d = pinned[id];
      if (!isPinned(id) || !d) continue;
      put({
        id, trackId: t.id, subject: t.subject, title: cleanTitle(u.title, u.book ?? t.book), trackTitle: t.title, kind: t.kind, date: d,
        estMin: base?.byId[id]?.estMin ?? u.estMin ?? t.estMin, org: u.org, book: u.book ?? t.book, tentative: u.tentative ?? t.tentative,
      });
    }
    const remaining = t.units.filter((u) => !isPinned(`${t.id}:${u.id}`));
    let start = t.startDate ?? PLAN_START;
    if (t.after) {
      const prev = lastOf[t.after];
      if (prev && addDays(prev, 1) > start) start = addDays(prev, 1);
    }
    // 다시 짜기: 다시 시작하는 날 전에 있던 못 한 할 일 수 → 따라잡기 기간에 나눠 더 넣음
    const backlog = base && !t.blocks && !t.noCatchup
      ? Object.values(base.byId).filter((x) => x.trackId === t.id && x.date < replan && !isPinned(x.id)).length
      : 0;
    if (replan && !t.blocks && start < replan) start = replan;
    const origLast = baseLast.get(t.id);
    const windowEnd = t.catchupBy ?? (origLast && origLast < catchupUntil ? origLast : catchupUntil);
    let end = t.endDate ?? PLAN_END;
    if (t.endAfterExams && settings.school.exams.length)
      end = settings.school.exams.map((e) => e.end).reduce((a, b) => (a > b ? a : b));
    let examCount = 0;
    let blockCount = 0;
    const elig: string[] = [];
    for (const d of days) {
      if (d < start || d > end) continue;
      const ph = phases.get(d)!;
      if (!t.phases.includes(ph)) continue;
      const wd = weekday(d);
      if (ph === 'exam') {
        const mode = t.examMode ?? 'same';
        if (mode === 'skip') continue;
        if (mode === 'half' && examCount++ % 2 === 1) continue;
        if (typeof mode === 'object') {
          if (!mode.weekdays.includes(wd)) continue;
        } else if (t.weekdays && !t.weekdays.includes(wd)) continue;
      } else if (t.weekdays && !t.weekdays.includes(wd)) continue;
      elig.push(d);
    }
    const perDay = (d: string) => (isWeekend(d) ? (t.weekendPerDay ?? t.perDay ?? 1) : (t.perDay ?? 1));
    // catchupBy 가 원래 끝나는 날보다 늦으면 그 사이 기본 분량만큼은 더 넣지 않아도 됨
    const slack = origLast ? elig.filter((d) => d > origLast && d <= windowEnd).reduce((a, d) => a + perDay(d), 0) : 0;
    const extraTotal = Math.max(0, backlog - slack);
    // 밀린 분량은 따라잡기 기간 중 (앞서 배치된 과목까지 합쳐) 가장 덜 바쁜 날부터 하나씩 더 넣음
    const extraOn = new Map<string, number>();
    if (extraTotal) {
      const unitMin = (t.estMin ?? 60) / (t.perDay ?? 1);
      const win = elig.filter((d) => d <= windowEnd);
      const load = new Map(win.map((d) => [d, (byDate[d] ?? []).reduce((a, x) => a + (x.estMin ?? 0), 0) + perDay(d) * unitMin]));
      for (let k = 0; k < extraTotal && win.length; k++) {
        const d = win.reduce((best, x) => (load.get(x)! < load.get(best)! ? x : best));
        extraOn.set(d, (extraOn.get(d) ?? 0) + 1);
        load.set(d, load.get(d)! + unitMin);
      }
    }
    for (const d of elig) {
      if (!remaining.length && !t.blocks) break;
      const wd = weekday(d);
      if (t.blocks) {
        const min = t.blocks[wd];
        if (!min) continue;
        const id = `${t.id}:${d}`;
        if (replan && d < replan && !pinned[id]) continue; // 지난 공부 블록은 한 것만 남김
        if (pinned[id] === null) continue;
        put({
          id, trackId: t.id, subject: t.subject, title: `${t.title} ${fmtHM(min)}`,
          trackTitle: t.title, kind: t.kind, date: d, estMin: min, tentative: t.tentative, book: t.book,
        });
        blockCount++;
        continue;
      }

      const n = perDay(d);
      const extra = extraOn.get(d) ?? 0;
      for (let k = 0; k < n + extra; k++) {
        const idx = remaining.findIndex((u) => !u.availableFrom || u.availableFrom <= d);
        if (idx < 0) break;
        const [u] = remaining.splice(idx, 1);
        const task: PlanTask = {
          id: `${t.id}:${u.id}`,
          trackId: t.id,
          subject: t.subject,
          title: cleanTitle(u.title, u.book ?? t.book),
          trackTitle: t.title,
          kind: t.kind,
          date: d,
          estMin: u.estMin ?? (n > 1 ? Math.round((t.estMin ?? 60) / n) : t.estMin),
          org: u.org,
          book: u.book ?? t.book,
          tentative: u.tentative ?? t.tentative,
        };
        put(task);
      }
    }
    lastOf[t.id] = last;
    stats.push(t.blocks
      ? { track: t, total: blockCount, assigned: blockCount, first, last }
      : { track: t, total: t.units.length, assigned: t.units.length - remaining.length, first, last });
  }

  const events: Plan['events'] = {};
  for (const e of EVENTS) (events[e.date] ??= []).push(e);
  return { byDate, byId, off, holidays, phase, events, stats };
}

/** 재풀이 날짜가 쉬는 날이면 다음 공부일로 */
export function nextStudyDay(plan: Plan, d: string) {
  let x = d;
  for (let i = 0; i < 14 && plan.off.has(x); i++) x = addDays(x, 1);
  return x;
}

/** 오답노트 재풀이 일정을 할 일로 합침 (트랙 id: wrong-review) */
export function withReviews(plan: Plan, wrongs: Record<string, WrongNote>): Plan {
  const list = Object.values(wrongs);
  if (!list.length) return plan;
  const byDate = { ...plan.byDate };
  const byId = { ...plan.byId };
  for (const w of list)
    w.reviews.forEach((due, i) => {
      const d = nextStudyDay(plan, due);
      const t: PlanTask = {
        id: `wrong-review:${w.id}-${i}`, trackId: 'wrong-review', subject: w.subject, kind: 'study', date: d,
        title: `오답 재풀이 ${i === 0 ? '1차' : i === 1 ? '2차' : `${i + 1}차`} · ${w.exam} ${w.no}번`, trackTitle: '오답노트', estMin: 10, book: '오답노트',
      };
      byDate[d] = [...(byDate[d] ?? []), t];
      byId[t.id] = t;
    });
  return { ...plan, byDate, byId };
}
