import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import RequireAuth from "./RequireAuth.jsx";
import { useAuth } from "../AuthContext.jsx";

vi.mock("../AuthContext.jsx", () => ({ useAuth: vi.fn() }));
const show = (auth) => {
  useAuth.mockReturnValue({ retry: vi.fn(), ...auth });
  return render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RequireAuth from="/profile" title="Your profile" message="Sign in to continue."><p>secret content</p></RequireAuth></MemoryRouter>);
};

describe("RequireAuth", () => {
  it("shows loading", () => {
    show({ loading: true });
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
  it("shows the content for a signed-in user", () => {
    show({ user: { id: 1 }, token: "t" });
    expect(screen.getByText("secret content")).toBeInTheDocument();
  });
  it("asks anonymous visitors to sign in (not an error)", () => {
    show({ user: null, token: null });
    expect(screen.getByText("Sign in to continue.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
    expect(screen.queryByText("secret content")).not.toBeInTheDocument();
  });
  it("shows a retry button, NOT a sign-in prompt, when the server is unreachable but a token exists", async () => {
    const retry = vi.fn();
    show({ user: null, token: "t", authError: "Cannot reach the server.", retry });
    expect(screen.getByText("Cannot reach the server.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(retry).toHaveBeenCalled();
  });
});
