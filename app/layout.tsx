import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import "@fontsource/caveat/400.css";
import "@fontsource/caveat/600.css";
import "./globals.css";
import { site } from "@/lib/site";
import Lenis from "lenis";
import SmoothScroll from "@/components/SmoothScroll";
// Initialize Lenis
export const metadata: Metadata = {
  title: `${site.name} — The Art of Imperfection`,
  description: "Portfolio of Muskan, a sketch artist working in graphite and charcoal. Every line has a story.",
};


export const viewport: Viewport = { themeColor: "#F2EBDD", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
		<html lang="en">
			<head>
				<link
					rel="preload"
					href="/portrait/portrait-color-intro.svg"
					as="image"
					type="image/svg+xml"
					fetchPriority="high"
				/>
				<style
					dangerouslySetInnerHTML={{
						__html:
							"@media(prefers-reduced-motion:reduce){.intro-overlay{display:none!important}}",
					}}
				/>
				{/* Some autofill/form extensions stamp buttons with `fdprocessedid` before React hydrates, which
            triggers a harmless hydration warning. Strip it as it appears (first few seconds only). */}
				<script
					dangerouslySetInnerHTML={{
						__html:
							"(function(){try{var o=new MutationObserver(function(l){l.forEach(function(m){if(m.target.removeAttribute)m.target.removeAttribute('fdprocessedid')})});o.observe(document,{attributes:true,subtree:true,attributeFilter:['fdprocessedid']});setTimeout(function(){o.disconnect()},6000)}catch(e){}})()",
					}}
				/>
			</head>
			<body>
				{/* Without JS the intro can never finish, so hide it. */}
				<noscript>
					<style>{`.intro-overlay{display:none!important}`}</style>
				</noscript>
				<a
					href="#main"
					className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-200 focus:bg-light focus:px-4 focus:py-2"
				>
					Skip to content
				</a>
				<SmoothScroll>{children}</SmoothScroll>
			</body>
		</html>
	);
}
