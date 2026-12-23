import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Tutors from "./Tutors.jsx";
import { api } from "../api.js";

vi.mock("../api.js", () => ({ api: vi.fn(), apiUrl: (p) => p || "" }));
const tutor = (id, name) => ({ id, fullName: name, courses: ["Math"], mode: "both", city: "Dharan", qualification: "BSc", experience: 2, rate: 400, availability: ["Mon"] });
const pageOf = (items, extra = {}) => ({ items, total: items.length, page: 1, limit: 12, totalPages: 1, ...extra });
const last = () => api.mock.calls.at(-1)[0];
const renderAt = (url) => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[url]}><Tutors /></MemoryRouter>);

describe("Find Tutors page", () => {
  beforeEach(() => { api.mockReset(); });

  it("reads the subject from the URL (home page chips) and asks for page 1", async () => {
    api.mockResolvedValue(pageOf([tutor(1, "Anita")]));
    renderAt("/tutors?subject=Mathematics");
    expect(await screen.findByText("Anita")).toBeInTheDocument();
    expect(last()).toContain("subject=Mathematics");
    expect(last()).toContain("page=1");
    expect(last()).toContain("limit=12");
    expect(screen.getByPlaceholderText("e.g. Mathematics")).toHaveValue("Mathematics");
    expect(screen.getByText("1 tutor found")).toBeInTheDocument();
  });

  it("pages through results with Previous / Next and shows the total", async () => {
    api.mockImplementation((path) => {
      const page = Number(new URLSearchParams(path.split("?")[1]).get("page"));
      return Promise.resolve({ items: [tutor(page, `Tutor ${page}`)], total: 25, page, limit: 12, totalPages: 3 });
    });
    renderAt("/tutors");
    expect(await screen.findByText("Tutor 1")).toBeInTheDocument();
    expect(screen.getByText("25 tutors found")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Tutor 2")).toBeInTheDocument();
    expect(last()).toContain("page=2");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Tutor 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("goes back to page 1 when a filter changes", async () => {
    api.mockResolvedValue(pageOf([tutor(5, "Eve")], { total: 30, page: 2, totalPages: 3 }));
    renderAt("/tutors?page=2");
    await screen.findByText("Eve");
    expect(last()).toContain("page=2");
    await userEvent.type(screen.getByPlaceholderText("e.g. Birtamode"), "Dh");
    await waitFor(() => expect(last()).toContain("city=Dh"));
    expect(last()).toContain("page=1");
  });

  it("shows an empty state with a way to clear filters", async () => {
    api.mockResolvedValue(pageOf([], { total: 0 }));
    renderAt("/tutors?city=Nowhere");
    expect(await screen.findByText("No tutors match yet")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    await waitFor(() => expect(last()).not.toContain("city="));
  });

  it("shows the error instead of an empty list when the server fails", async () => {
    api.mockRejectedValue(new Error("Cannot reach the server."));
    renderAt("/tutors");
    expect(await screen.findByText("Cannot reach the server.")).toBeInTheDocument();
    expect(screen.queryByText("No tutors match yet")).not.toBeInTheDocument();
  });
});
