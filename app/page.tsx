import { About } from "@/components/About";
import { AutographWall } from "@/components/AutographWall";
import { Compare } from "@/components/Compare";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { Gallery } from "@/components/Gallery";
import { Hero } from "@/components/Hero";
import { Intro } from "@/components/Intro";
import { Nav } from "@/components/Nav";
import { Playground } from "@/components/Playground";
import { ProcessReveal } from "@/components/ProcessReveal";
import { ToolsSection } from "@/components/Tools";

export default function Page() {
	return (
		<>
			<Intro />
			<Nav />
			<main id="main">
				<Hero />
				<ToolsSection />
				<About />
				<Gallery />
				<ProcessReveal />
				<Compare />
				<Playground />
				<AutographWall />
				<Contact />
			</main>
			<Footer />
		</>
	);
}
