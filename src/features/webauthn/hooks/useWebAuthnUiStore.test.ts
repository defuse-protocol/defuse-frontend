import { afterEach, describe, expect, it, vi } from "vitest"
import { useWebAuthnStore } from "./useWebAuthnStore"
import { useWebAuthnUIStore } from "./useWebAuthnUiStore"

const assertion = {
  type: "public-key",
  rawId: Uint8Array.of(1).buffer,
} as PublicKeyCredential

afterEach(() => {
  useWebAuthnUIStore.getState().close()
  useWebAuthnStore.getState().signOut()
  vi.unstubAllGlobals()
})

describe("closing the passkey sign-in dialog", () => {
  it("allows a new attempt and skips fallback when the canceled prompt rejects", async () => {
    const firstPrompt = Promise.withResolvers<Credential>()
    const secondPrompt = Promise.withResolvers<Credential>()
    const get = vi
      .fn<CredentialsContainer["get"]>()
      .mockReturnValueOnce(firstPrompt.promise)
      .mockReturnValueOnce(secondPrompt.promise)
    vi.stubGlobal("navigator", { credentials: { get } })
    vi.stubGlobal("window", {
      location: new URL("https://near-intents.org"),
    })
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      Response.json({
        public_key: "p256:test",
        hostname: "near-intents.org",
      })
    )
    vi.stubGlobal("fetch", fetch)
    const { open, close, signIn } = useWebAuthnUIStore.getState()

    open()
    const firstAttempt = signIn()
    close()
    expect(get.mock.calls[0]?.[0]?.signal?.aborted).toBe(true)

    open()
    const secondAttempt = signIn()
    firstPrompt.reject(new DOMException("Prompt dismissed", "NotAllowedError"))
    await firstAttempt

    expect(get.mock.calls.map(([options]) => options?.publicKey?.rpId)).toEqual(
      ["near-intents.org", "near-intents.org"]
    )
    expect(useWebAuthnUIStore.getState()).toMatchObject({
      isOpen: true,
      isSigningIn: true,
      error: null,
    })
    expect(fetch).not.toHaveBeenCalled()

    secondPrompt.resolve(assertion)
    await secondAttempt
    expect(useWebAuthnUIStore.getState().isOpen).toBe(false)
    expect(useWebAuthnStore.getState().credential?.publicKey).toBe("p256:test")
  })

  it("cancels the credential lookup and ignores a late response", async () => {
    const get = vi
      .fn<CredentialsContainer["get"]>()
      .mockResolvedValue(assertion)
    vi.stubGlobal("navigator", { credentials: { get } })
    const lookup = Promise.withResolvers<Response>()
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockReturnValue(lookup.promise)
    vi.stubGlobal("fetch", fetch)
    const { open, close, signIn } = useWebAuthnUIStore.getState()

    open()
    const attempt = signIn()
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    close()
    expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
    open()

    lookup.resolve(Response.json({ public_key: "p256:stale" }))
    await attempt

    expect(useWebAuthnStore.getState().credential).toBeUndefined()
    expect(useWebAuthnUIStore.getState()).toMatchObject({
      isOpen: true,
      isSigningIn: false,
      error: null,
    })
  })
})
