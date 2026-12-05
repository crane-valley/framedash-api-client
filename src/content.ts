import type { ApiClient } from "./index.js";
import { buildContentPath, buildProjectContentPath, type ContentPageOpts } from "./queries.js";

export interface ContentPage {
	data: unknown;
	hasMore: boolean;
}

export function fetchContentPage(
	client: ApiClient,
	opts: ContentPageOpts = {},
): Promise<ContentPage> {
	return readContentPage(client, buildContentPath(opts));
}

export function fetchProjectContentPage(
	client: ApiClient,
	opts: ContentPageOpts = {},
): Promise<ContentPage> {
	return readContentPage(client, client.projectPath(buildProjectContentPath(opts)));
}

// A server older than the has_more field omits it, which reads as a complete list, as before.
async function readContentPage(client: ApiClient, path: string): Promise<ContentPage> {
	const envelope = await client.getEnvelope(path);
	return { data: envelope.data, hasMore: envelope.has_more === true };
}
