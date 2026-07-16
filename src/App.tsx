import { Chart } from './charts/Chart'

export default function App(): JSX.Element {
  return (
    <div className="flex h-full w-full flex-col bg-chart-bg text-gray-300">
      <header className="flex h-10 shrink-0 items-center border-b border-gray-800 px-3 text-sm">
        <span className="font-semibold">Forex Chart</span>
      </header>
      <main className="min-h-0 flex-1">
        <Chart candles={[]} />
      </main>
    </div>
  )
}
