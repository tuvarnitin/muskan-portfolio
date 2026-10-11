"use client";

import { useId, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { site } from "@/lib/site";

const ARTWORK_TYPES = [
	"Realistic portrait",
	"Charcoal sketch",
	"Couple portrait",
	"Custom artwork",
	"Other",
] as const;
const BUDGETS = [
	"Not sure yet",
	"Under $100",
	"$100 – $250",
	"$250 – $500",
	"$500+",
] as const;

interface FormValues {
	name: string;
	email: string;
	type: (typeof ARTWORK_TYPES)[number] | "";
	budget: string;
	message: string;
}
type Errors = Partial<Record<keyof FormValues, string>>;
type Status = "idle" | "sending" | "success" | "error" | "unconfigured";

const EMPTY: FormValues = {
	name: "",
	email: "",
	type: "",
	budget: "",
	message: "",
};

function validate(v: FormValues): Errors {
	const e: Errors = {};
	if (!v.name.trim()) e.name = "Please tell me your name.";
	if (!v.email.trim()) e.email = "An email is needed so I can reply.";
	else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()))
		e.email = "That email doesn't look quite right.";
	if (!v.type) e.type = "Choose the kind of artwork.";
	if (v.message.trim().length < 10)
		e.message = "A few more words, at least 10 characters.";
	return e;
}

