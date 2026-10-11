export type ArtCategory =
	| "Realistic Portraits"
	| "Graphite Sketches"
	| "Charcoal Drawings"
	| "Figure Studies"
	| "Experimental Art";

export interface Artwork {
	id: string;
	title: string;
	image: string;
	category: ArtCategory;
	medium: string;
	description: string;
	createdAt?: string;
	processImages?: string[];
	sketchLayer?: string;
	finishedLayer?: string;
	/** True while the image is a stand-in. Set to false once Muskan's real scan is added. */
	placeholder: boolean;
	/** Layout hint so the grid doesn't feel uniform. */
	aspect: "portrait" | "landscape" | "square";
	tilt: number;
}

export const categories: ("All Artwork" | ArtCategory)[] = [
	"All Artwork",
	"Realistic Portraits",
	"Graphite Sketches",
	"Charcoal Drawings",
	"Figure Studies",
	"Experimental Art",
];

// PLACEHOLDER entries: swap `image`, titles and descriptions for the artist's real work.
export const artworks: Artwork[] = [
	{
		id: "a1",
		title: "Placeholder Portrait I",
		image: "/artworks/placeholder-1.webp",
		category: "Realistic Portraits",
		medium: "Graphite on paper",
		description: "Replace with a real portrait scan and description.",
		placeholder: true,
		aspect: "portrait",
		tilt: -1.2,
	},
	{
		id: "a2",
		title: "Placeholder Study II",
		image: "/artworks/placeholder-2.webp",
		category: "Graphite Sketches",
		medium: "Graphite pencil",
		description: "Replace with a real graphite sketch.",
		placeholder: true,
		aspect: "landscape",
		tilt: 0.8,
	},
	{
		id: "a3",
		title: "Placeholder Charcoal III",
		image: "/artworks/placeholder-3.webp",
		category: "Charcoal Drawings",
		medium: "Charcoal on paper",
		description: "Replace with a real charcoal drawing.",
		placeholder: true,
		aspect: "square",
		tilt: -0.6,
	},
	{
		id: "a4",
		title: "Placeholder Figure IV",
		image: "/artworks/placeholder-4.webp",
		category: "Figure Studies",
		medium: "Graphite & charcoal",
		description: "Replace with a real figure study.",
		placeholder: true,
		aspect: "portrait",
		tilt: 1.4,
	},
	{
		id: "a5",
		title: "Placeholder Portrait V",
		image: "/artworks/placeholder-5.webp",
		category: "Realistic Portraits",
		medium: "Graphite on paper",
		description: "Replace with a real portrait scan.",
		placeholder: true,
		aspect: "square",
		tilt: -1,
	},
	{
		id: "a6",
		title: "Placeholder Experiment VI",
		image: "/artworks/placeholder-6.webp",
		category: "Experimental Art",
		medium: "Mixed dry media",
		description: "Replace with a real experimental piece.",
		placeholder: true,
		aspect: "landscape",
		tilt: 0.5,
	},
];
