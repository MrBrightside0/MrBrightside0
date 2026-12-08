// Tarjeta de contribuciones y rachas, generada aquí mismo (antes era streak-stats.demolab.com).
//
// Por qué propia: los servicios externos consultan la API de GitHub con SU token, y la API solo
// les da lo público. Con el token del dueño (SNAKE_TOKEN, solo read:user) el calendario incluye
// las contribuciones privadas como conteos por día, sin nombres de repos: lo mismo que ve un
// visitante en el perfil.
//
// Uso (lo corre el workflow):  node scripts/streak.mjs assets/streak.svg
// Necesita GITHUB_TOKEN en el entorno. Sin dependencias: Node 20+ trae fetch.

import { writeFileSync } from 'node:fs'

const USUARIO = process.env.GITHUB_USER || 'MrBrightside0'
const TOKEN = process.env.GITHUB_TOKEN
const SALIDA = process.argv[2] || 'assets/streak.svg'
if (!TOKEN) throw new Error('falta GITHUB_TOKEN')

const consulta = `query($u: String!) { user(login: $u) { contributionsCollection {
  contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
} } }`

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'streak-card' },
  body: JSON.stringify({ query: consulta, variables: { u: USUARIO } }),
})
const { data, errors } = await res.json()
if (errors?.length) throw new Error(errors[0].message)

const cal = data.user.contributionsCollection.contributionCalendar
const dias = cal.weeks.flatMap((w) => w.contributionDays)

// Racha más larga del último año.
let mejor = 0, corrida = 0, mejorFin = null, mejorIni = null, ini = null
for (const d of dias) {
  if (d.contributionCount > 0) {
    if (corrida === 0) ini = d.date
    corrida++
    if (corrida > mejor) { mejor = corrida; mejorIni = ini; mejorFin = d.date }
  } else corrida = 0
}

// Racha actual: hacia atrás desde hoy. Si hoy todavía no hay contribuciones, no la rompe: cuenta
// desde ayer (igual que GitHub y la mayoría de las tarjetas).
let actual = 0
let i = dias.length - 1
if (i >= 0 && dias[i].contributionCount === 0) i--
for (; i >= 0 && dias[i].contributionCount > 0; i--) actual++

const fmt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const total = cal.totalContributions.toLocaleString('en-US')
const desde = fmt(dias[0].date)

const VERDE = '#00ff66', TEXTO = '#ffffff', TENUE = '#9ba1a6', FONDO = '#0a0a0a'
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="495" height="195" viewBox="0 0 495 195" role="img" aria-label="${total} contributions in the last year, current streak ${actual} days, longest streak ${mejor} days">
  <style>
    .n { font: 700 28px 'Segoe UI', Ubuntu, sans-serif; fill: ${TEXTO}; }
    .l { font: 400 14px 'Segoe UI', Ubuntu, sans-serif; fill: ${TEXTO}; }
    .s { font: 400 12px 'Segoe UI', Ubuntu, sans-serif; fill: ${TENUE}; }
    .v { font: 700 14px 'Segoe UI', Ubuntu, sans-serif; fill: ${VERDE}; }
  </style>
  <rect width="495" height="195" rx="4.5" fill="${FONDO}"/>
  <line x1="165" y1="28" x2="165" y2="170" stroke="#333" stroke-width="1"/>
  <line x1="330" y1="28" x2="330" y2="170" stroke="#333" stroke-width="1"/>
  <g text-anchor="middle">
    <text x="82.5" y="79" class="n">${total}</text>
    <text x="82.5" y="114" class="l">Contributions</text>
    <text x="82.5" y="140" class="s">${desde} – Present</text>

    <circle cx="247.5" cy="71" r="40" fill="none" stroke="${VERDE}" stroke-width="5"/>
    <text x="247.5" y="81" class="n">${actual}</text>
    <text x="247.5" y="140" class="v">Current Streak</text>
    <text x="247.5" y="162" class="s">days in a row</text>

    <text x="412.5" y="79" class="n">${mejor}</text>
    <text x="412.5" y="114" class="l">Longest Streak</text>
    <text x="412.5" y="140" class="s">${mejor ? `${fmt(mejorIni)} – ${fmt(mejorFin)}` : '—'}</text>
  </g>
</svg>
`
writeFileSync(SALIDA, svg)
console.log(`${SALIDA}: total=${cal.totalContributions} actual=${actual} mejor=${mejor}`)
