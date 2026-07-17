import { create } from 'zustand'
import type { ProviderStatus } from '@shared/ipc'
import type { OandaEnvironment } from '@shared/types'

interface ProviderState {
  status: ProviderStatus | null
  refresh: () => Promise<void>
  saveToken: (token: string) => Promise<void>
  setEnvironment: (env: OandaEnvironment) => Promise<void>
}

export const useProviderStore = create<ProviderState>((set) => ({
  status: null,

  refresh: async () => {
    const status = await window.api.getProviderStatus()
    set({ status })
  },

  saveToken: async (token) => {
    await window.api.setOandaToken(token)
    const status = await window.api.getProviderStatus()
    set({ status })
  },

  setEnvironment: async (env) => {
    await window.api.setOandaEnvironment(env)
    const status = await window.api.getProviderStatus()
    set({ status })
  }
}))
