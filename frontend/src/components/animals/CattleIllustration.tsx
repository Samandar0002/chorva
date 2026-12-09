type Species = 'sigir' | 'buqa' | 'buzoq'

interface Props {
  species: Species
  className?: string
  /** true bo'lsa — dashboard'dagi kabi katta, siluet uslubida chiziladi */
  tone?: 'solid' | 'outline'
}

/**
 * Chorva mollari uchun qo'lda chizilgan siluet illyustratsiyalar.
 * Umumiy foto o'rniga ishlatiladi: tezkor yuklanadi, brendga mos rangda,
 * va har uch turni (sigir/buqa/buzoq) bir qarashda farqlash mumkin.
 */
export function CattleIllustration({ species, className = '', tone = 'solid' }: Props) {
  const isBull = species === 'buqa'
  const isCalf = species === 'buzoq'

  // Nisbatlar: buzoqda kalta oyoq va katta bosh, buqada baquvvat gavda va shoxlar
  const bodyW = isCalf ? 62 : isBull ? 74 : 70
  const bodyH = isCalf ? 30 : isBull ? 34 : 32
  const legH = isCalf ? 16 : isBull ? 22 : 22
  const bodyX = 18
  const bodyY = 38
  const headSize = isCalf ? 24 : isBull ? 26 : 24

  const spotFill = tone === 'solid' ? 'rgba(0,0,0,0.16)' : 'none'

  return (
    <svg
      viewBox="0 0 100 78"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      {/* Dum */}
      <path
        d={`M${bodyX + 2} ${bodyY + 6} q-8 6 -6 18`}
        stroke="currentColor"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx={bodyX - 5} cy={bodyY + 25} r="2.6" />

      {/* Oyoqlar */}
      {[bodyX + 4, bodyX + 14, bodyX + bodyW - 16, bodyX + bodyW - 6].map((x, i) => (
        <rect
          key={i}
          x={x}
          y={bodyY + bodyH - 4}
          width={isCalf ? 4.5 : 5.5}
          height={legH}
          rx="2"
        />
      ))}

      {/* Tana */}
      <rect x={bodyX} y={bodyY} width={bodyW} height={bodyH} rx={bodyH / 2} />

      {/* Holstein uslubidagi dog'lar (faqat sigir/buqa) */}
      {!isCalf && (
        <>
          <ellipse cx={bodyX + bodyW * 0.32} cy={bodyY + bodyH * 0.4} rx="8" ry="6" fill={spotFill} />
          <ellipse cx={bodyX + bodyW * 0.62} cy={bodyY + bodyH * 0.65} rx="7" ry="5" fill={spotFill} />
        </>
      )}

      {/* Elka do'mboq (buqa uchun ko'proq bo'rtiq) */}
      {isBull && (
        <ellipse cx={bodyX + bodyW - 18} cy={bodyY - 2} rx="12" ry="8" />
      )}

      {/* Bosh */}
      <g transform={`translate(${bodyX + bodyW - 10}, ${bodyY - headSize * 0.55})`}>
        {/* Quloqlar */}
        <ellipse cx="-2" cy="2" rx="5" ry="3" transform="rotate(-25 -2 2)" />
        <ellipse cx={headSize - 4} cy="2" rx="5" ry="3" transform={`rotate(25 ${headSize - 4} 2)`} />

        {/* Shoxlar — faqat buqa */}
        {isBull && (
          <>
            <path
              d={`M4 -2 q-4 -8 -10 -9`}
              stroke="currentColor"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d={`M${headSize - 4} -2 q4 -8 10 -9`}
              stroke="currentColor"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Bosh shakli */}
        <ellipse cx={headSize / 2} cy={headSize * 0.55} rx={headSize / 2} ry={headSize * 0.42} />
        {/* Tumshuq */}
        <ellipse cx={headSize / 2} cy={headSize * 0.92} rx={headSize * 0.4} ry={headSize * 0.28} />
      </g>

      {/* Yelin — faqat katta urg'ochi (sigir) */}
      {species === 'sigir' && (
        <ellipse cx={bodyX + bodyW * 0.38} cy={bodyY + bodyH + 2} rx="7" ry="4" opacity="0.9" />
      )}
    </svg>
  )
}
