import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHOOL, DEFAULT_TARGETS } from '../seed/calendar';
import { computeOffDays, generatePlan, phaseOf } from './plan';
import type { Settings } from './types';

const S: Settings = {
  school: DEFAULT_SCHOOL,
  extraHolidays: [],
  extraOff: [],
  extraStudy: [],
  targets: DEFAULT_TARGETS,
  runningTimer: null,
};

describe('공부 금지일', () => {
  const off = computeOffDays(S);
  it.each([
    ['2026-12-25', true], ['2026-12-26', false],
    ['2027-01-01', true], ['2027-01-02', false],
    ['2027-02-05', true], ['2027-02-06', true], ['2027-02-07', false], ['2027-02-09', false],
    ['2027-02-27', true], ['2027-03-01', false],
    ['2027-05-01', true], ['2027-05-03', false],
    ['2027-05-05', true], ['2027-05-13', true],
    ['2027-06-05', false], ['2027-06-06', true],
    ['2027-07-17', true], ['2027-07-19', false],
    ['2027-08-14', true], ['2027-08-16', false],
    ['2027-09-14', true], ['2027-09-15', false],
    ['2027-10-02', true], ['2027-10-04', false],
    ['2027-10-09', true], ['2027-10-11', false],
  ])('%s → %s', (d, v) => expect(off.has(d)).toBe(v));
});

describe('단계', () => {
  it('내신기간 3주 전', () => {
    expect(phaseOf('2027-03-29', DEFAULT_SCHOOL)).toBe('sem1');
    expect(phaseOf('2027-03-30', DEFAULT_SCHOOL)).toBe('exam');
    expect(phaseOf('2027-05-02', DEFAULT_SCHOOL)).toBe('sem1');
    expect(phaseOf('2027-08-17', DEFAULT_SCHOOL)).toBe('sem2');
  });
});

describe('커리 생성', () => {
  const p = generatePlan(S);
  const p0 = generatePlan(S, undefined, { replanFrom: '' }); // 다시 짜기 전 원래 일정
  it('금지일엔 할 일 없음', () => {
    for (const d of p.off.keys()) expect(p.byDate[d]).toBeUndefined();
  });
  it('겨울방학 국어·영어 모고 매일 1회', () => {
    for (const d of ['2026-12-15', '2026-12-16', '2027-01-10']) {
      expect(p0.byDate[d].filter((t) => t.trackId === 'kor-mock')).toHaveLength(1);
      expect(p0.byDate[d].filter((t) => t.trackId === 'eng-mock')).toHaveLength(1);
    }
  });
  it('내신기간 모고 월수금만', () => {
    for (const [d, n] of [['2027-04-05', 1], ['2027-04-06', 0], ['2027-04-07', 1]] as const)
      expect((p.byDate[d] ?? []).filter((t) => t.trackId === 'kor-mock')).toHaveLength(n);
  });
  it('정석준 SEASON ZERO는 12/18, 한완기는 도착한 12/16 시작', () => {
    expect(p0.byDate['2026-12-17'].some((t) => t.trackId === 'c-zero')).toBe(false);
    expect(p0.byDate['2026-12-18'].some((t) => t.trackId === 'c-zero')).toBe(true);
    expect(Object.values(p0.byId).filter((t) => t.trackId === 'm-hwk').sort((a, b) => a.date.localeCompare(b.date))[0].date).toBe('2026-12-16');
  });
  it('과탐은 1학기 기말 이후 없음', () => {
    const after = Object.entries(p.byDate).filter(([d, ts]) => d > '2027-07-10' && ts.some((t) => t.subject === 'sci'));
    expect(after).toHaveLength(0);
  });
  it('한국사는 겨울방학·2학기만', () => {
    const bad = Object.entries(p.byDate).filter(
      ([d, ts]) => d > '2027-03-01' && d < '2027-08-17' && ts.some((t) => t.subject === 'hist'),
    );
    expect(bad).toHaveLength(0);
  });
  it('출간일 이전 배정 없음', () => {
    expect(p.byId['m-mock:m-mock-f-1'].date >= '2027-10-26').toBe(true);
    expect(p.byId['kor-ebs1:kor-ebs1-1'].date >= '2027-02-01').toBe(true);
  });
  it('task id 유일', () => {
    const all = Object.values(p.byDate).flat();
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  });
});

