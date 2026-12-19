import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TeacherForm from "./TeacherForm.jsx";

const base = { fullName: "Bob", email: "bob@t.com" };
const addCourse = async (text) => {
  await userEvent.type(screen.getByPlaceholderText(/type a course|add another/i), `${text}{Enter}`);
};

describe("TeacherForm", () => {
  it("asks for at least one course and does not submit without it", async () => {
    const onSubmit = vi.fn();
    render(<TeacherForm initial={base} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: /submit application/i }));
    expect(await screen.findByText(/add at least one course/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the city field only for offline or both", async () => {
    render(<TeacherForm initial={base} onSubmit={vi.fn()} />);
    expect(screen.queryByText(/city or area for offline/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText("Offline"));
    expect(screen.getByText(/city or area for offline/i)).toBeInTheDocument();
    await userEvent.click(screen.getByText("Online"));
    expect(screen.queryByText(/city or area for offline/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText("Both"));
    expect(screen.getByText(/city or area for offline/i)).toBeInTheDocument();
  });

  it("turns typed courses into tags, ignores duplicates, and submits them with the selected days", async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<TeacherForm initial={base} onSubmit={onSubmit} />);
    await addCourse("Math");
    await addCourse("math");
    await addCourse("Physics");
    await userEvent.click(screen.getByRole("button", { name: "Mon" }));
    await userEvent.click(screen.getByRole("button", { name: /submit application/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload.courses).toEqual(["Math", "Physics"]);
    expect(payload.availability).toEqual(["Mon"]);
    expect(payload.mode).toBe("online");
  });

  it("protects against double submit (button disabled while saving, one call only)", async () => {
    let finish;
    const onSubmit = vi.fn(() => new Promise((r) => { finish = r; }));
    render(<TeacherForm initial={{ ...base, courses: ["Math"] }} onSubmit={onSubmit} />);
    const btn = screen.getByRole("button", { name: /submit application/i });
    await userEvent.dblClick(btn);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: /submit application/i })).toBeEnabled());
  });

  it("shows the server error and lets the user try again", async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error("You already applied.")).mockResolvedValueOnce();
    render(<TeacherForm initial={{ ...base, courses: ["Math"] }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: /submit application/i }));
    expect(await screen.findByText("You already applied.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /submit application/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
  });

  it("warns that identity changes need admin review when editing an approved profile", () => {
    const { rerender } = render(<TeacherForm initial={{ ...base, courses: ["Math"] }} onSubmit={vi.fn()} />);
    expect(screen.queryByText(/sends your profile back to an admin/i)).not.toBeInTheDocument();
    rerender(<TeacherForm initial={{ ...base, courses: ["Math"] }} onSubmit={vi.fn()} reviewNotice />);
    expect(screen.getByText(/sends your profile back to an admin/i)).toBeInTheDocument();
  });

  it("offers Cancel when editing", async () => {
    const onCancel = vi.fn();
    render(<TeacherForm initial={{ ...base, courses: ["Math"] }} onSubmit={vi.fn()} onCancel={onCancel} submitLabel="Save changes" />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
