import { useEffect, useMemo, useRef, useState } from 'react'
import { SYMBOLS, toDisplaySymbol } from '@shared/symbols'
import { useChartStore } from '@/stores/chartStore'

export function SymbolSearch(): JSX.Element {
  const symbol = useChartStore((s) => s.symbol)
  const setSymbol = useChartStore((s) => s.setSymbol)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const results = useMemo(() => {
    const q = query.trim().toUpperCase().replace('/', '_')
    if (!q) return SYMBOLS
    return SYMBOLS.filter((s) => s.includes(q))
  }, [query])

  useEffect(() => {
    setHighlight(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const choose = (s: string): void => {
    setSymbol(s)
    setOpen(false)
    setQuery('')
  }

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((h) => Math.min(h + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      const pick = results[highlight]
      if (pick) choose(pick)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="min-w-[90px] rounded bg-gray-800/60 px-2 py-1 text-left text-sm font-semibold hover:bg-gray-700"
      >
        {toDisplaySymbol(symbol)}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 w-56 rounded border border-gray-700 bg-[#1a2233] p-1 shadow-xl">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search symbol…"
            className="mb-1 w-full rounded border border-gray-600 bg-[#111827] px-2 py-1 text-sm outline-none focus:border-blue-500"
          />
          <ul className="max-h-60 overflow-y-auto">
            {results.length === 0 && (
              <li className="px-2 py-1 text-xs text-gray-500">No matches</li>
            )}
            {results.map((s, i) => (
              <li key={s}>
                <button
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => choose(s)}
                  className={`flex w-full items-center justify-between rounded px-2 py-1 text-sm ${
                    i === highlight ? 'bg-blue-600 text-white' : 'text-gray-200 hover:bg-gray-700'
                  } ${s === symbol ? 'font-semibold' : ''}`}
                >
                  <span>{toDisplaySymbol(s)}</span>
                  {s === symbol && <span className="text-xs">●</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
