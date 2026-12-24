/** Clock and time topics: clock1 (grade 1), clock2 (grade 2), time3 (grade 3). */
import type { Ctx, Gen, Problem, Visual } from '../types'
import { BOX, MINUS, chance, choice, numeric, pick, pictureChoice, rand } from '../util'
import { compareProblem } from './shared'

/** hour on a 12-hour dial: 0 -> 12, 13 -> 1 */
export const h12 = (h: number) => ((((h - 1) % 12) + 12) % 12) + 1
export const hm = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`
const clock = (h: number, m: number): Visual => ({ kind: 'clock', h, m })
const pic = (h: number, m: number) => ({ label: hm(h, m), v: clock(h, m) })
/** minutes since midnight -> "h:mm" */
const fromMin = (x: number) => hm(Math.floor(x / 60), x % 60)

// ---------- grade 1: whole hours ----------

function readHour(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  return choice({
    prompt: T.whatTime,
    visual: clock(h, 0),
    answer: T.hours(h),
    // 12 = reading the long hand
    wrong: [T.hours(12), T.hours(h12(h + 1)), T.hours(h12(h - 1)), T.hours(h12(h + 6))],
    hint: [T.hHands, T.hWhole(h)],
  })
}

function pickHourClock(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  return pictureChoice({
    prompt: T.whichClock(T.hours(h)),
    answer: pic(h, 0),
    // swapped hands: hour hand on 12, minute hand on h
    wrong: [...(h < 12 ? [pic(12, h * 5)] : []), pic(h12(h + 1), 0), pic(h12(h - 1), 0), pic(h12(h + 3), 0)],
    hint: [T.hHands, T.hWhole(h)],
  })
}

function from24(c: Ctx): Problem {
  const T = c.t.time
  const morning = chance(0.25)
  const h24 = morning ? rand(6, 11) : rand(13, 22)
  const h = h12(h24)
  const wrong = [h24 % 10, h24 - 10, h24 - 11, h24 - 13, h + 1, h - 1].filter((x) => x >= 1 && x <= 12 && x !== h)
  return pictureChoice({
    prompt: T.toAnalog,
    expr: hm(h24, 0),
    answer: pic(h, 0),
    wrong: wrong.map((x) => pic(x, 0)),
    hint: morning ? [T.hMorning(h)] : [T.h24to12(h24, h)],
  })
}

function to24(c: Ctx): Problem {
  const T = c.t.time
  const part = pick([1, 2, 3] as const) // morning, day, evening
  const h = part === 1 ? rand(6, 11) : part === 2 ? rand(1, 5) : rand(6, 10)
  const h24 = part === 1 ? h : h + 12
  return choice({
    prompt: T.to24(T.hours(h), part),
    visual: clock(h, 0),
    answer: hm(h24, 0),
    wrong: [hm(part === 1 ? h + 12 : h, 0), hm(h24 + 1, 0), hm(h24 - 1, 0), hm(h + 10, 0)],
    hint: part === 1 ? [T.hMorning(h)] : [T.hAfternoon(h, h24)],
  })
}

function laterHours(c: Ctx): Problem {
  const T = c.t.time
  const later = chance(0.6)
  const h = rand(later ? 1 : 3, 12)
  const k = later ? rand(1, 5) : rand(1, h - 1)
  const r = later ? h12(h + k) : h - k
  const wrong = [h12(r + 1), h12(r - 1), later ? h12(h - k) : h12(h + k)]
  return choice({
    prompt: later ? T.later(k) : T.earlier(k),
    visual: clock(h, 0),
    answer: T.hours(r),
    wrong: wrong.map((x) => T.hours(x)),
    hint: later && h + k > 12 ? [`${h} + ${k} = ${h + k}`, T.hWrap(h + k, r)] : [`${h} ${later ? '+' : MINUS} ${k} = ${r}`, T.hWhole(r)],
  })
}

export const clock1: Gen = (level, c) => {
  if (level === 1) return readHour(c)
  if (level === 2) return chance(0.7) ? pickHourClock(c) : readHour(c)
  if (level === 3) return from24(c)
  if (level === 4) return to24(c)
  return pick([laterHours, laterHours, from24, to24])(c)
}

// ---------- grade 2: to the minute ----------

function readClock(c: Ctx, h: number, m: number, wrongTimes: [number, number][], hint: string[]): Problem {
  return choice({
    prompt: c.t.time.whatTime,
    visual: clock(h, m),
    answer: hm(h, m),
    wrong: wrongTimes.filter(([, mm]) => mm >= 0 && mm < 60).map(([hh, mm]) => hm(h12(hh), mm)),
    hint: [c.t.time.hHands, ...hint],
  })
}

function readHalf(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  if (chance(0.25)) return readClock(c, h, 0, [[12, h * 5 === 60 ? 0 : h * 5], [h + 1, 0], [h - 1, 0], [h, 12]], [T.hWhole(h)])
  return readClock(c, h, 30, [[h + 1, 30], [h, 6], [h - 1, 30], [6, h * 5 === 60 ? 0 : h * 5]], [T.hHalf(h, h12(h + 1)), T.hSay(T.spoken(h, 30))])
}

function read5(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  const k = pick([1, 2, 3, 4, 5, 7, 8, 9, 10, 11])
  const m = k * 5
  return readClock(c, h, m, [[h, k], [h, m + 5], [h, m - 5], [m > 30 ? h + 1 : h - 1, m]], [T.hMin5(k, `${k} ${c.mul} 5 = ${m}`), T.hHourBetween(h, h12(h + 1), hm(h, m))])
}

function read1(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  let m = rand(1, 59)
  if (m % 5 === 0) m++
  const k5 = m - (m % 5)
  return readClock(c, h, m, [[h, m + 1], [h, m - 1], [h, m + 5], [h, m - 5], [h + 1, m]], [
    T.hMinExact(k5 / 5 || 12, m % 5, `${k5} + ${m % 5} = ${m}`),
    T.hHourBetween(h, h12(h + 1), hm(h, m)),
  ])
}

function sayTime(c: Ctx): Problem {
  const T = c.t.time
  const h = rand(1, 12)
  const m = pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
  const nh = h12(h + 1)
  const hint = [T.hSpokenRule, T.hSpoken(h, m)]
  if (chance()) {
    const wrong: [number, number][] = [[h, 60 - m], [nh, m], [h12(h - 1), m], [h, m === 55 ? 50 : m + 5]]
    return choice({ prompt: T.saySpoken, expr: hm(h, m), answer: T.spoken(h, m), wrong: wrong.map(([a, b]) => T.spoken(a, b)), hint })
  }
  return choice({ prompt: T.sayDigital(T.spoken(h, m)), answer: hm(h, m), wrong: [hm(nh, m), hm(nh, 60 - m), hm(h, 60 - m), hm(h12(h - 1), m)], hint })
}

/** step through the next full hour: "from 10:40 to 11:00 - 20 min" ... */
function durationHint(c: Ctx, start: number, d: number): string[] {
  const T = c.t.time
  const end = start + d
  const next = Math.ceil((start + 1) / 60) * 60
  if (end <= next) return [`${fromMin(start)} + ${T.dur(d)} = ${fromMin(end)}`]
  const a = next - start
  return [T.hSpan(fromMin(start), fromMin(next), T.dur(a)), T.hSpan(fromMin(next), fromMin(end), T.dur(end - next)), `${T.dur(a)} + ${T.dur(end - next)} = ${T.dur(d)}`]
}

function endTime(c: Ctx, maxD: number): Problem {
  const T = c.t.time
  const start = rand(7, 19) * 60 + rand(0, 11) * 5
  const d = rand(3, maxD / 5) * 5
  const end = start + d
  const next = Math.ceil((start + 1) / 60) * 60
  const hint =
    end <= next
      ? [`${fromMin(start)} + ${T.dur(d)} = ${fromMin(end)}`]
      : [T.hSpan(fromMin(start), fromMin(next), T.dur(next - start)), T.hLeft(`${T.dur(d)} ${MINUS} ${T.dur(next - start)} = ${T.dur(end - next)}`), `${fromMin(next)} + ${T.dur(end - next)} = ${fromMin(end)}`]
  return choice({
    prompt: pick(T.ended)(fromMin(start), T.dur(d)),
    answer: fromMin(end),
    wrong: [end + 10, end - 10, end + 60, end - 5, end + 5].filter((x) => x > start).map(fromMin),
    hint,
  })
}

function lasted(c: Ctx, minD: number, maxD: number): Problem {
  const T = c.t.time
  const start = rand(7, 17) * 60 + rand(0, 11) * 5
  const d = rand(minD / 5, maxD / 5) * 5
  return choice({
    prompt: pick(T.lasted)(fromMin(start), fromMin(start + d)),
    answer: T.dur(d),
    wrong: [d + 10, d - 10, d + 60, d - 60, d + 5, d - 5].filter((x) => x > 0).map((x) => T.dur(x)),
    hint: durationHint(c, start, d),
  })
}

export const clock2: Gen = (level, c) => {
  if (level === 1) return readHalf(c)
  if (level === 2) return read5(c)
  if (level === 3) return chance(0.7) ? read1(c) : read5(c)
  if (level === 4) return sayTime(c)
  return chance() ? endTime(c, 90) : lasted(c, 15, 90)
}

// ---------- grade 3: units, durations, calendar ----------

function convert(c: Ctx): Problem {
  const { t, n, mul, div } = c
  const T = t.time
  const U = t.units
  const k = rand(2, 5)
  const f = rand(0, 3)
  if (f === 0) return numeric({ prompt: t.q.missing, expr: `${k} ${U.h} = ${BOX} ${U.min}`, answer: 60 * k, likely: [100 * k, 60 * k + 60, 10 * k], fmt: n, hint: [T.hHour60, `${k} ${mul} 60 = ${60 * k}`] })
  if (f === 1) return numeric({ prompt: t.q.missing, expr: `${k} ${U.min} = ${BOX} ${U.s}`, answer: 60 * k, likely: [100 * k, 60 * k - 60, 10 * k], fmt: n, hint: [T.hMin60, `${k} ${mul} 60 = ${60 * k}`] })
  if (f === 2) return numeric({ prompt: t.q.missing, expr: `${60 * k} ${U.min} = ${BOX} ${U.h}`, answer: k, likely: [6 * k, k + 1, k - 1, 60], fmt: n, hint: [T.hHour60, `${60 * k} ${div} 60 = ${k}`] })
  const m = rand(1, 11) * 5
  return numeric({ prompt: t.q.missing, expr: `1 ${U.h} ${m} ${U.min} = ${BOX} ${U.min}`, answer: 60 + m, likely: [100 + m, m + 1, 60 + m + 10], fmt: n, hint: [T.hHour60, `60 + ${m} = ${60 + m}`] })
}

const FRACS: [number, number, 'h' | 'min'][] = [
  [1, 2, 'h'], [1, 4, 'h'], [3, 4, 'h'], [1, 3, 'h'], [2, 3, 'h'], [1, 6, 'h'], [1, 10, 'h'], [1, 5, 'h'], [1, 2, 'min'], [1, 4, 'min'], [3, 4, 'min'], [1, 3, 'min'],
]

function fracTime(c: Ctx): Problem {
  const { t, n, mul, div } = c
  const [num, den, u] = pick(FRACS)
  const one = 60 / den
  const r = one * num
  const to = u === 'h' ? t.units.min : t.units.s
  return numeric({
    prompt: t.q.missing,
    expr: `${num}/${den} ${t.units[u]} = ${BOX} ${to}`,
    answer: r,
    likely: [one, den * 10, r + 10],
    fmt: n,
    hint: [u === 'h' ? t.time.hHour60 : t.time.hMin60, t.h.fracOfSteps('60', String(den), String(one), String(num), String(r), div, mul)],
  })
}

const WEEK = 7

function calendar(c: Ctx): Problem {
  const { t, n, mul } = c
  const T = t.time
  const f = rand(0, 3)
  if (f === 0) {
    const i = rand(0, 6)
    let k = rand(3, 20)
    if (k % WEEK === 0) k++
    const day = (j: number) => T.weekdays[((j % WEEK) + WEEK) % WEEK]
    const r = k % WEEK
    const names = Array.from({ length: r }, (_, j) => day(i + (k - r) + j + 1)).join(', ')
    return choice({
      prompt: T.weekdayAfter(T.weekdays[i], k),
      answer: day(i + k),
      wrong: [day(i + k + 1), day(i + k - 1), day(i - k), day(i + r + 2)],
      hint: [T.hWeek, ...(k >= WEEK ? [`${k} = ${k - r} + ${r}`, T.hWeekSame(T.weekdays[i], k - r)] : []), T.hCountDays(names)],
    })
  }
  if (f === 1) {
    const mIdx = pick([0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    const d = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mIdx]
    return choice({ prompt: T.daysIn(T.months[mIdx]), answer: n(d), wrong: [n(d === 31 ? 30 : 31), n(28), n(29)], hint: [T.hMonthDays] })
  }
  if (f === 2) {
    const k = rand(2, 9)
    return numeric({ prompt: T.weeksToDays(k), answer: 7 * k, likely: [7 * k + 7, 7 * k - 7, k + 7, 5 * k], fmt: n, hint: [T.hWeek, `${k} ${mul} 7 = ${7 * k}`] })
  }
  const mIdx = pick([0, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  const len = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mIdx]
  const d = rand(len - 8, len - 1)
  const k = rand(len - d + 1, len - d + 12)
  const a = len - d
  const nd = k - a
  const other = len === 31 ? 30 : 31
  const wrong = [nd + 1, nd - 1, d + k - other].filter((x) => x >= 1 && x !== nd && x <= 28).map((x) => T.date(mIdx + 1, x))
  return choice({
    prompt: T.dateAfter(T.date(mIdx, d), k),
    answer: T.date(mIdx + 1, nd),
    wrong: [...wrong, T.date(mIdx + 1, nd + 2)],
    hint: [T.hMonthEnd(T.months[mIdx], len, `${len} ${MINUS} ${d} = ${a}`), T.hLeft(`${k} ${MINUS} ${a} = ${nd}`), T.date(mIdx + 1, nd)],
  })
}

function multiStep(c: Ctx): Problem {
  const { t, n, mul } = c
  const T = t.time
  const U = t.units
  const f = rand(0, 3)
  if (f <= 1) return endTime(c, 170)
  if (f === 2) {
    const m = rand(1, 4)
    const s = rand(5, 55)
    return numeric({ prompt: t.q.missing, expr: `${m} ${U.min} ${s} ${U.s} = ${BOX} ${U.s}`, answer: 60 * m + s, likely: [100 * m + s, m + s, 60 * m + s + 10], fmt: n, hint: [T.hMin60, `${m} ${mul} 60 = ${60 * m}`, `${60 * m} + ${s} = ${60 * m + s}`] })
  }
  const a = rand(61, 110)
  const b = a + pick([-10, -5, 0, 5, 10])
  const left = T.dur(a)
  return compareProblem(c, left, a, `${b} ${U.min}`, b, [`${left} = ${a} ${U.min}`])
}

export const time3: Gen = (level, c) => {
  if (level === 1) return convert(c)
  if (level === 2) return fracTime(c)
  if (level === 3) return lasted(c, 35, 170)
  if (level === 4) return calendar(c)
  return multiStep(c)
}