import { postponedList, tasksOf } from './stats';
describe('미루기', () => {
  const p = generatePlan(S);
  const date = '2027-01-12';
  const t = p.byDate[date][0];
  const day = { checks: {}, edits: { [t.id]: { postponed: '2027-01-12', snap: { title: t.title, subject: t.subject, kind: t.kind } } },
    custom: [{ id: 'c-1', subject: 'etc', title: '내 할 일', kind: 'study' as const, postponed: '2027-01-13' }], logs: [] };
  const data = { settings: S, days: { [date]: day }, scores: {}, wrongs: {} };
  it('미룬 항목은 그날 목록에서 빠지고 미룬 목록에 나옴', () => {
    expect(tasksOf(p, date, day).some((x) => x.id === t.id || x.id === 'c-1')).toBe(false);
    expect(postponedList(p, data).map((x) => x.id)).toEqual([t.id, 'c-1']);
  });
  it('완전 삭제·이동한 항목은 미룬 목록에서 빠짐', () => {
    const d2 = { ...day, edits: { [t.id]: { deleted: true } }, custom: [] };
    expect(postponedList(p, { ...data, days: { [date]: d2 } })).toHaveLength(0);
    const d3 = { ...day, edits: { [t.id]: { movedTo: '2027-01-14' } }, custom: [] };
    expect(postponedList(p, { ...data, days: { [date]: d3 } })).toHaveLength(0);
    expect(tasksOf(p, date, d3).some((x) => x.id === t.id)).toBe(false);
  });
});

import { streaks, trackProgress } from './insights';
import { withReviews } from './plan';
describe('오답 재풀이·연속 공부·진도', () => {
  const base = generatePlan(S);
  it('재풀이 일정이 할 일로 들어가고, 쉬는 날이면 다음 공부일로', () => {
    const p = withReviews(base, { w1: { id: 'w1', subject: 'kor', no: 17, exam: '3월 학평', date: '2027-01-01', reviews: ['2027-02-06', '2027-01-20'] } });
    expect(p.byDate['2027-02-07'].some((t) => t.id === 'wrong-review:w1-0')).toBe(true); // 2/6 설 연휴 첫날 → 2/7
    expect(p.byDate['2027-01-20'].some((t) => t.id === 'wrong-review:w1-1')).toBe(true);
  });
  it('연속 공부일: 쉬는 날은 건너뛰고, 오늘 0분은 끊지 않음', () => {
    const log = (min: number) => ({ checks: {}, edits: {}, custom: [], logs: [{ id: 'x', subject: 'kor', min, src: 'manual' as const }] });
    const days = { '2026-12-23': log(60), '2026-12-24': log(60), '2026-12-26': log(60) }; // 12/25 휴무
    const s = streaks({ settings: S, days, scores: {}, wrongs: {} }, base, '2026-12-27');
    expect(s.current).toBe(3);
  });
  it('밀린 만큼 예상 완료일이 뒤로', () => {
    const tp = trackProgress({ settings: S, days: {}, scores: {}, wrongs: {} }, base, '2027-01-10').find((t) => t.id === 'm-calc2')!;
    expect(tp.late).toBeGreaterThan(0);
    expect(tp.projected! > tp.last!).toBe(true);
  });
});

