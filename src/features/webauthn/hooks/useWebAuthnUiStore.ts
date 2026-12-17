import { create } from "zustand"

import { toError } from "@src/utils/errors"
import { logger } from "@src/utils/logger"
import { useWebAuthnStore } from "./useWebAuthnStore"

type State = {
  isOpen: boolean
  isCreating: boolean
  isSigningIn: boolean
  error: string | null
}

type Actions = {
  open: () => void
  close: () => void
  createNew: (passkeyName: string) => Promise<void>
  signIn: () => Promise<void>
  clearError: () => void
}

let signInController: AbortController | undefined

export const useWebAuthnUIStore = create<State & Actions>()((set) => ({
  isOpen: false,
  isCreating: false,
  isSigningIn: false,
  error: null,

  open: () => set({ isOpen: true, error: null }),
  close: () => {
    signInController?.abort()
    signInController = undefined
    set({ isOpen: false, isSigningIn: false, error: null })
  },
  clearError: () => set({ error: null }),

  createNew: async (passkeyName) => {
    set({ isCreating: true, error: null })
    try {
      await useWebAuthnStore.getState().createNew(passkeyName)
      set({ isOpen: false })
    } catch (error) {
      logger.error(error)
      set({ error: toError(error).message })
    } finally {
      set({ isCreating: false })
    }
  },

  signIn: async () => {
    if (signInController != null) {
      return
    }

    const controller = new AbortController()
    signInController = controller
    set({ isSigningIn: true, error: null })
    try {
      await useWebAuthnStore.getState().signIn(controller.signal)
      if (!controller.signal.aborted) {
        set({ isOpen: false })
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        logger.error(error)
        set({ error: toError(error).message })
      }
    } finally {
      if (signInController === controller) {
        signInController = undefined
        set({ isSigningIn: false })
      }
    }
  },
}))
