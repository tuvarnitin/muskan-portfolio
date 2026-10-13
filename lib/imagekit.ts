import "server-only";
import ImageKit from "imagekit";

const publicKey = process.env.IMAGEKIT_PUBLIC_KEY || "";
const privateKey = process.env.IMAGEKIT_PRIVATE_KEY || "";
const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT || "";

export const isImageKitConfigured = (): boolean =>
	Boolean(publicKey && privateKey && urlEndpoint);

let imagekitInstance: ImageKit | null = null;

export function getImageKit(): ImageKit | null {
	if (!isImageKitConfigured()) {
		return null;
	}
	if (!imagekitInstance) {
		imagekitInstance = new ImageKit({
			publicKey,
			privateKey,
			urlEndpoint,
		});
	}
	return imagekitInstance;
}

export interface ImageKitUploadResult {
	fileId: string;
	name: string;
	url: string;
	thumbnailUrl: string;
	height: number;
	width: number;
	filePath: string;
}

/**
 * Upload an autograph image buffer to ImageKit.
 */
export async function uploadAutographToImageKit(options: {
	file: Buffer;
	fileName: string;
	folder?: string;
	tags?: string[];
}): Promise<ImageKitUploadResult | null> {
	const ik = getImageKit();
	if (!ik) return null;

	try {
		const res = await ik.upload({
			file: options.file,
			fileName: options.fileName,
			folder: options.folder || "/autographs",
			tags: options.tags || ["autograph"],
			useUniqueFileName: false,
		});

		return {
			fileId: res.fileId,
			name: res.name,
			url: res.url,
			thumbnailUrl: res.thumbnailUrl,
			height: res.height,
			width: res.width,
			filePath: res.filePath,
		};
	} catch (err) {
		console.error("Failed to upload autograph to ImageKit:", err);
		return null;
	}
}

/**
 * Delete an image file from ImageKit by fileId.
 */
export async function deleteFromImageKit(fileId: string): Promise<boolean> {
	const ik = getImageKit();
	if (!ik || !fileId) return false;

	try {
		await ik.deleteFile(fileId);
		return true;
	} catch (err) {
		console.error(`Failed to delete file ${fileId} from ImageKit:`, err);
		return false;
	}
}
