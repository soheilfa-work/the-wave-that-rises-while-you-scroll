import Hero from "@/components/hero";
import { FILMS } from "@/lib/films";

export default function Home() {
  return (
    <>
      {FILMS.map((film, index) => (
        <link
          key={film.src}
          rel="preload"
          as="image"
          href={film.src}
          fetchPriority={index < 4 ? "high" : "auto"}
        />
      ))}
      <Hero />
      <div className="scroll-spacer" aria-hidden="true" />
    </>
  );
}
