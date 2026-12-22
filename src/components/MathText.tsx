import { Fragment, type ReactNode } from 'react'

/** Renders '□' as an answer box and 'a/b' as a stacked fraction. */
export function MathText({ text }: { text: string }) {
  const out: ReactNode[] = []
  const re = /([\d□]+)\/([\d□]+)|□/g
  let last = 0
  let k = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>)
    out.push(
      m[1] ? (
        <span key={k++} className="frac" aria-label={`${m[1]}/${m[2]}`}>
          <span className="frac-num">{m[1] === '□' ? <Box /> : m[1]}</span>
          <span className="frac-den">{m[2] === '□' ? <Box /> : m[2]}</span>
        </span>
      ) : (
        <Box key={k++} />
      ),
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>)
  return <>{out}</>
}

const Box = () => <span className="answer-box" aria-label="?" />
