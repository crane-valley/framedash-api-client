import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClient, fetchContentPage, fetchProjectContentPage } from "../index.js";

function makeClient(): ApiClient {
	return new ApiClient({
		baseUrl: "https://app.example.com",
		apiKey: "test-key",
		projectId: "proj-123",
		onError: (e) => {
			throw e;
		},
	});
}

function mockResponse(body: unknown) {
	const fetchMock = vi
		.fn()
		.mockResolvedValue(
			new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }),
		);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

function requestedPath(fetchMock: ReturnType<typeof vi.fn>): string {
	return String(fetchMock.mock.calls[0]?.[0]).replace("https://app.example.com", "");
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("fetchContentPage", () => {
	it("sends today's request when no paging options are given", async () => {
		const fetchMock = mockResponse({ success: true, data: [{ contentId: "a" }], has_more: true });

		const page = await fetchContentPage(makeClient(), { type: "weapon" });

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(requestedPath(fetchMock)).toBe("/api/v1/content?type=weapon");
		expect(page).toEqual({ data: [{ contentId: "a" }], hasMore: true });
	});

	it("passes limit and offset", async () => {
		const fetchMock = mockResponse({ success: true, data: [], has_more: false });

		const page = await fetchContentPage(makeClient(), { limit: 50, offset: 100 });

		expect(requestedPath(fetchMock)).toBe("/api/v1/content?limit=50&offset=100");
		expect(page.hasMore).toBe(false);
	});

	it("reads a response without has_more as complete", async () => {
		mockResponse({ success: true, data: [{ contentId: "a" }] });

		await expect(fetchContentPage(makeClient())).resolves.toEqual({
			data: [{ contentId: "a" }],
			hasMore: false,
		});
	});
});

describe("fetchProjectContentPage", () => {
	it("reads one page of the path-scoped route", async () => {
		const fetchMock = mockResponse({ success: true, data: [], has_more: true });

		const page = await fetchProjectContentPage(makeClient(), { offset: 1000 });

		expect(requestedPath(fetchMock)).toBe("/api/v1/projects/proj-123/content?offset=1000");
		expect(page.hasMore).toBe(true);
	});
});
