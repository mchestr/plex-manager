"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

import { connectChatGPT, disconnectChatGPT } from "@/actions/admin/chatgpt-connection"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

interface Props {
  hasRegistration: boolean
  connected: boolean
  email: string | null
  loopback: boolean
  result?: string
}

export function ChatGPTConnection({ connected, hasRegistration, email, loopback, result }: Props) {
  const [pending, start] = useTransition()
  const toast = useToast()
  const router = useRouter()
  const connect = () =>
    start(async () => {
      const response = await connectChatGPT({})
      if (response.success) window.location.assign(response.data.url)
      else toast.showError(response.error)
    })
  const disconnect = () =>
    start(async () => {
      const response = await disconnectChatGPT({})
      if (!response.success) return toast.showError(response.error)
      if (response.data.revoked) toast.showSuccess("ChatGPT disconnected")
      else toast.showError("Disconnected locally. Remove Plex Manager in ChatGPT settings to finish revoking access.")
      router.replace("/admin/ai/settings")
      router.refresh()
    })

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">ChatGPT plan</CardTitle>
        <CardDescription>
          {connected ? `Connected${email ? ` as ${email}` : ""}. ` : ""}
          Choose OpenAI (ChatGPT plan) for each AI feature you want to run on this account’s allowance.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {result === "failed" && (
          <p role="alert">Sign-in did not complete. Try again and grant access to your ChatGPT plan.</p>
        )}
        {loopback && !connected && (
          <p className="text-ui text-muted-foreground">
            Before signing in, forward port 1455 on the computer running your browser to Plex Manager’s web port. OpenAI
            returns you to that local port after sign-in.
          </p>
        )}
        {hasRegistration && (
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={disconnect} disabled={pending}>
              Disconnect ChatGPT
            </Button>
            <a className="underline" href="https://chatgpt.com/settings/usage">
              Manage usage in ChatGPT
            </a>
          </div>
        )}
        {!connected && (
          <Button onClick={connect} disabled={pending} data-oai-siwc-button data-testid="connect-chatgpt">
            Continue with ChatGPT
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
