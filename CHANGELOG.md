# Changelog

All notable changes to `@framedash/api-client` are documented here. This project
follows [Keep a Changelog](https://keepachangelog.com/) and
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.3] - 2026-12-20

### Added

- Performance run summaries and comparisons now support UE5 subsystem Tick
  captures. All runs in a comparison must use the same supported method.

### Fixed

- Strip trailing slashes from the API base URL in linear time.

## [0.2.2] - 2026-12-05

### Added

- `fetchContentPage` and `fetchProjectContentPage` read one page of the content
  list with optional `type`, `limit`, and `offset` and return `{ data, hasMore }`
  from the server's `has_more` field; `ApiClient.getEnvelope` returns the full
  success envelope.

## [0.2.1] - 2026-11-14

### Fixed

- The `ApiClient` constructor now trims edge whitespace from `apiKey` and
  `accessToken` and throws when the credential contains a control character
  (such as an embedded newline). The error names the credential kind but not
  its value. Previously the first request failed with a fetch header error
  that included the full credential. A whitespace-only credential is treated
  as absent. Valid credentials, including ones with a trailing newline that
  fetch already stripped, behave as before.

## [0.2.0] - 2026-11-04

### Added

- `buildHeatmapPath` accepts an optional `coordinates?: "world"` query parameter
  to request world-space cell coordinates from the heatmap endpoint.

### Changed

- Recommend an explicit 240-second Query timeout for ClickHouse idle resume.
  The client implementation and public 30-second default are unchanged.
- **Breaking:** Require Node.js 22 or later (`engines.node` `>=22.0.0`). This
  breaks Node 20 users: Node.js 20 reached end of life and does not
  receive the CVE-2026-111497 fix; on Node 20 npm warns (EBADENGINE) and
  support is no longer tested. Upgrade to Node.js 22.23.4+ or 24.22.1+.

## [0.1.6] - 2026-09-12

Published from public mirror PR #3 through release workflow 34694001703;
npm artifact integrity and provenance were verified on 2026-09-12.

### Added

- Opt-in performance-run evidence types, bounded histogram parsing and comparison
  helpers. Missing, incomplete, conflicting or mismatched runs are inconclusive;
  comparable reports contain quantile intervals and optional unchanged-repeat
  variation. Existing query timeout and transport behavior are unchanged.

## [0.1.5] - 2026-09-07

### Added

- Optional `queryTimeoutMs` lets `POST /api/v1/query` wait for ClickHouse to
  resume from idle. The default remains 30 seconds; other requests retain their
  existing timeout. Base URL path prefixes and `withProject()` preserve the
  query timeout, and the client still sends only one HTTP request.

## [0.1.4] - 2026-07-17

### Added

- Package `description` and `keywords` for discoverability on npm. No API
  changes.

## [0.1.3] - 2026-07-05

### Added

- OAuth Bearer token support: `ApiClientOptions` now accepts exactly one
  credential -- `apiKey` (sent as `X-API-Key`, as before) or the new
  `accessToken` (sent as `Authorization: Bearer`) -- expressed by the exported
  `ApiClientCredential` union type. Passing both or neither is a compile-time
  error and a runtime constructor error; `withProject()` preserves whichever
  credential the client was built with. Used by the CLI's stored OAuth login
  and the hosted remote MCP endpoint.

### Changed

- Raise the minimum supported Node.js runtime to `>=20.0.0` (was `>=18.0.0`) so
  Node's default Happy Eyeballs / `autoSelectFamily` concurrent IPv4 fallback is
  a guaranteed contract. On a broken-IPv6 network (a global AAAA advertised with
  no working route) an older runtime without that default would wedge every
  connect on the unreachable address; requiring Node 20+ makes the fast IPv4
  fallback part of the supported-runtime contract.

## [0.1.2] - 2026-06-30

### Added

- `buildBuildsPath` gains optional `fresh` (bypass the server aggregation cache
  for a live read) and `buildId` (scope the list to one build) params; used by
  the `framedash run-profile-test` CI ingest wait.
- `buildBuildComparePath` gains an optional `fresh` param (bypass the comparison
  cache) for the CI gate.

## [0.1.1] - 2026-06-07

Published from the public mirror via npm Trusted Publishing (OIDC) with a
provenance attestation; the published manifest now carries repository metadata.
No API changes.

## [0.1.0] - 2026-06-06

Initial public pre-release (beta).

- Typed HTTP client for the Framedash analytics API; the shared dependency of
  `@framedash/cli` and `@framedash/mcp-server`.
