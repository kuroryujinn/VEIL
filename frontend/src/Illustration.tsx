import { useId } from 'react'

export function Illustration({ scene }: { scene: number }) {
  const id = useId()
  return <svg className="illustration" viewBox="0 0 470 394" role="img" aria-label={['Isometric coins encircled by arrows', 'Isometric balance with two capital blocks', 'Isometric shield and verification indicator'][scene]}>
    <defs><pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#171717" opacity=".42" /></pattern></defs>
    <ellipse data-piece="shadow" cx="232" cy="288" rx="162" ry="61" fill={'url(#' + id + ')'} />
    <g fill="#fff" stroke="#171717" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
      <g data-piece="platform">
        <path d="M73 269l158-76 167 78v14l-166 76-159-78z" fill="#BEC4F8" />
        <path d="m73 269 159 76 166-74-167-78z" />
        <path d="M232 345v16M103 269l128-61 137 63-137 61Z" fill="none" strokeDasharray="3 5" />
      </g>
      {scene === 0 && <>
        <path data-piece="arrow-left" d="M126 225c-9-33 27-62 80-74l-12-8 37-3-10 28-8-10c-40 9-69 28-68 49" fill="#BEC4F8" />
        <path data-piece="arrow-right" d="M322 202c29 24 13 59-45 81l10 7-37 6 7-31 10 9c42-14 59-35 49-53" fill="#BEC4F8" />
        <g data-piece="coin-bottom">
          <path d="M188 222v17c0 17 32 30 70 30s70-13 70-30v-17z" fill="#BEC4F8" />
          <ellipse cx="258" cy="222" rx="70" ry="30" /><ellipse cx="258" cy="222" rx="57" ry="22" />
        </g>
        <g data-piece="coin-middle">
          <path d="M164 182v16c0 17 32 30 70 30s70-13 70-30v-16z" fill="#BEC4F8" />
          <ellipse cx="234" cy="182" rx="70" ry="30" /><ellipse cx="234" cy="182" rx="57" ry="22" />
        </g>
        <g data-piece="coin-top">
          <path d="M177 141v16c0 17 32 30 70 30s70-13 70-30v-16z" fill="#BEC4F8" />
          <ellipse cx="247" cy="141" rx="70" ry="30" /><ellipse cx="247" cy="141" rx="57" ry="22" />
          <path d="m224 143 18 8 30-15-18-8z" fill="#BEC4F8" /><path d="m233 139 18 8m-10-12 18 8" />
        </g>
      </>}
      {scene === 1 && <>
        <g data-piece="base"><path d="m191 268 39-19 53 23v12l-39 19-53-24z" fill="#BEC4F8" /><path d="m191 268 53 24 39-20m-39 20v11" /></g>
        <g data-piece="column"><path d="m228 127 14-7 13 7v147l-13 7-14-7z" fill="#BEC4F8" /><path d="m228 127 14 7 13-7m-13 7v147" /></g>
        <g data-piece="beam"><path d="m128 163 12-8 178-30 12 7v10l-190 34-12-6z" /><path d="m128 163 12 5 190-36m-190 36v8" /></g>
        <g data-piece="pan-left">
          <path d="m140 172-38 64m38-64 39 64" fill="none" />
          <path d="m97 237 43-21 45 21v9l-45 21-43-21z" fill="#BEC4F8" /><path d="m97 237 43 21 45-21m-45 21v9" />
          <path d="m125 219 16-8 19 8v18l-19 9-16-9z" /><path d="m125 219 16 8 19-8m-19 8v19" />
        </g>
        <g data-piece="pan-right">
          <path d="m324 139-37 64m37-64 39 64" fill="none" />
          <path d="M281 204l43-21 45 21v9l-45 21-43-21z" fill="#BEC4F8" /><path d="m281 204 43 21 45-21m-45 21v9" />
          <path d="m310 182 15-7 17 8v22l-17 8-15-8z" /><path d="m310 182 15 8 17-7m-17 7v23" />
        </g>
      </>}
      {scene === 2 && <>
        <path data-piece="shield-edge" d="m177 131 55-42 85 16 18 14v93c-3 38-36 75-75 91l-22-10-61-40z" fill="#BEC4F8" />
        <path data-piece="shield-frame" d="m177 131 58-40 82 25v92c-3 35-35 70-77 84-40-15-63-41-63-78z" />
        <path data-piece="shield-face" d="m195 142 42-30 61 19v76c-3 27-26 54-56 68-29-14-47-32-47-61z" fill="#BEC4F8" />
        <g data-piece="proof"><path d="m302 241 26-13 30 14v25l-27 13-29-13z" /><path d="m302 241 29 14 27-13m-27 13v25" /><path d="m309 243 13 4 14-10" fill="none" /></g>
        <path data-piece="spark" d="M138 128v28m-14-14h28m188-58v22m-11-11h22" />
        <path data-piece="keyhole" d="M258 176c0-10-7-16-16-14-9 2-15 10-15 19 0 6 3 10 7 12l-4 22 25-6-5-20c5-4 8-8 8-13z" />
      </>}
    </g>
  </svg>
}
