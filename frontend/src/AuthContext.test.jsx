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
      <button onClick={() => a.signIn("ann@x.com", "secret1")}>signin</button>
      <button onClick={() => a.signUp("Ann", "ann@x.com", "secret1")}>signup</button>
      <button onClick={a.retry}>retry</button>
      <button onClick={() => a.replaceToken("fresh")}>replace</button>
      <button onClick={a.signOut}>signout</button>
    </div>
  );
}
const setup = () => render(<AuthProvider><Probe /></AuthProvider>);

describe("AuthContext token persistence", () => {
  beforeEach(() => { api.mockReset(); });

  it("loads the user once when a saved token is valid", async () => {
    localStorage.setItem("mt_token", "tok");
    api.mockResolvedValue(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith("/me", { token: "tok" });
  });

  it.each([401, 403, 404])("clears the saved token when /me answers %i", async (status) => {
    localStorage.setItem("mt_token", "bad");
    api.mockRejectedValue(fail(status));
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("anon"));
    expect(localStorage.getItem("mt_token")).toBeNull();
    expect(screen.getByTestId("token")).toHaveTextContent("none");
  });

  it.each([[0, "network error"], [500, "server error"], [502, "bad gateway"]])("KEEPS the token on %i (%s) and shows an error", async (status) => {
    localStorage.setItem("mt_token", "tok");
    api.mockRejectedValue(fail(status, "server down"));
    setup();
    await waitFor(() => expect(screen.getByTestId("error")).toHaveTextContent("server down"));
    expect(localStorage.getItem("mt_token")).toBe("tok");
    expect(screen.getByTestId("token")).toHaveTextContent("tok");
  });

  it("recovers with retry once the server is back", async () => {
    localStorage.setItem("mt_token", "tok");
    api.mockRejectedValueOnce(fail(0, "offline")).mockResolvedValueOnce(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("error")).toHaveTextContent("offline"));
    await userEvent.click(screen.getByText("retry"));
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    expect(screen.getByTestId("error")).toBeEmptyDOMElement();
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("does not call /me again right after signIn or signUp", async () => {
    api.mockResolvedValue({ token: "t1", user: USER });
    setup();
    await userEvent.click(screen.getByText("signin"));
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    await userEvent.click(screen.getByText("signup"));
    await waitFor(() => expect(screen.getByTestId("token")).toHaveTextContent("t1"));
    await new Promise((r) => setTimeout(r, 30));
    expect(api.mock.calls.map((c) => c[0])).toEqual(["/auth/signin", "/auth/signup"]);
    expect(localStorage.getItem("mt_token")).toBe("t1");
  });

  it("keeps the user and skips /me when the token is replaced after a password change", async () => {
    localStorage.setItem("mt_token", "old");
    api.mockResolvedValue(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    await userEvent.click(screen.getByText("replace"));
    await waitFor(() => expect(screen.getByTestId("token")).toHaveTextContent("fresh"));
    expect(screen.getByTestId("state")).toHaveTextContent("user:Ann");
    expect(api).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("mt_token")).toBe("fresh");
  });

  it("signs out", async () => {
    localStorage.setItem("mt_token", "tok");
    api.mockResolvedValue(USER);
    setup();
    await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent("user:Ann"));
    await userEvent.click(screen.getByText("signout"));
    expect(screen.getByTestId("state")).toHaveTextContent("anon");
    expect(localStorage.getItem("mt_token")).toBeNull();
  });
});
