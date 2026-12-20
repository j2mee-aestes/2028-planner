import type { Track, Unit } from '../../lib/types';
import { bookUnits, hanwangiUnits, sibalGeoUnits, MAPL_CALC_END, MAPL_CALC_MOCKS, MAPL_CALC_TOC } from './books';
import { seq } from './helpers';

// 2028 이해원 스탠다드 패스 (integrate.kr/pass) 기반
// 한완기 평가원·수능 3권(2026.12) / N제 시즌1(2027.3) / N제 시즌2(2027.4) / 이해원 모의고사 시즌1~4·Final(5·8·9·10·10월)

/** 대수·미적Ⅰ·확통 을 번갈아 배치 */
function interleave(prefix: string, book: string, parts: [string, number][], tag?: string): Unit[] {
  const lists = parts.map(([name, n]) =>
    seq(`${prefix}-${name}`, `${book} ${name}`, n).map((u) => (tag ? { ...u, book: `${tag} ${name}` } : u)),
  );
  const out: Unit[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

const SUBJ3: [string, number][] = [['대수', 12], ['미적분Ⅰ', 12], ['확통', 12]];

export const MATH: Track[] = [
  {
    id: 'm-calc2',
    book: '마플',
    subject: 'math',
    title: '마플시너지 미적분Ⅱ (예습)',
    kind: 'study',
    phases: ['winter'],
    startDate: '2026-12-15',
    estMin: 120,
    note: '교재 목차·페이지 기준 하루 약 12쪽. 대단원이 끝나면 그 단원 모의평가, 마지막에 중간·기말 모의평가. 목차는 curriculum/books.ts',
    units: bookUnits('m-calc2', MAPL_CALC_TOC, MAPL_CALC_MOCKS, MAPL_CALC_END),
  },
  {
    id: 'm-geo',
    subject: 'math',
    title: '시발점 기하 + 워크북 (예습)',
    kind: 'study',
    phases: ['winter', 'sem1', 'exam'],
    after: 'm-calc2',
    estMin: 120,
    note: '시발점 기하 본책 Theme 묶음 → 같은 범위 워크북 STEP1, 단원 끝에 워크북 STEP2. 차례는 curriculum/books.ts',
    units: sibalGeoUnits('m-geo'),
  },
  {
    id: 'm-hwk',
    subject: 'math',
    title: '한완기 평가원·수능 (대수·미적Ⅰ·확통)',
    kind: 'study',
    phases: ['winter', 'sem1', 'exam'],
    startDate: '2026-12-16', // 교재 도착 (12/16)
    perDay: 3, // 1월 중순 완료 목표
    catchupBy: '2027-01-16', // 12/15~21 밀린 분량 포함
    examMode: 'half',
    estMin: 90,
    note: '2028 한완기 평가원·수능 3권 차례·페이지 기준. Part0→3 순서로 대수·미적Ⅰ·확통을 하루씩 번갈아. 차례는 curriculum/books.ts',
    units: hanwangiUnits('m-hwk'),
  },
  {
    id: 'm-hwk-re',
    book: '한완기',
    subject: 'math',
    title: '한완기 오답 1회독',
    kind: 'study',
    phases: ['winter', 'sem1', 'exam'],
    after: 'm-hwk',
    endDate: '2027-03-14',
    estMin: 60,
    units: seq('m-hwk-re', '한완기 오답', 2, {}, (i, n) => `한완기 틀린 문항 다시 풀기 ${i}/${n}`),
  },
  {
    id: 'm-n1',
    book: 'N제 S1',
    subject: 'math',
    title: '이해원 N제 시즌1',
    kind: 'study',
    phases: ['winter', 'sem1', 'exam', 'summer', 'sem2'],
    after: 'm-hwk',
    perDay: 2, // N제 S1·S2 6권을 개학(3/2) 전 완료
    examMode: 'half',
    estMin: 90,
    units: interleave('m-n1', 'N제 시즌1', SUBJ3, 'N제 S1'),
  },
  {
    id: 'm-n2',
    book: 'N제 S2',
    subject: 'math',
    title: '이해원 N제 시즌2',
    kind: 'study',
    phases: ['winter', 'sem1', 'exam', 'summer', 'sem2'],
    after: 'm-n1',
    perDay: 2,
    examMode: 'half',
    estMin: 90,
    units: interleave('m-n2', 'N제 시즌2', SUBJ3, 'N제 S2'),
  },
  {
    id: 'm-mock',
    book: '이해원 모고',
    subject: 'math',
    title: '이해원 모의고사',
    kind: 'mock',
    phases: ['sem1', 'exam', 'summer', 'sem2'],
    weekdays: [2, 4, 6], // 화·목·토
    examMode: 'skip',
    estMin: 130,
    note: '보유: 시즌1~4 각 3회 + FINAL 2회. 출간: S1 5월 · S2 8월 · S3 9월 모평 후 · S4 10월 · FINAL 수능 3주 전 (2028 로드맵). 정확한 날은 2027 패스 날짜 준용',
    units: [
      ...seq('m-mock-s1', '이해원 모의고사 시즌1', 3, { availableFrom: '2027-05-15', org: '사설' }, (i) => `이해원 모의고사 시즌1 ${i}회`),
      ...seq('m-mock-s2', '', 3, { availableFrom: '2027-08-10', org: '사설' }, (i) => `이해원 모의고사 시즌2 ${i}회`),
      ...seq('m-mock-s3', '', 3, { availableFrom: '2027-09-30', org: '사설' }, (i) => `이해원 모의고사 시즌3 ${i}회`),
      ...seq('m-mock-s4', '', 3, { availableFrom: '2027-10-14', org: '사설' }, (i) => `이해원 모의고사 시즌4 ${i}회`),
      ...seq('m-mock-f', '', 2, { availableFrom: '2027-10-26', org: '사설' }, (i) => `이해원 모의고사 FINAL ${i}회`),
    ],
  },
  {
    id: 'm-ebs1',
    book: '수특',
    subject: 'math',
    title: 'EBS 수능특강 수학',
    kind: 'study',
    phases: ['sem1', 'exam', 'summer', 'sem2'],
    after: 'm-n2',
    examMode: 'half',
    estMin: 60,
    tentative: true,
    units: interleave('m-ebs1', '수특', [['대수', 8], ['미적분Ⅰ', 8], ['확통', 8]]),
  },
  {
    id: 'm-ebs2',
    book: '수완',
    subject: 'math',
    title: 'EBS 수능완성 수학',
    kind: 'study',
    phases: ['sem1', 'exam', 'summer', 'sem2'],
    after: 'm-ebs1',
    startDate: '2027-06-08',
    examMode: 'half',
    estMin: 60,
    tentative: true,
    units: seq('m-ebs2', '수능완성 수학', 20),
  },
  {
    id: 'm-review',
    book: '오답',
    subject: 'math',
    title: '한완기·N제 오답 복습',
    kind: 'study',
    phases: ['summer', 'sem2'],
    startDate: '2027-08-01',
    weekdays: [1, 3, 5],
    estMin: 60,
    units: seq('m-review', '오답 복습', 30, {}, (i, n) => `한완기·N제 틀린 문항 복습 ${i}/${n}`),
  },
  {
    id: 'm-final',
    book: '파이널',
    subject: 'math',
    title: '파이널 점검 (최근 평가원 재풀이·개념 체크)',
    kind: 'study',
    phases: ['sem2'],
    after: 'm-review',
    weekdays: [0, 1, 3, 5],
    estMin: 90,
    units: seq('m-final', '파이널 점검', 22),
  },
];
