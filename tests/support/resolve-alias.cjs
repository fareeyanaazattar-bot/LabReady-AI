// Maps the `@/` import alias at require time.
//
// TypeScript's `paths` only tells the type checker where `@/lib/calc` lives; the
// emitted JavaScript still contains `require("@/lib/calc/format")`, which Node
// cannot resolve. The React suites import real components, and those components
// import each other through the alias, so the runner needs the same map the
// bundler has. Twenty lines of resolution shim is cheaper than a bundler.
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS loader shim
   runs before any module system is available, so `require` is the only tool. */
const path = require("node:path");
const Module = require("node:module");

const ROOT = path.resolve(__dirname, "..", "..");
// The suites run from the compiled tree, so `@/x` must point at `x` as tsc
// emitted it — `.test-dist/x.js` — not at the TypeScript source beside it.
const OUT = path.join(ROOT, ".test-dist");
const resolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolve(request, ...rest) {
  if (typeof request === "string" && request.startsWith("@/")) {
    return resolveFilename.call(this, path.join(OUT, request.slice(2)), ...rest);
  }
  return resolveFilename.call(this, request, ...rest);
};
