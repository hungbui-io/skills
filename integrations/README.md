# Cursor catalog compatibility

Run `node --test tests/skill-directory-names.test.cjs tests/cursor-integration.test.mjs` from the repository root. The checks need only Node.js and read the catalog without installing anything.

`selectProfile('compatibility')` in [cursor-catalog.mjs](../scripts/cursor-catalog.mjs) returns a map keyed by flattened directory name. Paths are relative to `skills/`. The selection includes direct and absorbed packs across buckets. The Claude plugin ships only promoted top-level packs. Project-specific overlays belong to the consuming project.

## Updating a profile

1. Inspect the affected pack, its parent, and references. The scanner accepts a single top-level slug and optional literal boolean `disable-model-invocation` in the repository's frontmatter format. Manual flags describe metadata only.
2. Review additions, removals and invocation changes in [profiles.json](profiles.json). Keep each list sorted. The baseline commit identifies the original catalog. A reserved group cannot be selected until its resources, licenses, invocation policy and installation tests have been reviewed.
3. Run the tests. Validate resource copying, file modes and host discovery separately in the consumer before distributing a build.

## Upstream decisions

[upstreams.lock.json](upstreams.lock.json) records reference-only decisions. Each ID prefix selects a repository and immutable revision. Each source path is `skills/<name>/SKILL.md` at that revision. A target identifies an existing owner, a proposed owner, a reserved group, a downstream check or a deferred item. It does not authorize copying or invoke a skill.

Review revision changes with the corresponding source diff. Before introducing any copied files, extend the schema and tests for per-file source blob, destination, applicable license and notices, transformation, patch identity and review date. Keep imports blocked when rights are unresolved.
