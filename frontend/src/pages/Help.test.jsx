import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Help from "./Help.jsx";
import { api } from "../api.js";

vi.mock("../api.js", () => ({ api: vi.fn() }));
vi.mock("../AuthContext.jsx", () => ({ useAuth: () => ({ user: null }) }));
const fill = async () => {
  await userEvent.type(screen.getByRole("textbox", { name: /email/i }), "me@x.com");
  await userEvent.type(screen.getByRole("textbox", { name: /message/i }), "Please help");
};

describe("Help page", () => {
  beforeEach(() => { api.mockReset(); });

  it("sends once even when the button is double-clicked, and shows the result", async () => {
    let finish;
    api.mockImplementation(() => new Promise((r) => { finish = r; }));
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Help /></MemoryRouter>);
    await fill();
    await userEvent.dblClick(screen.getByRole("button", { name: "Send message" }));
    expect(api).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();
    finish({ message: "Message sent." });
    expect(await screen.findByText("Message sent.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
    expect(screen.getByRole("textbox", { name: /message/i })).toHaveValue("");
  });

  it("shows errors with the error style", async () => {
    api.mockRejectedValue(new Error("Too many attempts."));
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Help /></MemoryRouter>);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
    const alert = await screen.findByText("Too many attempts.");
    expect(alert).toHaveClass("alert", "error");
  });

  it("explains that applications can be edited from the profile (no need to message support)", () => {
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Help /></MemoryRouter>);
    expect(screen.getByText(/How do I edit my teacher application\?/)).toBeInTheDocument();
    expect(screen.queryByText(/I forgot something in my application/)).not.toBeInTheDocument();
  });
});
