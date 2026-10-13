/** Types and constants shared by the autograph API (server) and the signing / wall UI (client). */

export interface AutographItem {
	id: string;
	name: string;
	/** ISO timestamp */
	createdAt: string;
	/** Intrinsic size of the full image (the thumbnail has the same aspect ratio). */
	w: number;
	h: number;
	status?: "approved" | "pending";
	/** ImageKit or direct CDN URL for full image */
	imageUrl?: string;
	/** ImageKit or direct CDN URL for thumbnail image */
	thumbUrl?: string;
}

export interface AutographListResponse {
	items: AutographItem[];
	nextCursor: string | null;
}

export interface AutographCreateResponse {
	item: AutographItem;
	/** "pending" when moderation is on: the signature is saved but not shown on the wall yet. */
	status: "approved" | "pending";
}

/** Fired on `window` after a signature is saved, so the wall can show it without a reload. */
export const AUTOGRAPH_ADDED_EVENT = "muskan:autograph-added";

export const NAME_MAX = 40;
export const FALLBACK_NAME = "Anonymous";

export const autographImageUrl = (
	id: string,
	size: "thumb" | "full",
	item?: Partial<AutographItem> | null,
): string => {
	if (item) {
		if (size === "thumb" && item.thumbUrl) return item.thumbUrl;
		if (size === "full" && item.imageUrl) return item.imageUrl;
	}
	return `/api/autographs/${id}/image?size=${size}`;
};

