import assert from "node:assert/strict";
import { describe as nodeDescribe, it as nodeIt } from "node:test";

/**
 * A very small test harness built on Node's built-in runner.
 *
 * The suites were written against Vitest's `describe` / `it` / `expect`, but
 * Vitest cannot collect a single test in this environment (it throws
 * "Vitest failed to find the current suite" on any suite, on two major
 * versions, with every config shape, after a clean reinstall). The assertions
 * themselves are perfectly good, so this module keeps their shape and runs
 * them on `node:test` instead: no extra dependency, no bundler, no Vite.
 *
 * Only the matchers the suites actually use are implemented. Anything else is
 * a compile error rather than a silently passing test.
 */

export const describe = nodeDescribe;

/**
 * `it` behaves like `node:test`'s `test`, plus the one Vitest affordance the
 * suites use: `it.each(rows)("%s does X", (name, row) => …)`.
 */
export const it = Object.assign(nodeIt, {
  each<T extends readonly unknown[]>(rows: readonly T[]) {
    return (title: string, fn: (...args: T) => void | Promise<void>): void => {
      for (const row of rows) {
        nodeIt(title.replace("%s", String(row[0])), () => fn(...row));
      }
    };
  },
});

type Matchers = {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toBeCloseTo(expected: number, digits?: number): void;
  toBeGreaterThan(expected: number): void;
  toBeGreaterThanOrEqual(expected: number): void;
  toBeLessThan(expected: number): void;
  toBeLessThanOrEqual(expected: number): void;
  toBeDefined(): void;
  toBeUndefined(): void;
  toHaveLength(expected: number): void;
  toMatch(expected: RegExp | string): void;
  toContain(expected: string): void;
  toBeNull(): void;
};

export type Expectation = Matchers & { not: Matchers };

function describeValue(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * Every matcher funnels through here so a failure message always says what was
 * expected, what arrived, and whether the check was negated.
 */
function verdict(
  negated: boolean,
  passed: boolean,
  message: () => string,
): void {
  if (passed !== negated) return;
  assert.fail(negated ? `not: ${message()}` : message());
}

function matchers(actual: unknown, negated: boolean): Matchers {
  return {
    toBe(expected) {
      verdict(
        negated,
        Object.is(actual, expected),
        () => `expected ${describeValue(actual)} to be ${describeValue(expected)}`,
      );
    },

    toEqual(expected) {
      let equal = true;
      try {
        assert.deepStrictEqual(actual, expected);
      } catch {
        equal = false;
      }
      verdict(
        negated,
        equal,
        () =>
          `expected ${describeValue(actual)} to equal ${describeValue(expected)}`,
      );
    },

    toBeCloseTo(expected, digits = 2) {
      const received = typeof actual === "number" ? actual : Number.NaN;
      // Vitest's rule: the difference must be under half a unit of the last
      // digit, so toBeCloseTo(0.5, 12) means "equal to 12 decimal places".
      const tolerance = 10 ** -digits / 2;
      verdict(
        negated,
        Math.abs(received - expected) < tolerance,
        () =>
          `expected ${describeValue(received)} to be close to ${describeValue(expected)} (${digits} digits, tolerance ${tolerance})`,
      );
    },

    toBeGreaterThan(expected) {
      verdict(
        negated,
        typeof actual === "number" && actual > expected,
        () => `expected ${describeValue(actual)} to be greater than ${expected}`,
      );
    },

    toBeGreaterThanOrEqual(expected) {
      verdict(
        negated,
        typeof actual === "number" && actual >= expected,
        () => `expected ${describeValue(actual)} to be at least ${expected}`,
      );
    },

    toBeLessThan(expected) {
      verdict(
        negated,
        typeof actual === "number" && actual < expected,
        () => `expected ${describeValue(actual)} to be less than ${expected}`,
      );
    },

    toBeLessThanOrEqual(expected) {
      verdict(
        negated,
        typeof actual === "number" && actual <= expected,
        () => `expected ${describeValue(actual)} to be at most ${expected}`,
      );
    },

    toBeDefined() {
      verdict(negated, actual !== undefined, () => `expected ${describeValue(actual)} to be defined`);
    },

    toBeUndefined() {
      verdict(negated, actual === undefined, () => `expected ${describeValue(actual)} to be undefined`);
    },

    toHaveLength(expected) {
      const length =
        actual !== null && typeof actual === "object" && "length" in actual
          ? Number((actual as { length: unknown }).length)
          : Number.NaN;
      verdict(
        negated,
        length === expected,
        () => `expected length ${describeValue(length)} to be ${expected}`,
      );
    },

    toMatch(expected) {
      const text = typeof actual === "string" ? actual : describeValue(actual);
      const pattern =
        typeof expected === "string" ? new RegExp(escapeRegExp(expected)) : expected;
      verdict(
        negated,
        pattern.test(text),
        () => `expected ${JSON.stringify(text)} to match ${pattern}`,
      );
    },

    toContain(expected) {
      let contains = false;
      if (typeof actual === "string") contains = actual.includes(expected);
      else if (Array.isArray(actual)) contains = actual.includes(expected);
      else if (actual instanceof Set) contains = actual.has(expected);
      verdict(
        negated,
        contains,
        () => `expected ${describeValue(actual)} to contain ${describeValue(expected)}`,
      );
    },

    toBeNull() {
      verdict(negated, actual === null, () => `expected ${describeValue(actual)} to be null`);
    },
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function expect(actual: unknown): Expectation {
  return { ...matchers(actual, false), not: matchers(actual, true) };
}
