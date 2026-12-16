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
  { target = 12, max = 16, minPerPage = 9, book = '' } = {},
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
      book: book || undefined,
      title: `${d.labels.length > 2 ? `${d.labels[0]} 외 ${d.labels.length - 1}개` : d.labels.join(' + ')}${d.split ? ` ${d.split}` : ''} ${range(d.from, d.to)}`,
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

/* ───────── 2028 한완기 평가원·수능 (이해원 스탠다드 패스) ─────────
 * integrate.kr 미리보기 차례 기준. Part0 기초 → Part1 필수 → Part2 핵심 → Part3 평가원·수능
 * 끝 페이지(END)는 차례에 없어 추정값 — 책 받으면 마지막 쪽으로 고쳐 주세요 */
const sec = (part: string, no: string, name: string, page: number): TocSection => ({ part, no, name, page });

export const HWK_ALGEBRA: TocSection[] = [
  sec('Part0', 'A1', '지수법칙', 18), sec('Part0', 'A2', '로그의 성질', 28), sec('Part0', 'A3', '지수·로그함수의 그래프', 34),
  sec('Part0', 'A4', '지수·로그함수의 최대·최소', 36), sec('Part0', 'A5', '지수·로그 방정식', 38), sec('Part0', 'A6', '지수·로그 부등식', 42),
  sec('Part0', 'B1', '등차수열의 일반항', 44), sec('Part0', 'B2', '등비수열의 일반항', 50), sec('Part0', 'B3', '시그마 계산', 56),
  sec('Part1', 'C1', '지수·로그 선택과 집중', 64), sec('Part1', 'C2', '거듭제곱근 3가지 등식', 74), sec('Part1', 'C3', '지수·로그 방정식·부등식 밑 통일', 80),
  sec('Part1', 'C4', '지수·로그함수 점·점근선·역함수', 98), sec('Part1', 'D1', '삼각함수 사이의 관계', 128), sec('Part1', 'D2', '삼각함수의 그래프', 142),
  sec('Part1', 'D3', '사인·코사인법칙 활용', 156), sec('Part1', 'E1', '등차·등비수열 공식·항 간 관계', 170), sec('Part1', 'E2', '4가지 수열의 합', 184),
  sec('Part1', 'E3', '귀납적 정의', 204),
  sec('Part2', 'F', '지수함수와 로그함수', 226), sec('Part2', 'G', '삼각함수', 234), sec('Part2', 'H', '수열', 236),
  sec('Part3', 'I', '지수함수와 로그함수', 258), sec('Part3', 'J', '삼각함수', 284), sec('Part3', 'K', '수열', 292),
];
export const HWK_ALGEBRA_END = 305;

export const HWK_CALC1: TocSection[] = [
  sec('Part0', 'A1', '함수의 극한에 대한 성질', 18), sec('Part0', 'A2', '그래프에서의 함수의 극한', 24), sec('Part0', 'A3', '연속의 정의', 34),
  sec('Part0', 'A4', '구간별 함수의 연속성', 36), sec('Part0', 'B1', '미분계수와 도함수', 40), sec('Part0', 'B2', '극대와 극소의 판정', 48),
  sec('Part0', 'C1', '부정적분과 적분상수', 52), sec('Part0', 'C2', '정적분 계산', 56), sec('Part0', 'C3', '둘러싸인 부분의 넓이', 60),
  sec('Part1', 'D1', '좌·우극한, 극한값, 함숫값', 64), sec('Part1', 'D2', '수렴하는 함수로 표현하기', 68), sec('Part1', 'D3', '불연속 후보와 구간별 함수', 82),
  sec('Part1', 'E1', '좌미분계수와 우미분계수', 104), sec('Part1', 'E2', '미분불가능 후보 찾기', 116), sec('Part1', 'E3', '3가지 접선 유형', 124),
  sec('Part1', 'E4', '극값의 정의·판정과 도함수의 부호', 142), sec('Part1', 'E5', '속도와 가속도', 188), sec('Part1', 'F1', '부정적분과 차수 추적', 196),
  sec('Part1', 'F2', '정적분 계산, 기함수·우함수', 202), sec('Part1', 'F3', '정적분으로 표현된 함수', 214), sec('Part1', 'F4', '정적분의 기하적 의미', 228),
  sec('Part1', 'F5', '위치의 변화량과 움직인 거리', 248),
  sec('Part2', 'G', '함수의 극한과 연속', 264), sec('Part2', 'H', '미분', 268), sec('Part2', 'I', '적분', 274),
  sec('Part3', 'J', '함수의 극한과 연속', 280), sec('Part3', 'K', '미분', 286), sec('Part3', 'L', '적분', 300),
];
export const HWK_CALC1_END = 315;

