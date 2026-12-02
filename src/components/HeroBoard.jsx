// Ilustração: uma ardósia com desenhos a giz, a ser escrita ao vivo.
const chalk = { fill: 'none', stroke: '#f6f4ef', strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' }

function Escolas() {
  const par = []
  for (let i = -15; i <= 15; i++) { const x = i / 5; par.push(`${300 + x * 52},${232 - (x * x - 4) * 20}`) }
  return (
    <g>
      <text x="70" y="78" className="chalk-t" fontSize="34">Sumário: funções quadráticas</text>
      <path d="M70 92h330" {...chalk} stroke="#ff7a59" strokeWidth="5" opacity=".85" />
      <path d="M130 232h340M300 340V110" {...chalk} strokeWidth="2.4" />
      <path d="M462 226l8 6-8 6M294 118l6-8 6 8" {...chalk} strokeWidth="2.4" />
      <polyline points={par.join(' ')} {...chalk} stroke="#9fe0cf" strokeWidth="4" className="draw" />
      <circle cx="196" cy="232" r="6" fill="#ffd166" /><circle cx="404" cy="232" r="6" fill="#ffd166" />
      <ellipse cx="300" cy="312" rx="26" ry="18" {...chalk} stroke="#ff7a59" />
      <text x="336" y="322" className="chalk-t" fontSize="26" fill="#ff7a59">vértice (0, −4)</text>
      <text x="470" y="150" className="chalk-t" fontSize="30" fill="#9fe0cf">y = x² − 4</text>
      <text x="70" y="392" className="chalk-t" fontSize="24">zeros: x = −2 e x = 2</text>
    </g>
  )
}

function Empresas() {
  const box = (x, y, w, label, c) => (
    <g key={label}>
      <rect x={x} y={y} width={w} height="64" rx="8" {...chalk} stroke={c} />
      <text x={x + 18} y={y + 42} className="chalk-t" fontSize="28" fill={c}>{label}</text>
    </g>
  )
  return (
    <g>
      <text x="70" y="78" className="chalk-t" fontSize="34">Lançamento da campanha</text>
      <path d="M70 92h300" {...chalk} stroke="#ff7a59" strokeWidth="5" opacity=".85" />
      {box(70, 140, 150, 'Ideias', '#f6f4ef')}
      {box(290, 140, 170, 'Proposta', '#9fe0cf')}
      {box(530, 140, 130, 'Lançar', '#ffd166')}
      <path d="M226 172h56M466 172h56" {...chalk} className="draw" />
      <path d="M272 164l10 8-10 8M512 164l10 8-10 8" {...chalk} />
      <path d="M375 210c-10 50 30 80 90 90" {...chalk} stroke="#ff7a59" className="draw" />
      <text x="470" y="308" className="chalk-t" fontSize="26" fill="#ff7a59">aprovar até sexta</text>
      <text x="70" y="270" className="chalk-t" fontSize="24">• orçamento</text>
      <text x="70" y="306" className="chalk-t" fontSize="24">• calendário</text>
      <text x="70" y="342" className="chalk-t" fontSize="24">• quem faz o quê</text>
    </g>
  )
}

export default function HeroBoard({ variant = 'escolas', who, watching }) {
  return (
    <figure className="hero-board">
      <svg viewBox="0 0 720 470" role="img" aria-label={variant === 'empresas' ? 'Quadro de uma reunião de equipa a ser escrito ao vivo' : 'Quadro de uma aula de matemática a ser escrito ao vivo'}>
        <defs>
          <linearGradient id="slate" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a4846" /><stop offset="1" stopColor="#2b3634" />
          </linearGradient>
          <linearGradient id="frame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c7a77c" /><stop offset="1" stopColor="#9c7c54" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="720" height="450" rx="14" fill="url(#frame)" />
        <rect x="16" y="16" width="688" height="418" rx="6" fill="url(#slate)" />
        <path d="M40 410c120-14 260 4 380-8s220 6 260-4" stroke="#f6f4ef" strokeWidth="18" opacity=".035" fill="none" />
        {variant === 'empresas' ? <Empresas /> : <Escolas />}
        <rect x="90" y="446" width="540" height="16" rx="5" fill="#9c7c54" />
        <rect x="140" y="438" width="54" height="10" rx="4" fill="#f6f4ef" />
        <rect x="214" y="439" width="40" height="9" rx="4" fill="#ff7a59" />
        <g className="cursor">
          <path d="M600 330l0 26 7-7 6 12 5-2-6-12 10 0z" fill="#ff7a59" stroke="#fff" strokeWidth="1.5" />
          <rect x="616" y="356" width={who.length * 9 + 22} height="26" rx="13" fill="#ff7a59" />
          <text x="627" y="374" fontSize="14" fill="#fff" fontFamily="Inter, sans-serif" fontWeight="600">{who}</text>
        </g>
      </svg>
      <figcaption><span className="live">Ao vivo</span> {watching}</figcaption>
    </figure>
  )
}
