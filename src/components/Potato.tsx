/**
 * 공부하는 감자 (A안 + 머리 위 새싹)
 * mood: 'idle' = 숨쉬기·새싹 살랑 · 'study' = 연필 사각사각 + 몸 들썩 · 'done' = 목표 달성 (반짝)
 * 색은 currentColor 를 따름 (검정 탭 위에서는 흰 선). 동작 줄이기 설정이면 애니메이션 꺼짐.
 */
export function Potato({ mood = 'idle', size = 64, fill = '#fff', className = '' }: {
  mood?: 'idle' | 'study' | 'done'; size?: number; fill?: string; className?: string;
}) {
  return (
    <svg viewBox="0 -14 120 114" width={size * 1.2} height={size * 1.14} className={`potato potato-${mood} ${className}`}
      fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {/* 새싹 */}
      <g className="potato-sprout">
        <path d="M57 16q1-10 0-18" />
        <path d="M57 5q-10-8-16-1 7 7 16 1z" fill={fill} />
        <path d="M57 0q9-9 16-3-6 8-16 3z" fill={fill} />
      </g>
      <g className="potato-body">
        <path d="M26 44C24 26 40 14 58 15C78 16 92 28 90 48C88 68 76 82 56 82C36 82 24 70 25 56C25.5 51 27 48 26 44Z" fill={fill} />
        <path d="M70 30q2 1 1 3M40 66q2 1 1 3M74 62q2 1 1 3" strokeWidth={1.6} />
        <g className="potato-eyes">
          {mood === 'done' ? (
            <path d="M42 43q4-4 8 0M60 43q4-4 8 0" />
          ) : (
            <>
              <circle cx={46} cy={42} r={2.4} fill="currentColor" stroke="none" />
              <circle cx={64} cy={42} r={2.4} fill="currentColor" stroke="none" />
            </>
          )}
        </g>
        <path d={mood === 'done' ? 'M50 50q5 6 10 0' : 'M51 50q4 3 8 0'} />
        <path d="M40 49l-4 2M70 49l4 2" strokeWidth={1.4} />
      </g>
      {/* 노트 */}
      <path d="M58 84l40-6 8 14-44 4z" fill={fill} />
      <path d="M68 85l26-4M70 90l24-3" strokeWidth={1.5} />
      {/* 연필 쥔 손 */}
      <g className="potato-pencil">
        <path d="M84 62l14-18 4 3-14 18-6 3z" fill={fill} />
        <path d="M80 70q-6 2-12-4" />
      </g>
      {mood === 'done' && <path className="potato-spark" d="M100 18v8M96 22h8M16 24v6M13 27h6" strokeWidth={1.8} />}
    </svg>
  );
}