export const HWK_PROB: TocSection[] = [
  sec('Part0', 'A1', '기본 순열', 18), sec('Part0', 'A2', '같은 것이 있는 순열', 20), sec('Part0', 'A3', '기본 조합', 22),
  sec('Part0', 'A4', '이항정리 계산', 24), sec('Part0', 'B1', '확률과 벤다이어그램', 28), sec('Part0', 'B2', '조건부확률 (1)', 34),
  sec('Part0', 'B3', '조건부확률 (2)', 38), sec('Part0', 'C1', '이항분포 계산', 42),
  sec('Part1', 'D1', '합의 법칙과 곱의 법칙', 48), sec('Part1', 'D2', '같은 것이 있는 순열과 응용', 60), sec('Part1', 'D3', '중복조합의 활용', 70),
  sec('Part1', 'D4', '이항정리 공식 대입', 96), sec('Part1', 'D5', '조합 공식과 파스칼의 삼각형', 102), sec('Part1', 'E1', '경우의 수 관점과 확률 관점', 106),
  sec('Part1', 'E2', '확률의 곱셈정리', 138), sec('Part1', 'E3', '조건부확률 풀이 알고리즘', 144), sec('Part1', 'E4', '사건의 독립', 168),
  sec('Part1', 'E5', '독립시행의 확률', 172), sec('Part1', 'F1', '이산확률변수의 평균과 분산', 192), sec('Part1', 'F2', '확률변수 aX+b', 204),
  sec('Part1', 'F3', '이항분포 4가지 동치 관계', 210), sec('Part1', 'F4', '확률밀도함수의 밑넓이', 218), sec('Part1', 'F5', '정규분포 풀이의 핵심', 230),
  sec('Part1', 'F6', '이항분포는 정규분포로', 250), sec('Part1', 'F7', '표본평균의 평균과 분산', 254), sec('Part1', 'F8', '모평균의 추정', 272),
  sec('Part1', 'F9', '표본비율과 모비율', 282),
  sec('Part2', 'G', '경우의 수', 294), sec('Part2', 'H', '확률', 298), sec('Part2', 'I', '통계', 300),
  sec('Part3', 'J', '경우의 수', 306), sec('Part3', 'K', '확률', 332), sec('Part3', 'L', '통계', 342),
];
export const HWK_PROB_END = 357;

/**
 * 한완기 3권을 Part 별로 묶어서 하루씩 번갈아 (대수 → 미적Ⅰ → 확통 → 대수 …)
 * Part0(기초)은 하루 16쪽까지 빠르게, Part1~3은 하루 약 12쪽
 */
