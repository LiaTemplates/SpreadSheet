import assert from "node:assert/strict";
import { test } from "node:test";
import { containsSequence, prepareSequence } from "../src/sequence-quiz.js";

test("the sequence can start anywhere in either direction of a row or column", () => {
  const target = prepareSequence([2, 4, 8, 16]);
  for (const data of [
    [[7], ["", 2, 4, 8, 16, 30]],
    [[7], ["", 16, 8, 4, 2, 30]],
    [[], [0, 2], [0, 4], [0, 8], [0, 16], [0, 30]],
    [[], [0, 16], [0, 8], [0, 4], [0, 2], [0, 30]],
  ]) {
    assert.equal(containsSequence(data, target), true);
  }
});

test("gaps, diagonals, wraps and arbitrary permutations do not match", () => {
  const target = prepareSequence([2, 4, 8, 16]);
  for (const data of [
    [[2, 4, "", 8, 16]],
    [[2], [4], [], [8], [16]],
    [[2], ["", 4], ["", "", 8], ["", "", "", 16]],
    [[0, 2, 4], [8, 16, 0]],
    [[2, 4, 16, 8]],
  ]) {
    assert.equal(containsSequence(data, target), false);
  }
});

test("matching keeps text and numbers distinct while accepting typed numeric and boolean values", () => {
  const target = prepareSequence(["Gr\u00fcn", 0, 2.5, false, "001"]);
  assert.equal(containsSequence([[" Gru\u0308n ", "0", "2,50", "FALSCH", "001"]], target), true);
  assert.equal(containsSequence([["Gr\u00fcn", "", "2,50", "FALSCH", "001"]], target), false);
  assert.equal(containsSequence([["gr\u00fcn", "0", "2,50", "FALSCH", "001"]], target), false);
  assert.equal(containsSequence([["Gr\u00fcn", "0", "2,50", "FALSCH", 1]], target), false);
});

test("sequence configuration rejects missing, empty and unsupported values", () => {
  for (const sequence of [undefined, [], [""], [null], [[]], [Infinity], "2, 4"]) {
    assert.throws(() => prepareSequence(sequence), /sequence/);
  }
});
