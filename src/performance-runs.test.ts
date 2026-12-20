import { describe, expect, it } from "vitest";
import {
	comparePerformanceRuns,
	isPerformanceRunId,
	PERFORMANCE_RUN_METHOD,
	type PerformanceRunEvent,
	readPerformanceRun,
} from "./performance-runs.js";

const BASE = "a1111111-1111-4111-8111-111111111111";
const CANDIDATE = "b2222222-2222-4222-8222-222222222222";

function events(id = BASE, bin = 80): [PerformanceRunEvent, PerformanceRunEvent] {
	const histogram = Array<number>(256).fill(0);
	histogram[bin] = 1200;
	const attributes: Record<string, string> = {
		"pr.v": "1",
		"pr.id": id,
		"pr.method": "unity-update-stopwatch-v1",
		"pr.sdk": "0.1.8",
		"pr.scenario": "route-a",
		"pr.hardware": "lab-pc-a",
		"pr.graphics": "high-vsync-off",
		"pr.resolution": "1920x1080",
		"pr.configuration": "release",
		"pr.commit": "abc123",
		"pr.branch": "main",
		"pr.warmup": "120",
		"pr.target": "1200",
	};
	const start = {
		event_name: "perf_run_start",
		build_id: "build-a",
		platform: "WindowsPlayer",
		engine_version: "6000.0",
		timestamp_us: "1000000",
		attributes,
		metrics: {},
	};
	const endAttributes = { ...attributes, "pr.state": "complete" };
	for (let i = 0; i < 8; i++)
		endAttributes[`pr.hist.${i}` as keyof typeof endAttributes] = histogram
			.slice(i * 32, (i + 1) * 32)
			.join(",");
	return [
		start,
		{
			...start,
			event_name: "perf_run_end",
			timestamp_us: "30000000",
			attributes: endAttributes,
			metrics: {
				"pr.samples": 1200,
				"pr.dropped": 0,
				"pr.warmup_seen": 120,
				"pr.duration_ms": bin === 79 ? 18900 : 19500,
				"pr.hitch_16": 0,
				"pr.hitch_33": 0,
				"pr.hitch_50": 0,
				"pr.hitch_100": 0,
			},
		},
	];
}

function measurementEvents(
	bins: [number, number][],
	durationMs: number,
	hitches: [number, number, number, number],
) {
	const rows = events();
	const histogram = Array<number>(256).fill(0);
	for (const [bin, count] of bins) histogram[bin] = count;
	for (let i = 0; i < 8; i++)
		rows[1].attributes[`pr.hist.${i}`] = histogram.slice(i * 32, (i + 1) * 32).join(",");
	rows[1].timestamp_us = "1000000000";
	Object.assign(rows[1].metrics, {
		"pr.duration_ms": Math.fround(durationMs),
		"pr.hitch_16": hitches[0],
		"pr.hitch_33": hitches[1],
		"pr.hitch_50": hitches[2],
		"pr.hitch_100": hitches[3],
	});
	return rows;
}

