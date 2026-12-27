import { Hero } from "@/components/hero";
import { FeaturedProjects } from "@/components/featured-projects";
import { ColorGradingShowcase } from "@/components/color-grading-showcase";

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedProjects />
      <ColorGradingShowcase />
    </>
  );
}
