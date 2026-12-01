/**
 * Era (Emuera) has three linked layers, not three unrelated file formats:
 * ERB/ERH declares global functions and accesses shared variables; ontology CSV
 * rows name those variables' numeric slots, while Chara CSV rows initialize them;
 * the engine profile supplies built-ins, instruction semantics and CSV mappings.
 * Extraction retains raw index chains; resolution binds named and numeric access
 * to the same ERA::SLOT constant, falling back to a variable for unnamed slots.
 * Interpolated calls are candidate sets, never proof of a runtime call.
 *
 * Upstream seams (the authoritative list; hot-path callers import `./source`):
 * 1. types.ts appends erabasic/eracsv and reads/writes literal kinds.
 * 2. extraction/kernel/loader.ts accepts a prefix edge table, exact node table.
 * 3. extraction/grammars.ts delegates Era recognition/support/display names.
 * 4. extraction/tree-sitter.ts dispatches grammarless Era extraction.
 * 5. file-limits.ts applies Era decoding and limits via `./source`;
 *    extraction/index, graph/file-drift, mcp/tools, mcp/answer-freshness,
 *    resolution/index, bin/codegraph and ui-server/api/{flow,source} pass
 *    project-relative paths. extraction/index records a 64-byte profile digest
 *    only for Era projects and reparses dependent Era files when CSV/profile
 *    facts change.
 * 6. resolution/frameworks/index.ts appends eraResolver.
 * 7. resolution/callback-synthesizer.ts appends eraDispatchPass and its input gate;
 *    graph/synthesized-hop.ts formats era-dispatch hops.
 * 8. graph/traversal, context/index, context/formatter and mcp/tools include
 *    reads/writes in usage, recovery and significance sets (not control flow).
 * 9. db/queries.ts appends getUnresolvedReferencesByNamePrefix.
 * 10. extraction/extraction-version.ts stays newer than upstream to invalidate
 *     indexes when Era extraction or engine slot semantics change.
 * 11. upgrade/index.ts and upgrade/update-check.ts skip upstream update checks
 *     and refuse `codegraph upgrade` on `-era` builds (`isEraBuild`).
 * 12. AGENTS.md describes the maintained fork scope and direct deployment.
 */
export { extractEraBasic } from './erb';
export { extractEraCsv } from './csv';
export { eraResolver } from './resolver';
export { eraDispatchPass } from './dispatch';
export * from './profile';
export * from './names';
export * from './source';
