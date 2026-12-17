import type { walletMessage } from "@defuse-protocol/internal-utils"
import { base58, base64urlnopad, hex } from "@scure/base"
import { describe, expect, it } from "vitest"
import { formatSignedIntent } from "./formatters"

const DER_SIGNATURE =
  "304402200b858e8d13abdf3ed76bf3cf952d334010ed758e215d1db07d3a33e637d6caf1022051571f169a8ee96d083be9d13a12cf81923d6f3df87023ee5f3aa84f807af84a"
const RAW_SIGNATURE =
  "0b858e8d13abdf3ed76bf3cf952d334010ed758e215d1db07d3a33e637d6caf151571f169a8ee96d083be9d13a12cf81923d6f3df87023ee5f3aa84f807af84a"

describe("formatSignedIntent()", () => {
  it("formats a WEBAUTHN P-256 signature with exact signature bytes", () => {
    const publicKey = new Uint8Array(64).fill(7)
    const credential = `p256:${base58.encode(publicKey)}`

    const clientDataJSON = '{"type":"webauthn.get","challenge":"dGVzdA"}'
    const authenticatorData = new Uint8Array(37).fill(1)

    const signature = {
      type: "WEBAUTHN",
      signatureData: {
        signature: hex.decode(DER_SIGNATURE).buffer as ArrayBuffer,
        clientDataJSON: new TextEncoder().encode(clientDataJSON)
          .buffer as ArrayBuffer,
        authenticatorData: authenticatorData.buffer as ArrayBuffer,
        userHandle: null,
      },
      signedData: {
        challenge: new Uint8Array(32),
        payload: '{"signer_id":"0xtest"}',
        parsedPayload: {
          deadline: "2024-01-01T12:00:00.000Z",
          nonce: "dGVzdA==",
          signer_id: "0xtest",
          verifying_contract: "intents.near",
        },
      },
    } satisfies walletMessage.WalletSignatureResult

    const result = formatSignedIntent(signature, {
      credential,
      credentialType: "webauthn",
    })

    expect(result).toEqual({
      standard: "webauthn",
      payload: '{"signer_id":"0xtest"}',
      public_key: credential,
      signature: `p256:${base58.encode(hex.decode(RAW_SIGNATURE))}`,
      client_data_json: clientDataJSON,
      authenticator_data: base64urlnopad.encode(authenticatorData),
    })
  })
})
