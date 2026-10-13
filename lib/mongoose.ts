import "server-only";
import mongoose from "mongoose";

const MONGODB_URI =
	process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/muskan_portfolio";

interface MongooseCache {
	conn: typeof mongoose | null;
	promise: Promise<typeof mongoose> | null;
}

declare global {
	// eslint-disable-next-line no-var
	var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || {
	conn: null,
	promise: null,
};

if (!global.mongooseCache) {
	global.mongooseCache = cached;
}

export async function connectMongoose(): Promise<typeof mongoose> {
	if (cached.conn && mongoose.connection.readyState === 1) {
		return cached.conn;
	}

	if (!cached.promise) {
		const opts = {
			bufferCommands: false,
		};
		cached.promise = mongoose.connect(MONGODB_URI, opts).then((m) => m);
	}

	try {
		cached.conn = await cached.promise;
	} catch (e) {
		cached.promise = null;
		throw e;
	}

	return cached.conn;
}

export interface IAutograph {
	id: string;
	name: string;
	createdAt: string;
	w: number;
	h: number;
	status: "approved" | "pending";
	png?: Buffer;
	thumb?: Buffer;
	imageUrl?: string;
	thumbUrl?: string;
	imageKitFileId?: string;
	imageKitThumbFileId?: string;
}

const AutographSchema = new mongoose.Schema<IAutograph>(
	{
		id: { type: String, required: true, unique: true, index: true },
		name: { type: String, required: true },
		createdAt: { type: String, required: true },
		w: { type: Number, required: true },
		h: { type: Number, required: true },
		status: {
			type: String,
			enum: ["approved", "pending"],
			default: "approved",
			index: true,
		},
		png: { type: Buffer, required: false },
		thumb: { type: Buffer, required: false },
		imageUrl: { type: String, required: false },
		thumbUrl: { type: String, required: false },
		imageKitFileId: { type: String, required: false },
		imageKitThumbFileId: { type: String, required: false },
	},
	{
		timestamps: false,
		versionKey: false,
	},
);

AutographSchema.index({ status: 1, id: -1 });

export const AutographModel: mongoose.Model<IAutograph> =
	(mongoose.models?.Autograph as mongoose.Model<IAutograph>) ||
	mongoose.model<IAutograph>("Autograph", AutographSchema);
