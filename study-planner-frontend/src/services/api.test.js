import { describe, expect, it, vi } from "vitest";
import { ApiError, deleteTask, getTasks, loginUser, setUnauthorizedHandler, updateTask } from "./api";
import { jsonResponse, stubFetch } from "../test/helpers";

describe("api", () => {
  it("sends the token as a Bearer header and the filters as a query string", async () => {
    const fetchMock = stubFetch(() => jsonResponse(200, []));
    await getTasks("abc", { module: "Web Dev", status: "", priority: undefined });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/tasks?module=Web+Dev");
    expect(options.headers.Authorization).toBe("Bearer abc");
  });

  it("resolves to null for 204 No Content", async () => {
    stubFetch(() => jsonResponse(204));
    await expect(deleteTask("abc", "t1")).resolves.toBeNull();
  });

  it("throws an ApiError with the status and field details for a 400", async () => {
    stubFetch(() => jsonResponse(400, { error: "title is required", details: { title: "title is required" } }));
    const error = await updateTask("abc", "t1", { title: "" }).catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe("title is required");
    expect(error.details).toEqual({ title: "title is required" });
  });

  it("turns a network failure into a friendly ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(getTasks("abc")).rejects.toMatchObject({
      status: 0,
      message: "Cannot reach the server. Check your connection and try again.",
    });
  });

  it("calls the unauthorized handler with the token when an authenticated call gets a 401", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    stubFetch(() => jsonResponse(401, { error: "Invalid or expired token" }));

    await expect(getTasks("expired-token")).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledWith("expired-token");
  });

  it("does not call the unauthorized handler for a wrong password (no token sent)", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    stubFetch(() => jsonResponse(401, { error: "Invalid username or password" }));

    await expect(loginUser({ username: "a", password: "b" })).rejects.toMatchObject({ status: 401 });
    expect(handler).not.toHaveBeenCalled();
  });
});
