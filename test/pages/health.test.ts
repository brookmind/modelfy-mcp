import { describe, expect, it } from "vitest";
import { call } from "../helpers/worker";

describe("the health address", () => {
  it("answers and names the commit the Worker was deployed from", async () => {
    const response = await call("/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      commit: "0123456789abcdef",
    });
  });
});