import { elapsedMs } from './timer';
import { statsStart } from '../seed/calendar';
describe('타이머·연습 기간', () => {
  it('일시정지 시간은 빼고 계산', () => {
    const t0 = 1_000_000;
    const running = { subject: 'math', startedAt: t0, firstStart: t0, accum: 0, pausedAt: null };
    expect(elapsedMs(running, t0 + 10 * 60000)).toBe(10 * 60000);
    const paused = { ...running, accum: 10 * 60000, pausedAt: t0 + 10 * 60000 };
    expect(elapsedMs(paused, t0 + 30 * 60000)).toBe(10 * 60000);
    const resumed = { ...paused, startedAt: t0 + 30 * 60000, pausedAt: null };
    expect(elapsedMs(resumed, t0 + 35 * 60000)).toBe(15 * 60000);
  });
  it('연습 기간엔 11/1 부터, 12/15 부터는 새로 집계', () => {
    expect(statsStart('2026-11-04')).toBe('2026-11-01');
    expect(statsStart('2026-12-15')).toBe('2026-12-15');
    const log = { checks: {}, edits: {}, custom: [], logs: [{ id: 'x', subject: 'kor', min: 60, src: 'manual' as const }] };
    const p = generatePlan(S);
    const days = { '2026-11-02': log, '2026-11-03': log, '2026-12-14': log };
    expect(streaks({ settings: S, days, scores: {}, wrongs: {} }, p, '2026-11-04').current).toBe(2);
    expect(streaks({ settings: S, days, scores: {}, wrongs: {} }, p, '2026-12-15').studied).toBe(0); // 연습 기록 제외
  });
});

describe('국어·영어 모고 큐 (2021~ 기출 → 평가원 2회독 → 씨뮬 → 사설, 9/1 평가원 3회독)', () => {
  const p = generatePlan(S);
  for (const [tr, pre, y, n1] of [['kor-mock', 'k', 2022, 42], ['eng-mock', 'e', 2021, 49]] as const) {
    const ts = Object.values(p.byId).filter((t) => t.trackId === tr).sort((a, b) => a.date.localeCompare(b.date));
    it(`${tr}: 첫 회차는 ${y}학년도 3월 학평, 평가원 3회독은 9/1 시작`, () => {
      expect(ts[0].id).toBe(`${tr}:${pre}-e${y}-3`);
      if (tr === 'kor-mock') expect(ts[0].date).toBe('2026-12-22');
      expect(ts.find((t) => t.id.includes('-r3-'))!.date).toBe('2027-09-01');
      const iR2 = ts.findIndex((t) => t.id.includes('-r2-'));
      const iSimul = ts.findIndex((t) => t.id.includes('simul'));
      expect(iR2).toBe(n1);
      expect(iSimul).toBe(n1 + 21);
    });
  }
});

import { hanwangiUnits, bookUnits, MAPL_CALC_TOC, MAPL_CALC_MOCKS, MAPL_CALC_END } from '../seed/curriculum/books';
describe('교재 목차 → 하루 분량', () => {
  const pages = (us: { title: string; book?: string }[], tag = '') => us.filter((u) => !tag || u.book === tag).flatMap((u) => {
    const m = u.title.match(/p\.(\d+)(?:~(\d+))?/)!; const a = +m[1], b = +(m[2] ?? m[1]);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }).sort((x, y) => x - y);
  const contiguous = (ps: number[], from: number, to: number) => {
    expect(ps[0]).toBe(from); expect(ps.at(-1)).toBe(to); expect(new Set(ps).size).toBe(ps.length); expect(ps.length).toBe(to - from + 1);
  };
  it('마플시너지 미적분: p.10~462 빠짐·겹침 없이', () => contiguous(pages(bookUnits('x', MAPL_CALC_TOC, MAPL_CALC_MOCKS, MAPL_CALC_END)), 10, 462));
  it('한완기 3권: 각 책 p.18~끝 빠짐·겹침 없이, 하루 16쪽 이하(Part0 20쪽)', () => {
    const us = hanwangiUnits('h');
    contiguous(pages(us, '한완기 대수'), 18, 305);
    contiguous(pages(us, '한완기 미적Ⅰ'), 18, 315);
    contiguous(pages(us, '한완기 확통'), 18, 357);
    for (const u of us) { const p = pages([u]); expect(p.length).toBeLessThanOrEqual(u.title.includes('P0-') ? 20 : 16); }
  });
});

