import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { connectChatGPT, disconnectChatGPT } from "@/actions/admin/chatgpt-connection"
import { ChatGPTConnection } from "@/components/admin/settings/chatgpt-connection"

const mockRouter = { replace: jest.fn(), refresh: jest.fn() }
const mockToast = { showError: jest.fn(), showSuccess: jest.fn() }
jest.mock("next/navigation", () => ({ useRouter: () => mockRouter }))
jest.mock("@/components/ui/toast", () => ({ useToast: () => mockToast }))
jest.mock("@/actions/admin/chatgpt-connection", () => ({ connectChatGPT: jest.fn(), disconnectChatGPT: jest.fn() }))
const callback = { redirectUri: "https://plex.example/api/openai/callback", error: null }
const connected = { connected: true, email: "admin@example.org", callback, hasRegistration: true }

beforeEach(() => jest.clearAllMocks())

afterEach(() => jest.restoreAllMocks())

it("shows the public callback and explains missing hosted registration inline", () => {
  render(<ChatGPTConnection connected={false} email={null} hasRegistration={false} callback={{ ...callback, error: "Set OPENAI_OAUTH_CLIENT_ID" }} />)
  expect(screen.getByText(callback.redirectUri)).toBeVisible()
  expect(screen.getByText("Set OPENAI_OAUTH_CLIENT_ID")).toBeVisible()
  expect(screen.getByRole("button", { name: /Continue with ChatGPT/ })).toBeDisabled()
})

it("opens authorization separately and refreshes the editor when the admin returns", async () => {
  const tab = { opener: window, location: { replace: jest.fn() } }
  jest.spyOn(window, "open").mockReturnValue(tab as unknown as Window)
  jest.mocked(connectChatGPT).mockResolvedValue({ success: true, data: { url: "https://auth.openai.com/authorize" } })
  render(<ChatGPTConnection connected={false} email={null} callback={callback} hasRegistration={false} />)
  await userEvent.click(screen.getByRole("button", { name: /Continue with ChatGPT/ }))
  await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("https://auth.openai.com/authorize"))
  expect(tab.opener).toBeNull()
  window.dispatchEvent(new Event("focus"))
  expect(mockRouter.refresh).toHaveBeenCalled()
})

it("closes the sign-in tab and reports when sign-in cannot start", async () => {
  const tab = { close: jest.fn() }
  jest.spyOn(window, "open").mockReturnValue(tab as unknown as Window)
  jest.mocked(connectChatGPT).mockResolvedValue({ success: false, code: "VALIDATION", error: "Configure encryption" })
  render(<ChatGPTConnection connected={false} email={null} callback={callback} hasRegistration={false} />)
  await userEvent.click(screen.getByRole("button", { name: /Continue with ChatGPT/ }))
  await waitFor(() => expect(mockToast.showError).toHaveBeenCalledWith("Configure encryption"))
  expect(tab.close).toHaveBeenCalled()
})

it.each([true, false])("refreshes the connected account display after disconnect with revoked=%s", async (revoked) => {
  jest.mocked(disconnectChatGPT).mockResolvedValue({ success: true, data: { revoked } })
  render(<ChatGPTConnection {...connected} />)
  expect(screen.getByText(/Connected as admin@example.org/)).toBeVisible()
  expect(screen.getByRole("link", { name: "Manage usage in ChatGPT" })).toHaveAttribute("href", "https://chatgpt.com/settings/usage")
  await userEvent.click(screen.getByRole("button", { name: "Disconnect ChatGPT" }))
  await waitFor(() => expect(mockRouter.refresh).toHaveBeenCalled())
  if (revoked) expect(mockToast.showSuccess).toHaveBeenCalledWith("ChatGPT disconnected")
  else expect(mockToast.showError).toHaveBeenCalledWith(expect.stringMatching(/finish revoking access/))
})

it("keeps the connected account visible when disconnect fails", async () => {
  jest.mocked(disconnectChatGPT).mockResolvedValue({ success: false, code: "INTERNAL", error: "Try again" })
  render(<ChatGPTConnection {...connected} />)
  await userEvent.click(screen.getByRole("button", { name: "Disconnect ChatGPT" }))
  await waitFor(() => expect(mockToast.showError).toHaveBeenCalledWith("Try again"))
  expect(mockRouter.refresh).not.toHaveBeenCalled()
})
