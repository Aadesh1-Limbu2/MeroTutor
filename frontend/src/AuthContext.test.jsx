import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "./AuthContext.jsx";
import { api } from "./api.js";

vi.mock("./api.js", () => ({ api: vi.fn() }));
const fail = (status, message = "x") => Object.assign(new Error(message), { status });
const USER = { id: 1, name: "Ann", email: "ann@x.com", role: "student" };

function Probe() {
  const a = useAuth();
  return (
    <div>
      <p data-testid="state">{a.loading ? "loading" : a.user ? `user:${a.user.name}` : "anon"}</p>
      <p data-testid="error">{a.authError}</p>
      <p data-testid="token">{a.token || "none"}</p>
      <button onClick={() => a.signIn("ann@x.com", "secret12")}>signin</button>
      <button onClick={() => a.signUp("Ann", "ann@x.com", "secret12")}>signup</button>
      <button onClick={a.retry}>retry</button>
      <button onClick={() => a.replaceToken("fresh")}>replace</button>
      <button onClick={a.signOut}>signout</button>
    </div>
  );
}
const setup = () => render(<AuthProvider><Probe /></AuthProvider>);

describe("AuthContext cookie session", () => {
  beforeEach(() => {
    api.mockReset();
    localStorage.clear();
  });

  it("loads the user once when a session cookie is valid and never stores JWT in localStorage", async () => {
    localStorage.setItem("mt_token", "legacy-jwt");
    api.mockResolvedValue(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith("/me");
    expect(localStorage.getItem("mt_token")).toBeNull();
    expect(screen.getByTestId("token")).toHaveTextContent("cookie");
  });

  it.each([401, 403, 404])("treats %i from /me as signed out without setting authError", async (status) => {
    api.mockRejectedValue(fail(status));
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("anon"));
    expect(screen.getByTestId("error")).toBeEmptyDOMElement();
    expect(screen.getByTestId("token")).toHaveTextContent("none");
  });

  it.each([[0, "network error"], [500, "server error"], [502, "bad gateway"]])("keeps authError on %i (%s) so the user can retry", async (status) => {
    api.mockRejectedValue(fail(status, "server down"));
    setup();
    await waitFor(() => expect(screen.getByTestId("error")).toHaveTextContent("server down"));
    expect(screen.getByTestId("state")).toHaveTextContent("anon");
  });

  it("recovers with retry once the server is back", async () => {
    api.mockRejectedValueOnce(fail(0, "offline")).mockResolvedValueOnce(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("error")).toHaveTextContent("offline"));
    await userEvent.click(screen.getByText("retry"));
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    expect(screen.getByTestId("error")).toBeEmptyDOMElement();
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("does not call /me again right after signIn or signUp and never writes localStorage", async () => {
    api.mockRejectedValueOnce(fail(401)).mockResolvedValue({ user: USER });
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("anon"));
    await userEvent.click(screen.getByText("signin"));
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    await userEvent.click(screen.getByText("signup"));
    await waitFor(() => expect(screen.getByTestId("token")).toHaveTextContent("cookie"));
    expect(api.mock.calls.map((c) => c[0])).toEqual(["/me", "/auth/signin", "/auth/signup"]);
    expect(localStorage.getItem("mt_token")).toBeNull();
  });

  it("signs out via /auth/signout", async () => {
    api.mockResolvedValueOnce(USER).mockResolvedValueOnce({ ok: true });
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    await userEvent.click(screen.getByText("signout"));
    expect(screen.getByTestId("state")).toHaveTextContent("anon");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(api).toHaveBeenCalledWith("/auth/signout", { method: "POST" });
  });
});