import { sibalGeoUnits } from '../seed/curriculum/books';
it('시발점 기하 본책 p.6~299 · 워크북 p.6~95 빠짐·겹침 없이', () => {
  const got: Record<string, number[]> = { main: [], wb: [] };
  for (const u of sibalGeoUnits('g')) {
    const parts = u.title.split(' + 워크북 ');
    parts.forEach((part, i) => {
      const m = part.match(/p\.(\d+)~(\d+)/)!;
      const key = u.book === '시발점 워크북' || i === 1 ? 'wb' : 'main';
      for (let p = +m[1]; p <= +m[2]; p++) got[key].push(p);
    });
  }
  for (const [k, [a, b]] of [['main', [6, 299]], ['wb', [6, 95]]] as const) {
    const ps = got[k].sort((x, y) => x - y);
    expect(ps[0]).toBe(a); expect(ps.at(-1)).toBe(b); expect(new Set(ps).size).toBe(ps.length); expect(ps.length).toBe(b - a + 1);
  }
});

import { blzaConceptUnits } from '../seed/curriculum/books';
it('BLZA 개념편 PART1 p.6~163 · PART2 p.6~185 빠짐·겹침 없이', () => {
  const us = blzaConceptUnits('b');
  for (const [tag, end] of [['통사1', 163], ['통사2', 185]] as const) {
    const ps = us.filter((u) => u.title.startsWith(tag)).flatMap((u) => {
      const m = u.title.match(/p\.(\d+)(?:~(\d+))?/)!; const a = +m[1], b = +(m[2] ?? m[1]);
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    }).sort((x, y) => x - y);
    expect(ps[0]).toBe(6); expect(ps.at(-1)).toBe(end); expect(new Set(ps).size).toBe(ps.length); expect(ps.length).toBe(end - 5);
  }
});

describe('다시 짜기 (12/22부터)', () => {
  const p0 = generatePlan(S, undefined, { replanFrom: '' });
  const hwk = Object.values(p0.byId).filter((t) => t.trackId === 'm-hwk').sort((a, b) => a.date.localeCompare(b.date));
  const done = hwk[0];
  const deleted = hwk[1];
  const p = generatePlan(S, undefined, { pinned: { [done.id]: done.date, [deleted.id]: null } });
  it('12/22 전에는 체크한 할 일만 남음', () => {
    for (const [d, ts] of Object.entries(p.byDate)) if (d < '2026-12-22') expect(ts.map((t) => t.id)).toEqual([done.id]);
  });
  it('못 한 할 일은 12/22부터 다시 배치, 삭제한 건 빠짐', () => {
    expect(p.byId[hwk[2].id].date >= '2026-12-22').toBe(true);
    expect(p.byId[deleted.id]).toBeUndefined();
  });
  it('밀린 분량을 따라잡아 끝나는 날은 원래와 거의 같음', () => {
    for (const s0 of p0.stats) {
      if (s0.track.noCatchup) continue; // 새로 시작하는 트랙(국어 모고)은 따라잡기 없음
      const s1 = p.stats.find((x) => x.track.id === s0.track.id)!;
      expect(s1.assigned).toBe(s0.assigned);
      if (s0.last && s1.last) expect((+new Date(s1.last) - +new Date(s0.last)) / 864e5).toBeLessThanOrEqual(3);
    }
  });
  it('다시 배치된 미룬 할 일은 미룬 목록에서 빠짐', () => {
    const t = hwk[3];
    const day = { checks: {}, edits: { [t.id]: { postponed: t.date } }, custom: [], logs: [] };
    expect(postponedList(p, { settings: S, days: { [t.date]: day }, scores: {}, wrongs: {} })).toHaveLength(0);
  });
});
