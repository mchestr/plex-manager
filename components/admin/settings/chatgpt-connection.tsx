"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { connectChatGPT, disconnectChatGPT } from "@/actions/admin/chatgpt-connection"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/toast"

interface Props {
  hasRegistration: boolean
  connected: boolean
  email: string | null
  callback: { redirectUri: string | null; error: string | null }
}

export function ChatGPTConnection({ connected, hasRegistration, email, callback }: Props) {
  const [pending, start] = useTransition()
  const [startedSignIn, setStartedSignIn] = useState(false)
  const toast = useToast()
  const router = useRouter()

  // Keep the draft provider and any edits on the other tabs while the admin authorizes.
  useEffect(() => {
    if (!startedSignIn || connected) return
    const refresh = () => router.refresh()
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [startedSignIn, connected, router])

  const connect = () => {
    const tab = window.open("", "_blank")
    if (!tab) return toast.showError("Allow a new tab to sign in with ChatGPT.")
    tab.opener = null
    start(async () => {
      try {
        const response = await connectChatGPT({})
        if (response.success) {
          setStartedSignIn(true)
          tab.location.replace(response.data.url)
        } else {
          tab.close()
          toast.showError(response.error)
        }
      } catch {
        tab.close()
        toast.showError("Could not start ChatGPT sign-in. Try again.")
      }
    })
  }
  const disconnect = () =>
    start(async () => {
      const response = await disconnectChatGPT({})
      if (!response.success) return toast.showError(response.error)
      setStartedSignIn(false)
      if (response.data.revoked) toast.showSuccess("ChatGPT disconnected")
      else toast.showError("Disconnected locally. Remove Plex Manager in ChatGPT settings to finish revoking access.")
      router.refresh()
    })

  return (
    <div className="space-y-2 md:col-span-2">
      {connected && <p className="text-ui">{email ? `Connected as ${email}.` : "ChatGPT connected."}</p>}
      {!connected && (
        <>
          {callback.redirectUri && <p className="text-ui">Callback URL <code className="break-all">{callback.redirectUri}</code></p>}
          {callback.error && <p className="text-ui">{callback.error}</p>}
          <Button type="button" onClick={connect} disabled={pending || Boolean(callback.error)} data-oai-siwc-button data-testid="connect-chatgpt">
            Continue with ChatGPT<span className="sr-only"> (opens a new tab)</span>
          </Button>
        </>
      )}
      {hasRegistration && (
        <div className="flex items-center gap-4">
          <Button type="button" variant="secondary" onClick={disconnect} disabled={pending}>Disconnect ChatGPT</Button>
          <a className="underline" href="https://chatgpt.com/settings/usage">Manage usage in ChatGPT</a>
        </div>
      )}
    </div>
  )
}
