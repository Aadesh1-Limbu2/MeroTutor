import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Profile from "./Profile.jsx";
import { api } from "../api.js";

const mockAuth = {
  token: "cookie",
  user: { id: 1, name: "Alice", email: "alice@s.com", role: "student", phone: "", city: "", bio: "" },
  setUser: vi.fn(),
  loading: false,
  authError: "",
  retry: vi.fn(),
};

vi.mock("../AuthContext.jsx", () => ({ useAuth: () => mockAuth }));
vi.mock("../api.js", () => ({ api: vi.fn(), apiUpload: vi.fn(), apiUrl: (p) => p || "" }));

const BOOKINGS = {
  isTeacher: false,
  sent: [
    {
      id: 10,
      subject: "Mathematics",
      mode: "online",
      preferredDays: ["Mon"],
      preferredTime: "5 PM",
      message: "Need help",
      status: "pending",
      createdAt: "2026-12-21T10:00:00.000Z",
      teacher: { id: 2, fullName: "Bob Teacher", listed: true },
    },
    {
      id: 11,
      subject: "Physics",
      mode: "offline",
      preferredDays: ["Wed"],
      preferredTime: "6 PM",
      message: "",
      status: "accepted",
      createdAt: "2026-12-20T10:00:00.000Z",
      teacher: { id: 3, fullName: "Erin Tutor", listed: true, email: "erin@t.com", phone: "9800000000" },
    },
  ],
  received: [],
};

describe("Profile booking workflow", () => {
  beforeEach(() => {
    api.mockReset();
    api.mockImplementation((path) => {
      if (path === "/teachers/mine") return Promise.resolve(null);
      if (path === "/bookings/mine") return Promise.resolve(BOOKINGS);
      if (path.startsWith("/bookings/")) return Promise.resolve({ id: 10, status: "cancelled", message: "Booking cancelled." });
      return Promise.resolve({});
    });
  });

  it("shows booking updates, filters history by status, and confirms before cancelling", async () => {
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Profile /></MemoryRouter>);

    expect(await screen.findByText(/Booking updates:/i)).toBeInTheDocument();
    expect(screen.getByText(/Physics with Erin Tutor was accepted/i)).toBeInTheDocument();

    // Filter history to Accepted only
    await userEvent.click(screen.getByRole("tab", { name: /Accepted \(1\)/i }));
    expect(screen.getByText(/Accepted\. Contact your tutor: erin@t\.com/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel request" })).not.toBeInTheDocument();

    // Switch back to All and click Cancel request -> confirmation dialog appears first
    await userEvent.click(screen.getByRole("tab", { name: /All \(2\)/i }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith("/bookings/10", expect.anything());

    // Confirm cancellation
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel request" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("/bookings/10", { method: "PATCH", token: "cookie", body: { action: "cancel" } }));
    expect(await screen.findByText("Booking cancelled.")).toBeInTheDocument();
  });

  it("shows remove photo confirmation when user has an avatarUrl", async () => {
    mockAuth.user = { ...mockAuth.user, avatarUrl: "/api/me/avatar?v=test.png" };
    api.mockImplementation((path, opts) => {
      if (path === "/teachers/mine") return Promise.resolve(null);
      if (path === "/bookings/mine") return Promise.resolve(BOOKINGS);
      if (path === "/me/avatar" && opts?.method === "DELETE") {
        return Promise.resolve({ avatarUrl: null, user: { ...mockAuth.user, avatarUrl: null } });
      }
      return Promise.resolve({});
    });

    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Profile /></MemoryRouter>);
    await userEvent.click(await screen.findByRole("button", { name: "Remove photo" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Yes, remove photo" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("/me/avatar", { method: "DELETE", token: "cookie" }));
    expect(await screen.findByText("Profile photo removed.")).toBeInTheDocument();
  });
});
