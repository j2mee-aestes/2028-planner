import type { Unit } from '../../lib/types';

/**
 * 교재 목차 → 하루 분량 단위로 자르기
 * - 목차의 각 소단원 시작 페이지만 적으면, 다음 소단원 시작 전까지를 그 단원 범위로 계산
 * - 하루 목표 쪽수(target)를 넘는 긴 단원은 나눠서, 짧은 단원끼리는 붙여서 하루치로 만듦
 * - 교재가 바뀌면 TOC 배열만 고치면 됨
 */
export interface TocSection { part: string; no: string; name: string; page: number }
export interface TocMock { name: string; pages: number[]; after: string }

interface Seg { label: string; from: number; to: number; parts?: string }

const range = (from: number, to: number) => (from === to ? `p.${from}` : `p.${from}~${to}`);

export function bookUnits(
  prefix: string,
  toc: TocSection[],
  mocks: TocMock[],
  endPage: number,
  { target = 12, max = 16, minPerPage = 9 } = {},
): Unit[] {
  // 1) 단원별 범위
  const secs = toc.map((s, i) => ({ ...s, from: s.page, to: (toc[i + 1]?.page ?? mocks[0]?.pages[0] ?? endPage + 1) - 1 }));
  // 2) 긴 단원은 나누기
  const segs: (Seg & { part: string })[] = [];
  for (const s of secs) {
    const len = s.to - s.from + 1;
    const label = `${s.part}-${s.no} ${s.name}`;
    if (len <= max) { segs.push({ label, from: s.from, to: s.to, part: s.part }); continue; }
    const n = Math.ceil(len / (target + 1));
    for (let k = 0; k < n; k++) {
      const a = s.from + Math.round((len * k) / n);
      const b = s.from + Math.round((len * (k + 1)) / n) - 1;
      segs.push({ label, from: a, to: b, parts: `(${k + 1}/${n})`, part: s.part });
    }
  }
  // 3) 짧은 단원끼리 붙이기 (같은 대단원 안에서, 합쳐도 max 이하)
  const days: { labels: string[]; from: number; to: number; part: string; split?: string }[] = [];
  for (const g of segs) {
    const last = days[days.length - 1];
    const len = g.to - g.from + 1;
    const lastLen = last ? last.to - last.from + 1 : 0;
    if (last && !g.parts && !last.split && last.part === g.part && (len <= 8 || lastLen <= 8) && lastLen + len <= max) {
      last.labels.push(g.label.split(' ').slice(1).join(' '));
      last.to = g.to;
    } else days.push({ labels: [g.label], from: g.from, to: g.to, part: g.part, split: g.parts });
  }
  // 4) 대단원이 끝나면 그 단원 모의평가를 이어서
  const out: Unit[] = [];
  let n = 0;
  const id = () => `${prefix}-${++n}`;
  const flushMocks = (part: string) => {
    for (const m of mocks.filter((x) => x.after === part)) {
      const end = (i: number) => (m.pages[i + 1] ?? nextMockStart(m)) - 1;
      for (let i = 0; i < m.pages.length; i += 2) {
        const pair = m.pages.slice(i, i + 2);
        const last = i + 2 >= m.pages.length;
        out.push({
          id: id(),
          title: `${m.name} ${pair.map((_, j) => `${i + j + 1}회`).join('·')} ${range(pair[0], end(i + pair.length - 1))}${last && pair.length === 1 ? ' + 틀린 문제 다시' : ''}`,
          estMin: pair.length * 50 + (last && pair.length === 1 ? 40 : 20),
        });
      }
    }
  };
  const nextMockStart = (m: TocMock) => {
    const all = mocks.flatMap((x) => x.pages).sort((a, b) => a - b);
    const lastPage = m.pages[m.pages.length - 1];
    return all.find((p) => p > lastPage) ?? endPage + 1;
  };
  days.forEach((d, i) => {
    const pages = d.to - d.from + 1;
    out.push({
      id: id(),
      title: `${d.labels.join(' + ')}${d.split ? ` ${d.split}` : ''} ${range(d.from, d.to)}`,
      estMin: Math.min(150, Math.max(60, Math.round((pages * minPerPage) / 10) * 10)),
    });
    if (days[i + 1]?.part !== d.part) flushMocks(d.part);
  });
  flushMocks('end');
  return out;
}

/** 마플시너지 미적분 (희망에듀) 목차 — 2022 개정 미적분Ⅱ 범위. yes24 미리보기 목차 기준 */
export const MAPL_CALC_TOC: TocSection[] = [
  { part: 'Ⅰ', no: '01', name: '수열의 극한', page: 10 },
  { part: 'Ⅰ', no: '02', name: '등비수열의 극한', page: 29 },
  { part: 'Ⅰ', no: '03', name: '급수', page: 47 },
  { part: 'Ⅰ', no: '04', name: '등비급수', page: 65 },
  { part: 'Ⅰ', no: '05', name: '등비급수의 활용', page: 79 },
  { part: 'Ⅱ', no: '01', name: '지수·로그함수의 극한', page: 100 },
  { part: 'Ⅱ', no: '02', name: '지수·로그함수의 미분', page: 118 },
  { part: 'Ⅱ', no: '03', name: '삼각함수의 덧셈정리', page: 129 },
  { part: 'Ⅱ', no: '04', name: '삼각함수의 극한', page: 142 },
  { part: 'Ⅱ', no: '05', name: '삼각함수의 미분', page: 168 },
  { part: 'Ⅱ', no: '06', name: '여러 가지 미분법', page: 184 },
  { part: 'Ⅱ', no: '07', name: '매개변수 미분법', page: 205 },
  { part: 'Ⅱ', no: '08', name: '음함수 미분법', page: 211 },
  { part: 'Ⅱ', no: '09', name: '역함수 미분법', page: 216 },
  { part: 'Ⅱ', no: '10', name: '접선의 방정식', page: 236 },
  { part: 'Ⅱ', no: '11', name: '함수의 그래프', page: 248 },
  { part: 'Ⅱ', no: '12', name: '방정식과 부등식의 활용', page: 285 },
  { part: 'Ⅱ', no: '13', name: '속도 가속도', page: 291 },
  { part: 'Ⅲ', no: '01', name: '여러 가지 함수의 적분', page: 302 },
  { part: 'Ⅲ', no: '02', name: '치환적분과 부분적분', page: 308 },
  { part: 'Ⅲ', no: '03', name: '정적분', page: 326 },
  { part: 'Ⅲ', no: '04', name: '정적분으로 정의된 함수', page: 344 },
  { part: 'Ⅲ', no: '05', name: '정적분과 급수', page: 359 },
  { part: 'Ⅲ', no: '06', name: '넓이', page: 365 },
  { part: 'Ⅲ', no: '07', name: '입체도형의 부피', page: 379 },
  { part: 'Ⅲ', no: '08', name: '속도와 거리', page: 385 },
];

/** 내신 1등급 단원별 모의평가 (대단원이 끝나면 이어서) + 중간·기말 모의평가 (맨 끝) */
export const MAPL_CALC_MOCKS: TocMock[] = [
  { name: '수열의 극한 모의평가', pages: [403, 407, 411], after: 'Ⅰ' },
  { name: '미분법 모의평가', pages: [419, 423, 427], after: 'Ⅱ' },
  { name: '적분법 모의평가', pages: [433, 437, 441], after: 'Ⅲ' },
  { name: '중간·기말 모의평가', pages: [447, 451, 455, 459], after: 'end' },
];
export const MAPL_CALC_END = 462;