export function hanwangiUnits(prefix: string): Unit[] {
  const books = [
    { key: 'alg', label: '한완기 대수', toc: HWK_ALGEBRA, end: HWK_ALGEBRA_END },
    { key: 'cal', label: '한완기 미적Ⅰ', toc: HWK_CALC1, end: HWK_CALC1_END },
    { key: 'prb', label: '한완기 확통', toc: HWK_PROB, end: HWK_PROB_END },
  ];
  const out: Unit[] = [];
  for (const part of ['Part0', 'Part1', 'Part2', 'Part3']) {
    const lists = books.map((b) => {
      const all = b.toc;
      const secs = all.filter((x) => x.part === part);
      const nextPart = all.find((x) => x.part > part);
      const end = (nextPart?.page ?? b.end + 1) - 1;
      const easy = part === 'Part0';
      return bookUnits(`${prefix}-${b.key}-${part.toLowerCase()}`, secs.map((x) => ({ ...x, part: x.part.replace('Part', 'P') })), [], end,
        { target: easy ? 15 : 12, max: easy ? 20 : 16, minPerPage: easy ? 6 : 9, book: b.label });
    });
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

/* ───────── 시발점 기하 (본책) + 시발점 워크북 기하 ─────────
 * 본책 Theme 묶음을 끝내면 그 범위의 워크북 STEP1, 단원(Chapter)이 끝나면 워크북 STEP2
 * 본책 끝 페이지(SIBAL_GEO_END)는 차례에 없어 추정값 — 책 받으면 마지막 쪽으로 고쳐 주세요 */
const th = (ch: string, no: number, name: string, page: number): TocSection => ({ part: ch, no: `Theme${no}`, name, page });

export const SIBAL_GEO: TocSection[] = [
  th('Ch1', 1, '포물선', 6), th('Ch1', 2, '타원', 19), th('Ch1', 3, '쌍곡선', 33), th('Ch1', 4, '이차곡선의 접선', 54),
  th('Ch1', 5, '기울기가 주어진 접선의 방정식의 활용', 68),
  th('Ch2', 6, '벡터의 뜻', 96), th('Ch2', 7, '벡터의 덧셈과 뺄셈', 99), th('Ch2', 8, '벡터의 실수배와 평행', 104), th('Ch2', 9, '위치벡터', 118),
  th('Ch2', 10, '벡터의 일차결합이 나타내는 도형', 131), th('Ch2', 11, '평면벡터의 성분', 139), th('Ch2', 12, '평면벡터의 내적', 146),
  th('Ch2', 13, '두 평면벡터가 이루는 각의 크기', 161), th('Ch2', 14, '직선의 방정식', 172), th('Ch2', 15, '원의 방정식', 181),
  th('Ch3', 16, '평면의 결정 조건', 200), th('Ch3', 17, '직선, 평면의 위치 관계', 206), th('Ch3', 18, '직선, 평면이 이루는 각', 211),
  th('Ch3', 19, '삼수선의 정리', 226), th('Ch3', 20, '정사면체와 정팔면체', 239), th('Ch3', 21, '정사영', 245), th('Ch3', 22, '공간좌표', 265),
  th('Ch3', 23, '선분의 내분점과 외분점', 276), th('Ch3', 24, '구의 방정식', 285),
];
export const SIBAL_GEO_END = 299;

/** 워크북: [Theme 범위, 시작 페이지]. STEP2 는 to=0 (단원 종합). 정답 및 풀이 96쪽부터 */
export const SIBAL_GEO_WB: { ch: string; step: 1 | 2; from: number; to: number; page: number }[] = [
  { ch: 'Ch1', step: 1, from: 1, to: 3, page: 6 }, { ch: 'Ch1', step: 1, from: 4, to: 5, page: 19 }, { ch: 'Ch1', step: 2, from: 1, to: 5, page: 26 },
  { ch: 'Ch2', step: 1, from: 6, to: 8, page: 34 }, { ch: 'Ch2', step: 1, from: 9, to: 10, page: 41 }, { ch: 'Ch2', step: 1, from: 11, to: 13, page: 46 },
  { ch: 'Ch2', step: 1, from: 14, to: 15, page: 53 }, { ch: 'Ch2', step: 2, from: 6, to: 15, page: 57 },
  { ch: 'Ch3', step: 1, from: 16, to: 18, page: 66 }, { ch: 'Ch3', step: 1, from: 19, to: 21, page: 72 }, { ch: 'Ch3', step: 1, from: 22, to: 24, page: 80 },
  { ch: 'Ch3', step: 2, from: 16, to: 24, page: 86 },
];
export const SIBAL_GEO_WB_END = 95;

export function sibalGeoUnits(prefix: string): Unit[] {
  const out: Unit[] = [];
  const wb = SIBAL_GEO_WB.map((w, i) => ({ ...w, end: (SIBAL_GEO_WB[i + 1]?.page ?? SIBAL_GEO_WB_END + 1) - 1 }));
  let k = 0;
  for (const w of wb) {
    const wbTitle = `STEP${w.step} Theme ${w.from}~${w.to}${w.step === 2 ? ' 종합' : ''} ${range(w.page, w.end)}`;
    const wbPages = w.end - w.page + 1;
    if (w.step === 1) {
      // 본책: 이 워크북 범위의 Theme 들
      const secs = SIBAL_GEO.filter((s) => { const n = +s.no.replace('Theme', ''); return n >= w.from && n <= w.to; });
      const next = SIBAL_GEO.find((s) => +s.no.replace('Theme', '') === w.to + 1);
      const end = (next?.page ?? SIBAL_GEO_END + 1) - 1;
      const main = bookUnits(`${prefix}-${++k}`, secs, [], end, { target: 15, max: 20, minPerPage: 7, book: '시발점' });
      out.push(...main);
      // 워크북이 7쪽 이하면 본책 마지막 날에 붙이고, 아니면 다음 날 따로
      if (wbPages <= 7) {
        const last = out[out.length - 1];
        last.title += ` + 워크북 ${wbTitle}`;
        last.estMin = Math.min(150, (last.estMin ?? 90) + wbPages * 8);
        continue;
      }
    }
    out.push({ id: `${prefix}-wb-${w.step}-${w.from}`, title: wbTitle, book: '시발점 워크북', estMin: Math.min(150, Math.max(60, Math.round((wbPages * 8) / 10) * 10)) });
  }
  return out;
}

/* ───────── 최여름 BLZA SUMMER 1. 개념편 (통합사회) ─────────
 * PART 1 = 통합사회1, PART 2 = 통합사회2 (각 PART 페이지가 6쪽부터 다시 시작)
 * 끝 페이지(*_END)는 차례에 없어 추정값 — 책의 마지막 쪽으로 고쳐 주세요 */
const bz = (part: string, no: string, name: string, page: number): TocSection => ({ part, no, name, page });

export const BLZA_P1: TocSection[] = [
  bz('통사1', '1-1', '세상을 바라보는 다양한 관점', 6), bz('통사1', '1-2', '인간·사회·환경의 탐구와 통합적 관점', 9),
  bz('통사1', '2-1', '행복의 기준과 의미', 18), bz('통사1', '2-2', '행복한 삶을 실현하기 위한 다양한 조건', 27),
  bz('통사1', '3-1', '자연환경과 인간 생활', 40), bz('통사1', '3-2', '인간과 자연의 관계', 80), bz('통사1', '3-3', '환경 문제 해결을 위한 노력', 90),
  bz('통사1', '4-1', '다양한 문화권과 삶의 방식', 106), bz('통사1', '4-2', '문화 변동과 전통문화', 118),
  bz('통사1', '4-3', '문화 상대주의와 보편 윤리', 122), bz('통사1', '4-4', '다문화 사회와 문화 다양성', 125),
  bz('통사1', '5-1', '산업화와 도시화에 따른 변화', 136), bz('통사1', '5-2', '교통·통신 및 과학기술의 발달에 따른 변화', 147),
  bz('통사1', '5-3', '내가 사는 지역의 공간 변화', 152),
];
export const BLZA_P1_END = 163;

export const BLZA_P2: TocSection[] = [
  bz('통사2', '1-1', '인권의 의미와 현대 사회의 인권', 6), bz('통사2', '1-2', '헌법의 역할과 시민 참여', 14), bz('통사2', '1-3', '인권 문제와 해결 방안', 26),
  bz('통사2', '2-1', '정의의 의미와 실질적 기준', 40), bz('통사2', '2-2', '다양한 정의관', 47), bz('통사2', '2-3', '사회 불평등과 해결 방안', 56),
  bz('통사2', '3-1', '자본주의의 발달과 시장경제', 72), bz('통사2', '3-2', '합리적 선택과 경제 주체의 역할', 80),
  bz('통사2', '3-3', '자산 관리와 금융 생활', 90), bz('통사2', '3-4', '국제무역의 확대와 영향', 97),
  bz('통사2', '4-1', '세계화의 양상과 문제 해결 방안', 116), bz('통사2', '4-2', '국제 사회의 갈등과 협력 및 세계 평화', 124),
  bz('통사2', '4-3', '남북 분단 및 동아시아의 역사 갈등', 133),
  bz('통사2', '5-1', '세계의 인구 문제와 해결 방안', 150), bz('통사2', '5-2', '에너지 자원과 지속가능한 발전', 164), bz('통사2', '5-3', '미래 사회의 모습과 삶의 방향', 174),
];
export const BLZA_P2_END = 185;

/** 개념편: 강의 + 복습 기준 하루 약 7쪽(최대 10쪽). PART 1 → PART 2 */
export function blzaConceptUnits(prefix: string): Unit[] {
  const opt = { target: 7, max: 10, minPerPage: 10, book: '블라자 개념' };
  return [
    ...bookUnits(`${prefix}-p1`, BLZA_P1, [], BLZA_P1_END, opt),
    ...bookUnits(`${prefix}-p2`, BLZA_P2, [], BLZA_P2_END, opt),
  ];
}

/** 대단원 10개 (통합사회1·2) — 기출편처럼 목차가 아직 없는 교재를 대단원 순서로 나눌 때 사용 */
export const SOC_UNITS = [
  '통사1 1. 통합적 관점', '통사1 2. 인간, 사회, 환경과 행복', '통사1 3. 자연환경과 인간', '통사1 4. 문화와 다양성', '통사1 5. 생활공간과 사회',
  '통사2 1. 인권 보장과 헌법', '통사2 2. 사회정의와 불평등', '통사2 3. 시장경제와 지속가능발전', '통사2 4. 세계화와 평화', '통사2 5. 미래와 지속가능한 삶',
];
/** 대단원별 n일씩 (자연환경·시장경제처럼 분량 큰 단원은 +1일) */
export const byChapter = (prefix: string, perChapter: number, heavy = [2, 7]): Unit[] =>
  SOC_UNITS.flatMap((name, i) => {
    const n = perChapter + (heavy.includes(i) ? 1 : 0);
    return Array.from({ length: n }, (_, k) => ({ id: `${prefix}-${i + 1}-${k + 1}`, title: `${name} (${k + 1}/${n})`, tentative: true }));
  });

/* ───────── 최여름 BLZA SUMMER 2. 기출편 ─────────
 * SOCIAL STUDIES Ⅰ(통합사회1) 목차: 대단원 시작 페이지 + 문항 수. 하루 약 11문항(강의+풀이+분석)
 * 통합사회2(SOCIAL STUDIES Ⅱ) 목차는 아직 없어 대단원 순 임시 — 받으면 BLZA_PAST_2 에 같은 형식으로 */
export const BLZA_PAST_1 = [
  { no: 'Ⅰ', name: '통합적 관점', page: 6, q: 11 },
  { no: 'Ⅱ', name: '인간, 사회, 환경과 행복', page: 12, q: 23 },
  { no: 'Ⅲ', name: '자연환경과 인간', page: 20, q: 41 },
  { no: 'Ⅳ', name: '문화와 다양성', page: 36, q: 23 },
  { no: 'Ⅴ', name: '생활공간과 사회', page: 46, q: 26 },
];
export const BLZA_PAST_1_END = 55; // 추정 — 책 마지막 쪽으로 고쳐 주세요

export function blzaPastUnits(prefix: string, perDay = 11): Unit[] {
  const out: Unit[] = [];
  BLZA_PAST_1.forEach((c, i) => {
    const end = (BLZA_PAST_1[i + 1]?.page ?? BLZA_PAST_1_END + 1) - 1;
    const pages = end - c.page + 1;
    const n = Math.max(1, Math.ceil(c.q / perDay));
    for (let k = 0; k < n; k++) {
      const a = c.page + Math.round((pages * k) / n), b = c.page + Math.round((pages * (k + 1)) / n) - 1;
      const q = Math.round((c.q * (k + 1)) / n) - Math.round((c.q * k) / n);
      out.push({
        id: `${prefix}-p1-${i + 1}-${k + 1}`,
        title: `통사1 ${c.no} ${c.name}${n > 1 ? ` (${k + 1}/${n})` : ''} ${range(a, b)} · ${q}문항`,
        estMin: Math.min(120, 40 + q * 4),
      });
    }
  });
  // 통합사회2: 목차 받기 전 임시 (대단원 2일씩, 시장경제 3일)
  SOC_UNITS.slice(5).forEach((name, i) => {
    const n = i === 2 ? 3 : 2;
    for (let k = 0; k < n; k++) out.push({ id: `${prefix}-p2-${i + 1}-${k + 1}`, title: `${name} (${k + 1}/${n})`, tentative: true });
  });
  return out;
}