describe("performance run evidence", () => {
	it.each<[[number, number][], number, [number, number, number, number]]>([
		[[[80, 1200]], 19500, [1200, 0, 0, 0]],
		[[[80, 1200]], 20200, [0, 0, 0, 0]],
		[[[96, 1200]], 39000, [1200, 1200, 0, 0]],
		[[[96, 1200]], 40400, [1200, 0, 0, 0]],
		[[[105, 1200]], 61000, [1200, 1200, 0, 0]],
		[[[121, 1200]], 121000, [1200, 1200, 1200, 0]],
		[
			[
				[79, 600],
				[80, 600],
			],
			19000,
			[600, 0, 0, 0],
		],
		[
			[
				[80, 600],
				[96, 600],
			],
			29600,
			[1200, 600, 0, 0],
		],
	])("rejects duration inconsistent with histogram %j and hitch counts", (bins, duration, hitches) => {
		const baseline = readPerformanceRun(BASE, measurementEvents(bins, duration, hitches));
		expect(baseline).toMatchObject({ status: "invalid", reasons: ["invalid_duration"] });
		expect(
			comparePerformanceRuns(baseline, readPerformanceRun(CANDIDATE, events(CANDIDATE))),
		).toMatchObject({ status: "inconclusive", reasons: ["baseline_not_complete"] });
	});
	it.each<[[number, number][], number, [number, number, number, number]]>([
		[[[80, 1200]], 20000, [0, 0, 0, 0]],
		[[[80, 1200]], 20250, [1200, 0, 0, 0]],
		[[[96, 1200]], 39600, [1200, 0, 0, 0]],
		[[[96, 1200]], 40500, [1200, 1200, 0, 0]],
		[[[105, 1200]], 60000, [1200, 1200, 0, 0]],
		[[[105, 1200]], 61500, [1200, 1200, 1200, 0]],
		[[[121, 1200]], 120000, [1200, 1200, 1200, 0]],
		[[[121, 1200]], 123000, [1200, 1200, 1200, 1200]],
		[
			[
				[79, 600],
				[80, 600],
			],
			19500,
			[600, 0, 0, 0],
		],
		[
			[
				[80, 600],
				[96, 600],
			],
			29550,
			[600, 0, 0, 0],
		],
		[
			[
				[80, 601],
				[96, 599],
			],
			601 * (1000 / 60) + 599 * (1000 / 30),
			[599, 0, 0, 0],
		],
	])("accepts consistent duration and hitch counts for histogram %j", (bins, duration, hitches) => {
		expect(readPerformanceRun(BASE, measurementEvents(bins, duration, hitches)).status).toBe(
			"complete",
		);
	});
	it.each(["\n", "\r", "\r\n", "\u2028", "\u2029"])("rejects UUIDs with trailing %j", (suffix) => {
		expect(isPerformanceRunId(BASE + suffix)).toBe(false);
	});
	it("rejects zero duration for positive samples even in the first histogram bin", () => {
		const rows = events();
		const histogram = Array<number>(256).fill(0);
		histogram[0] = 1200;
		for (let i = 0; i < 8; i++)
			rows[1].attributes[`pr.hist.${i}`] = histogram.slice(i * 32, (i + 1) * 32).join(",");
		rows[1].metrics["pr.duration_ms"] = 0;
		expect(readPerformanceRun(BASE, rows).status).toBe("invalid");
	});
	it("keeps a tail-only slowdown visible when the median is unchanged", () => {
		const rows = events(CANDIDATE);
		const histogram = Array<number>(256).fill(0);
		histogram[80] = 1180;
		histogram[121] = 20;
		for (let i = 0; i < 8; i++)
			rows[1].attributes[`pr.hist.${i}`] = histogram.slice(i * 32, (i + 1) * 32).join(",");
		rows[1].metrics["pr.duration_ms"] = 21175;
		rows[1].metrics["pr.hitch_16"] = 20;
		rows[1].metrics["pr.hitch_33"] = 20;
		rows[1].metrics["pr.hitch_50"] = 20;
		const result = comparePerformanceRuns(
			readPerformanceRun(BASE, events()),
			readPerformanceRun(CANDIDATE, rows),
		);
		expect(result.status).toBe("comparable");
		expect(result.quantiles?.p50.candidate).toEqual(result.quantiles?.p50.baseline);
		expect(result.quantiles?.p99.deltaMs).toEqual([83, 88]);
		expect(result.candidate.hitches?.[2]?.count).toBe(20);
	});
	it("keeps same-build reruns distinct and reports histogram intervals", () => {
		const result = comparePerformanceRuns(
			readPerformanceRun(BASE, events()),
			readPerformanceRun(CANDIDATE, events(CANDIDATE)),
		);
		expect(result.status).toBe("comparable");
		expect(result.baseline.metadata?.buildId).toBe(result.candidate.metadata?.buildId);
		expect(result.quantiles?.p99.baseline).toEqual([16, 17]);
	});
	it("never interprets legacy snapshots or a missing end as a complete run", () => {
		expect(readPerformanceRun(BASE, []).status).toBe("missing");
		expect(readPerformanceRun(BASE, events().slice(0, 1)).status).toBe("incomplete");
	});
	it.each([
		"pr.hardware",
		"pr.graphics",
		"pr.resolution",
		"pr.scenario",
		"pr.configuration",
		"pr.warmup",
		"pr.target",
		"pr.method",
	])("rejects changed condition %s", (key) => {
		const candidate = events(CANDIDATE);
		for (const row of candidate) row.attributes[key] = "different";
		expect(
			comparePerformanceRuns(
				readPerformanceRun(BASE, events()),
				readPerformanceRun(CANDIDATE, candidate),
			).status,
		).toBe("inconclusive");
	});
	it.each([
		"pr.hist.0",
		"pr.commit",
		"pr.branch",
		"pr.hardware",
	])("rejects missing required data %s", (key) => {
		const rows = events();
		delete rows[1].attributes[key];
		expect(readPerformanceRun(BASE, rows).status).toBe("invalid");
	});
	it("rejects partial, dropped and undersampled measurements", () => {
		for (const [key, value] of [
			["pr.samples", 1199],
			["pr.dropped", 1],
			["pr.warmup_seen", 119],
		] as const) {
			const rows = events();
			rows[1].metrics[key] = value;
			expect(readPerformanceRun(BASE, rows).status).not.toBe("complete");
		}
		const rows = events();
		rows[1].attributes["pr.state"] = "incomplete";
		expect(readPerformanceRun(BASE, rows).status).toBe("incomplete");
	});
	it("deduplicates identical delivery retries but rejects reused identities", () => {
		const rows = events();
		expect(readPerformanceRun(BASE, [...rows, ...rows]).status).toBe("complete");
		expect(
			readPerformanceRun(BASE, [...rows, { ...rows[0], timestamp_us: "2000000" }]).status,
		).toBe("invalid");
	});
	it("rejects histogram corruption, nonfinite metrics and impossible time order", () => {
		const corrupt = events();
		corrupt[1].attributes["pr.hist.7"] = "0";
		expect(readPerformanceRun(BASE, corrupt).status).toBe("invalid");
		const nonfinite = events();
		nonfinite[1].metrics["pr.duration_ms"] = Number.NaN;
		expect(readPerformanceRun(BASE, nonfinite).status).toBe("invalid");
		const reversed = events();
		reversed[1].timestamp_us = "1";
		expect(readPerformanceRun(BASE, reversed).status).toBe("invalid");
	});
	it("shows unchanged-repeat variation and refuses a changed-build repeat", () => {
		const repeatId = "c3333333-3333-4333-8333-333333333333";
		const repeat = readPerformanceRun(repeatId, events(repeatId, 79));
		const result = comparePerformanceRuns(
			readPerformanceRun(BASE, events()),
			readPerformanceRun(CANDIDATE, events(CANDIDATE)),
			repeat,
		);
		expect(result.repeatVariation?.p99).toEqual([-1.5, 0]);
		const changed = events(repeatId);
		for (const row of changed) row.build_id = "different-build";
		expect(
			comparePerformanceRuns(
				result.baseline,
				result.candidate,
				readPerformanceRun(repeatId, changed),
			).status,
		).toBe("inconclusive");
	});
});

