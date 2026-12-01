# Upstream CodeGraph Technical Reference

Preserved architectural and test-suite notes from upstream `colbymchenry/codegraph` (`dc0d6caa`) for reference when merging `upstream/main` or debugging engine seams. Not auto-loaded into agent context; repo-local Era fork rules live in [../AGENTS.md](../AGENTS.md).

## Build & Vitest Layout

```bash
npm run build           # tsc + copy schema.sql and *.wasm + build the viewer into dist/; chmods dist/bin/codegraph.js
npm run build:lib       # the viewer's components as @colbymchenry/codegraph-ui (ui/dist) — NOT part of `build`
npm run dev             # tsc --watch
npm run clean           # rm -rf dist

npm test                # vitest run (all)
npm run test:eval       # only __tests__/evaluation/
npm run eval            # build then run __tests__/evaluation/runner.ts via tsx
```

- `copy-assets` (called from `build`) copies `src/db/schema.sql` and all `src/extraction/wasm/*.wasm` files into `dist/`. `build:ui` builds the browser viewer into `dist/viewer/` (never `dist/ui/`, which is the terminal UI), asserted by `scripts/check-ui-build.mjs`.
- Tests run as two Vitest projects (`test.projects` in `vitest.config.mts`): `engine` (Node) and `ui` (`jsdom`, Svelte plugin, `resolve.conditions: ['browser']`) for `__tests__/ui-package.test.ts`. `extends: false` on `ui` prevents concatenating the base `include` globs.
- Every engine test file runs in a throwaway home dir (`__tests__/setup-home-sandbox.ts`) and uses real SQLite temp dirs (`fs.mkdtempSync`).
- Windows worker teardown: `src/worker-teardown.ts` (`workerStarted` / `terminateOnceStarted` / `collectBeforeExit()`) prevents V8 concurrent-marking exit crashes (`0xC0000005`) when worker threads exit during module loading.

## Layered Pipeline & Module Layout

```
files → ExtractionOrchestrator (tree-sitter / kernel / custom extractors) → DB (nodes/edges/files)
              ↓
       ReferenceResolver (imports, name-matching, framework patterns, callback synthesizers)
              ↓
       GraphQueryManager / GraphTraverser (callers, callees, impact, flow)
              ↓
       ContextBuilder / MCP ToolHandler / UI Server
```

- `src/index.ts` — `CodeGraph` public API surface. **Must stay light to load:** read commands, query workers, and prompt hooks load it without indexing. Indexing-only modules go through `engine()` (`src/lazy-engine.ts`, listed in `src/engine.ts`), verified by `__tests__/lazy-engine.test.ts`.
- `src/db/` — `DatabaseConnection`, `QueryBuilder`, `schema.sql`, and the `node:sqlite` (`DatabaseSync`, WAL + FTS5) backend.
- `src/extraction/` — `ExtractionOrchestrator`, tree-sitter wrappers, `languages/*`, standalone extractors (`svelte`, `vue`, `astro`, `liquid`, `razor`, `dfm`), native Rust kernel loader (`kernel/`), and `parse-worker.ts`.
- `src/resolution/` — `ReferenceResolver`, `import-resolver.ts`, `name-matcher.ts` (module-level memos must be cleared in `clearNameMatcherMemos`, verified by `__tests__/name-matcher-memo-clears.test.ts`), `frameworks/`, `parameter-flow.ts`, `callback-synthesizer.ts` (`SYNTH_PASSES`), `cpp-template-instantiations.ts`, and `tier-synthesizer.ts`.
- `src/graph/` — `GraphTraverser`, `GraphQueryManager`, and shared query-time derivations rendered by both MCP and the viewer (`named-symbol-flow.ts`, `dynamic-boundary-report.ts`, `type-hierarchy.ts`, `dead-code.ts`, `synthesized-hop.ts`, `file-cycles.ts`).
- `src/mcp/` — MCP server (`MCPServer`, `tools.ts`, `transport.ts`, `server-instructions.ts`). Expected/recoverable conditions (`NotIndexedError`, symbol not found) return success-shaped guidance rather than `isError: true`.
- `src/installer/` — Multi-agent config writers (`targets/registry.ts`, `targets/toml.ts`, `targets/json-config.ts`, `instructions-template.ts`), covered by `__tests__/installer-targets.test.ts`.
- `src/ui-server/` & `ui/` — Read-only JSON API and Svelte browser viewer (`CODEGRAPH_UI=1` gate in `src/bin/viewer-gate.ts`).

## Upstream Retrieval & Synthesis Invariants

- `getExploreBudget(fileCount)` and `getExploreOutputBudget(fileCount)` in `src/mcp/tools.ts` must remain monotonic with repository file count (a larger repo tier must never receive a smaller `maxCharsPerFile` than a smaller tier).
- Explore output must never instruct the agent to fall back to `Read`.
- Synthesized dynamic-dispatch edges carry `provenance: 'heuristic'`, `metadata.synthesizedBy`, and optional `registeredAt`, formatted in `src/graph/synthesized-hop.ts`.
- Upstream design & benchmark references:
  - [Framework coverage](design/framework-coverage.md)
  - [Dynamic-dispatch coverage playbook](design/dynamic-dispatch-coverage-playbook.md)
  - [Callback edge synthesis](design/callback-edge-synthesis.md)
  - [Native extraction kernel](design/native-extraction-kernel.md)
