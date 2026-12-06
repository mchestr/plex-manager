import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { connectChatGPT, disconnectChatGPT } from "@/actions/admin/chatgpt-connection"
import { ChatGPTConnection } from "@/components/admin/settings/chatgpt-connection"

const mockRouter = { replace: jest.fn(), refresh: jest.fn() }
const mockToast = { showError: jest.fn(), showSuccess: jest.fn() }
jest.mock("next/navigation", () => ({ useRouter: () => mockRouter }))
jest.mock("@/components/ui/toast", () => ({ useToast: () => mockToast }))
jest.mock("@/actions/admin/chatgpt-connection", () => ({ connectChatGPT: jest.fn(), disconnectChatGPT: jest.fn() }))
const connected = { connected: true, email: "admin@example.org", loopback: false, hasRegistration: true }

beforeEach(() => jest.clearAllMocks())

it("shows the local port setup and reports when sign-in cannot start", async () => {
  jest.mocked(connectChatGPT).mockResolvedValue({ success: false, code: "VALIDATION", error: "Configure encryption" })
  render(<ChatGPTConnection connected={false} email={null} loopback hasRegistration={false} result="failed" />)
  expect(screen.getByRole("alert")).toHaveTextContent("Sign-in did not complete")
  expect(screen.getByText(/forward port 1455/)).toBeVisible()
  await userEvent.click(screen.getByRole("button", { name: "Continue with ChatGPT" }))
  await waitFor(() => expect(mockToast.showError).toHaveBeenCalledWith("Configure encryption"))
})

it.each([true, false])("refreshes the connected account display after disconnect with revoked=%s", async (revoked) => {
  jest.mocked(disconnectChatGPT).mockResolvedValue({ success: true, data: { revoked } })
  render(<ChatGPTConnection {...connected} />)
  expect(screen.getByText(/Connected as admin@example.org/)).toBeVisible()
  expect(screen.getByRole("link", { name: "Manage usage in ChatGPT" })).toHaveAttribute("href", "https://chatgpt.com/settings/usage")
  await userEvent.click(screen.getByRole("button", { name: "Disconnect ChatGPT" }))
  await waitFor(() => expect(mockRouter.refresh).toHaveBeenCalled())
  expect(mockRouter.replace).toHaveBeenCalledWith("/admin/ai/settings")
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
