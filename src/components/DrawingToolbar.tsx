import type { Tool } from '@/charts/drawings/types'
import { useDrawingStore } from '@/stores/drawingStore'

interface ToolButton {
  tool: Tool
  label: string
  title: string
}

const TOOLS: ToolButton[] = [
  { tool: 'cursor', label: '⤢', title: 'Select / move (Esc to cancel)' },
  { tool: 'hline', label: '─', title: 'Horizontal line' },
  { tool: 'trendline', label: '╱', title: 'Trend line' }
]

export function DrawingToolbar(): JSX.Element {
  const tool = useDrawingStore((s) => s.tool)
  const setTool = useDrawingStore((s) => s.setTool)
  const selectedId = useDrawingStore((s) => s.selectedId)
  const deleteSelected = useDrawingStore((s) => s.deleteSelected)

  return (
    <div className="flex items-center gap-0.5 rounded bg-gray-800/60 p-0.5">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          title={t.title}
          onClick={() => setTool(t.tool)}
          className={`h-6 w-6 rounded text-sm leading-none ${
            tool === t.tool
              ? 'bg-blue-600 text-white'
              : 'text-gray-400 hover:bg-gray-700 hover:text-gray-200'
          }`}
        >
          {t.label}
        </button>
      ))}
      <button
        title="Delete selected (Del)"
        onClick={deleteSelected}
        disabled={!selectedId}
        className="h-6 w-6 rounded text-sm leading-none text-gray-400 hover:bg-gray-700 hover:text-bear disabled:opacity-30"
      >
        🗑
      </button>
    </div>
  )
}
