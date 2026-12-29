import { expect, it } from "vitest";
import { apply, removeRound, restoreRound, type Book } from "./model";
const a = { id: "a", start: "2026-12-01", dept: "QA", area: "Room" };
const book: Book = {
  version: 3,
  rounds: [a],
  items: [
    {
      id: "f",
      round: "a",
      before: ["photo"],
      after: [],
      at: a.start,
      dept: a.dept,
      area: a.area,
      description: "Test",
      category: "GMP",
      risk: "low",
      pic: "Test",
      due: "",
      status: "open",
      action: "",
    },
  ],
};
it("removes a patrol and its records together, retaining evidence for restore", () => {
  const next = removeRound(book, "a");
  expect(next.rounds).toHaveLength(0);
  expect(next.items).toHaveLength(0);
  expect(next.version).toBe(4);
  expect(restoreRound(next, "a").items).toEqual(book.items);
  expect(book.rounds).toHaveLength(1);
});
it("does not restore two active sessions or discard trash on save", () => {
  const next = apply(removeRound(book, "a"), { ...a, id: "b" });
  expect(next.trash).toHaveLength(1);
  expect(() => restoreRound(next, "a")).toThrow();
});
