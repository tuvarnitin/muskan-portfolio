import axios, {
	type AxiosInstance,
	type AxiosResponse,
	type InternalAxiosRequestConfig,
	type RawAxiosResponseHeaders,
	type AxiosResponseHeaders,
} from "axios";

// Augment Axios request config with cache control options
declare module "axios" {
	export interface AxiosRequestConfig {
		/**
		 * Whether to cache GET responses. Defaults to true for GET requests.
		 */
		cache?: boolean;
		/**
		 * Cache duration in milliseconds. Defaults to 10 minutes (600,000ms).
		 */
		cacheTTL?: number;
		/**
		 * Force a network request and refresh the cache.
		 */
		forceRefresh?: boolean;
	}
}

export interface CacheEntry<T = unknown> {
	data: T;
	status: number;
	statusText: string;
	headers: RawAxiosResponseHeaders | AxiosResponseHeaders;
	timestamp: number;
	expiresAt: number;
}

export const DEFAULT_CACHE_TTL = 10 * 60 * 1000; // 10 minutes in ms

const cacheStore = new Map<string, CacheEntry>();

/**
 * Builds a deterministic cache key from an Axios request config.
 */
export function buildCacheKey(config: InternalAxiosRequestConfig): string {
	const method = (config.method || "get").toUpperCase();
	const url = config.url || "";
	let paramsStr = "";
	if (config.params) {
		try {
			if (config.params instanceof URLSearchParams) {
				paramsStr = config.params.toString();
			} else if (typeof config.params === "object") {
				const sortedKeys = Object.keys(config.params).sort();
				const sortedParams: Record<string, unknown> = {};
				for (const k of sortedKeys) {
					sortedParams[k] = config.params[k];
				}
				paramsStr = JSON.stringify(sortedParams);
			} else {
				paramsStr = String(config.params);
			}
		} catch {
			paramsStr = String(config.params);
		}
	}
	return `${method}:${url}?${paramsStr}`;
}

/**
 * Invalidate cache entries matching a given URL or pattern.
 */
export function invalidateCache(pattern?: string | RegExp): void {
	if (!pattern) {
		cacheStore.clear();
		return;
	}

	for (const key of cacheStore.keys()) {
		if (typeof pattern === "string") {
			if (key.includes(pattern)) {
				cacheStore.delete(key);
			}
		} else if (pattern.test(key)) {
			cacheStore.delete(key);
		}
	}
}

/**
 * Clear the entire API client cache.
 */
export function clearCache(): void {
	cacheStore.clear();
}

/**
 * Retrieve current cache statistics.
 */
export function getCacheStats(): { size: number; keys: string[] } {
	return {
		size: cacheStore.size,
		keys: Array.from(cacheStore.keys()),
	};
}

// Resolve the underlying platform adapter (XHR/fetch in browser, http in Node)
const defaultPlatformAdapter = axios.getAdapter(axios.defaults.adapter);

/**
 * Creates an Axios adapter with 10-minute caching for GET requests.
 */
async function cachedAdapter(
	config: InternalAxiosRequestConfig,
): Promise<AxiosResponse> {
	const method = (config.method || "get").toUpperCase();
	const isGet = method === "GET";
	const isCacheable = isGet && config.cache !== false;

	if (isCacheable && !config.forceRefresh) {
		const key = buildCacheKey(config);
		const cached = cacheStore.get(key);
		const now = Date.now();

		if (cached && now < cached.expiresAt) {
			// Deep clone to prevent consumer mutation of cached objects
			let clonedData = cached.data;
			try {
				if (typeof structuredClone === "function") {
					clonedData = structuredClone(cached.data);
				} else {
					clonedData = JSON.parse(JSON.stringify(cached.data));
				}
			} catch {
				// Fallback to original reference if serialization fails
			}

			return {
				data: clonedData,
				status: cached.status,
				statusText: cached.statusText,
				headers: {
					...cached.headers,
					"x-cache": "HIT",
					"x-cache-expires-in": String(Math.round((cached.expiresAt - now) / 1000)),
				},
				config,
				request: { fromCache: true },
			};
		}
	}

	// Fetch over the network
	const response = await defaultPlatformAdapter(config);

	// Cache successful GET responses
	if (isCacheable && response.status >= 200 && response.status < 300) {
		const key = buildCacheKey(config);
		const ttl =
			typeof config.cacheTTL === "number" && config.cacheTTL > 0
				? config.cacheTTL
				: DEFAULT_CACHE_TTL;

		cacheStore.set(key, {
			data: response.data,
			status: response.status,
			statusText: response.statusText,
			headers: response.headers,
			timestamp: Date.now(),
			expiresAt: Date.now() + ttl,
		});

		// Attach MISS header to indicate fresh network response
		if (response.headers && typeof response.headers === "object") {
			(response.headers as Record<string, unknown>)["x-cache"] = "MISS";
		}
	}

	return response;
}

export interface CachedAxiosInstance extends AxiosInstance {
	clearCache: () => void;
	invalidate: (pattern?: string | RegExp) => void;
	getCacheStats: () => { size: number; keys: string[] };
}

/**
 * Pre-configured Axios instance with a 10-minute cache for API calls.
 */
export const apiClient = axios.create({
	baseURL: "",
	timeout: 30000,
	adapter: cachedAdapter,
	headers: {
		"X-Requested-With": "XMLHttpRequest",
	},
}) as CachedAxiosInstance;

// Automatically invalidate related cache when mutation requests are executed
apiClient.interceptors.response.use(
	(response) => {
		const method = (response.config.method || "get").toUpperCase();
		if (method !== "GET") {
			// Mutation succeeded: invalidate cache for the endpoint URL path
			const url = response.config.url;
			if (url) {
				const pathOnly = url.split("?")[0];
				invalidateCache(pathOnly);
			}
		}
		return response;
	},
	(error) => Promise.reject(error),
);

// Expose cache utilities directly on apiClient instance
apiClient.clearCache = clearCache;
apiClient.invalidate = invalidateCache;
apiClient.getCacheStats = getCacheStats;

export default apiClient;
