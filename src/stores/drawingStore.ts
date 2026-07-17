import { create } from 'zustand'
import type { Tool } from '@/charts/drawings/types'
import type { DrawingManager } from '@/charts/drawings/DrawingManager'

interface DrawingState {
  tool: Tool
  selectedId: string | null
  count: number
  manager: DrawingManager | null
  setTool: (tool: Tool) => void
  setSelectedId: (id: string | null) => void
  setCount: (n: number) => void
  setManager: (m: DrawingManager | null) => void
  deleteSelected: () => void
}

export const useDrawingStore = create<DrawingState>((set, get) => ({
  tool: 'cursor',
  selectedId: null,
  count: 0,
  manager: null,
  setTool: (tool) => set({ tool }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setCount: (count) => set({ count }),
  setManager: (manager) => set({ manager }),
  deleteSelected: () => get().manager?.deleteSelected()
}))