export function Contact() {
	const uid = useId();
	const [values, setValues] = useState<FormValues>(EMPTY);
	const [errors, setErrors] = useState<Errors>({});
	const [status, setStatus] = useState<Status>("idle");
	const [copied, setCopied] = useState(false);

	const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) =>
		setValues((p) => ({ ...p, [k]: val }));
	const summary = `Name: ${values.name}\nEmail: ${values.email}\nType: ${values.type}\nBudget: ${values.budget || "—"}\n\n${values.message}`;

	async function onSubmit(ev: FormEvent<HTMLFormElement>) {
		ev.preventDefault();
		const errs = validate(values);
		setErrors(errs);
		if (Object.keys(errs).length > 0) {
			const first = Object.keys(errs)[0];
			document.getElementById(`${uid}-${first}`)?.focus();
			return;
		}
		// Honest behaviour: with no backend configured nothing is sent, and the UI says so.
		if (!site.contactEndpoint) {
			setStatus("unconfigured");
			return;
		}
		setStatus("sending");
		try {
			const res = await fetch(site.contactEndpoint, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
				},
				body: JSON.stringify(values),
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			setStatus("success");
			setValues(EMPTY);
		} catch {
			setStatus("error");
		}
	}

	const field =
		"mt-1 w-full border-b-2 border-graphite/50 bg-transparent px-1 py-2 font-hand text-2xl text-charcoal placeholder:text-pencil/60 focus:border-charcoal focus:outline-none";
	const label = "text-xs font-medium uppercase tracking-widest text-pencil";
	const err = (k: keyof FormValues) =>
		errors[k] ? (
			<p
				id={`${uid}-${k}-err`}
				role="alert"
				className="mt-1 text-sm text-[#8a2f1d]"
			>
				{errors[k]}
			</p>
		) : null;
	const aria = (k: keyof FormValues) => ({
		"aria-invalid": errors[k] ? true : undefined,
		"aria-describedby": errors[k] ? `${uid}-${k}-err` : undefined,
	});

	return (
		<section
			id="contact"
			aria-labelledby="contact-title"
			className="paper-grain px-5 py-24 md:px-10"
		>
			<div className="paper-sheet mx-auto max-w-3xl rotate-[-0.4deg] px-6 py-10 md:px-14 md:py-14">
				<h2
					id="contact-title"
					className="font-serif text-4xl text-charcoal md:text-5xl"
				>
					Commission a Sketch
				</h2>
				<p className="hand mt-1 text-2xl text-pencil">
					Have a face in mind? Let&apos;s turn it into a sketch.
				</p>

				{status === "success" ? (
					<p
						role="status"
						className="mt-8 border-l-4 border-gold pl-4 text-lg"
					>
						Thank you. Your request was delivered and you&apos;ll hear back by
						email.
					</p>
				) : (
					<form
						onSubmit={onSubmit}
						noValidate
						className="mt-8 grid gap-6 md:grid-cols-2"
					>
						<div>
							<label
								htmlFor={`${uid}-name`}
								className={label}
							>
								Name
							</label>
							<input
								id={`${uid}-name`}
								className={field}
								autoComplete="name"
								value={values.name}
								onChange={(e) => set("name", e.target.value)}
								required
								{...aria("name")}
							/>
							{err("name")}
						</div>
						<div>
							<label
								htmlFor={`${uid}-email`}
								className={label}
							>
								Email
							</label>
							<input
								id={`${uid}-email`}
								type="email"
								className={field}
								autoComplete="email"
								value={values.email}
								onChange={(e) => set("email", e.target.value)}
								required
								{...aria("email")}
							/>
							{err("email")}
						</div>
						<div>
							<label
								htmlFor={`${uid}-type`}
								className={label}
							>
								Type of artwork
							</label>
							<select
								id={`${uid}-type`}
								className={field}
								value={values.type}
								onChange={(e) =>
									set("type", e.target.value as FormValues["type"])
								}
								required
								{...aria("type")}
							>
								<option value="">Choose…</option>
								{ARTWORK_TYPES.map((t) => (
									<option key={t}>{t}</option>
								))}
							</select>
							{err("type")}
						</div>
						<div>
							<label
								htmlFor={`${uid}-budget`}
								className={label}
							>
								Budget (optional)
							</label>
							<select
								id={`${uid}-budget`}
								className={field}
								value={values.budget}
								onChange={(e) => set("budget", e.target.value)}
							>
								<option value="">Prefer not to say</option>
								{BUDGETS.map((b) => (
									<option key={b}>{b}</option>
								))}
							</select>
						</div>
						<div className="md:col-span-2">
							<label
								htmlFor={`${uid}-message`}
								className={label}
							>
								Message
							</label>
							<textarea
								id={`${uid}-message`}
								rows={4}
								className={`${field} resize-y`}
								value={values.message}
								onChange={(e) => set("message", e.target.value)}
								required
								{...aria("message")}
							/>
							{err("message")}
						</div>

						<div
							className="md:col-span-2"
							aria-live="polite"
						>
							{status === "unconfigured" && (
								<div
									role="status"
									className="mb-4 border-l-4 border-gold pl-4 text-sm leading-relaxed"
								>
									<p>
										<strong>Not sent.</strong> This form isn&apos;t connected to
										an email service yet, so nothing was delivered. Copy your
										request and send it directly instead.
									</p>
									<button
										type="button"
										className="mt-2 min-h-11 underline"
										onClick={() =>
											void navigator.clipboard
												?.writeText(summary)
												.then(() => setCopied(true))
												.catch(() => setCopied(false))
										}
									>
										{copied ? "Copied" : "Copy my request"}
									</button>
								</div>
							)}
							{status === "error" && (
								<p
									role="alert"
									className="mb-4 border-l-4 border-[#8a2f1d] pl-4 text-sm"
								>
									Something went wrong and your message wasn&apos;t sent. Please
									try again in a moment.
								</p>
							)}
							<button
								type="submit"
								disabled={status === "sending"}
								className="flex min-h-12 items-center gap-2 rounded-sm bg-charcoal px-6 text-light hover:bg-graphite disabled:opacity-60"
							>
								{status === "sending" && (
									<Loader2
										size={16}
										className="animate-spin"
										aria-hidden
									/>
								)}
								{status === "sending" ? "Sending…" : "Send request"}
							</button>
						</div>
					</form>
				)}
			</div>
		</section>
	);
}