describe("capture methods", () => {
	const ue = "ue5-subsystem-tick-v1";
	const repeatId = "c3333333-3333-4333-8333-333333333333";

	function capture(id: string, method: string) {
		const rows = events(id);
		for (const row of rows) row.attributes["pr.method"] = method;
		return readPerformanceRun(id, rows);
	}

	it("keeps the original Unity constant and accepts matching UE5 runs", () => {
		expect(PERFORMANCE_RUN_METHOD).toBe("unity-update-stopwatch-v1");
		const result = comparePerformanceRuns(
			capture(BASE, ue),
			capture(CANDIDATE, ue),
			capture(repeatId, ue),
		);
		expect(result.status).toBe("comparable");
		expect(result.repeatVariation?.p99).toEqual([-1, 1]);
	});

	it("refuses mixed candidate and repeat methods even with identical labels", () => {
		const result = comparePerformanceRuns(
			capture(BASE, ue),
			capture(CANDIDATE, PERFORMANCE_RUN_METHOD),
			capture(repeatId, PERFORMANCE_RUN_METHOD),
		);
		expect(result.reasons).toEqual([
			"candidate_condition_mismatch:method",
			"repeat_condition_mismatch:method",
		]);
		expect(result.quantiles).toBeUndefined();
		expect(result.repeatVariation).toBeUndefined();
	});

	it("refuses different start and end methods", () => {
		const rows = events();
		rows[0].attributes["pr.method"] = ue;
		expect(readPerformanceRun(BASE, rows).reasons).toEqual(["metadata_changed_during_run"]);
	});

	it("refuses even two identical unknown methods on preconstructed evidence", () => {
		const baseline = capture(BASE, PERFORMANCE_RUN_METHOD);
		const candidate = capture(CANDIDATE, PERFORMANCE_RUN_METHOD);
		for (const run of [baseline, candidate]) {
			if (!run.metadata) throw new Error("Missing fixture metadata");
			run.metadata.method = "ue5-subsystem-tick-v2";
		}
		expect(comparePerformanceRuns(baseline, candidate).status).toBe("inconclusive");
		expect(capture(BASE, "ue5-subsystem-tick-v2").status).toBe("invalid");
	});
});
