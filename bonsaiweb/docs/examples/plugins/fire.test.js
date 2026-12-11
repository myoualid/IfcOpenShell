import { expect, it } from "vitest";
import { createContext, runOperation } from "@aeco-dev/bonsaiweb";
import { setFireRating } from "./fire.js";
it("refuses when no wall is active", async () => {
  await expect(runOperation(createContext(), setFireRating)).rejects.toMatchObject({ code: "NOT_ALLOWED" });
});
