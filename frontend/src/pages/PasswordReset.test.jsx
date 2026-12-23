import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ForgotPassword from "./ForgotPassword.jsx";
import ResetPassword from "./ResetPassword.jsx";
import { api } from "../api.js";

vi.mock("../api.js", () => ({ api: vi.fn() }));

describe("ForgotPassword & ResetPassword pages", () => {
  beforeEach(() => { api.mockReset(); });

  it("submits forgot-password and displays generic confirmation message", async () => {
    api.mockResolvedValue({ message: "If an account with that email exists, a password reset link has been sent." });
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/forgot-password"]}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Routes>
      </MemoryRouter>,
    );

    await userEvent.type(screen.getByPlaceholderText("you@example.com"), "alice@s.com");
    await userEvent.click(screen.getByRole("button", { name: "Send Reset Link" }));

    await waitFor(() => expect(api).toHaveBeenCalledWith("/auth/forgot-password", { method: "POST", body: { email: "alice@s.com" } }));
    expect(await screen.findByText(/If an account with that email exists/i)).toBeInTheDocument();
  });

  it("shows invalid link state when token is missing", () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/reset-password"]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Invalid reset link")).toBeInTheDocument();
  });

  it("validates password mismatch and submits valid reset-password request", async () => {
    api.mockResolvedValue({ message: "Your password has been reset. You can now sign in with your new password." });
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={["/reset-password?token=abc123"]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      </MemoryRouter>,
    );

    const inputs = document.querySelectorAll("input[type='password']");
    await userEvent.type(inputs[0], "StrongPass12");
    await userEvent.type(inputs[1], "DifferentPass12");
    await userEvent.click(screen.getByRole("button", { name: "Reset Password" }));
    expect(await screen.findByText("The passwords do not match.")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();

    await userEvent.clear(inputs[1]);
    await userEvent.type(inputs[1], "StrongPass12");
    await userEvent.click(screen.getByRole("button", { name: "Reset Password" }));

    await waitFor(() => expect(api).toHaveBeenCalledWith("/auth/reset-password", {
      method: "POST",
      body: { token: "abc123", newPassword: "StrongPass12" },
    }));
    expect(await screen.findByText(/Your password has been reset/i)).toBeInTheDocument();
  });
});
