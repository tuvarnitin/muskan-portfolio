interface NavigatorHints extends Navigator {
	deviceMemory?: number;
	connection?: { saveData?: boolean };
}

/** Low-memory / low-core / data-saver devices get the lightweight (still) portrait. */
export function shouldUseLite(): boolean {
	const n = navigator as NavigatorHints;
	return (
		(n.deviceMemory !== undefined && n.deviceMemory <= 2) ||
		(n.hardwareConcurrency !== undefined && n.hardwareConcurrency <= 2) ||
		n.connection?.saveData === true
	);
}
