export type Film = {
  src: string;
  wallpaper: string;
  title: string;
};

function film(index: number, title: string): Film {
  const id = String(index).padStart(2, "0");
  return {
    src: `/images/${id}.webp`,
    wallpaper: `/modal/${id}.webp`,
    title,
  };
}

export const FILMS: Film[] = [
  film(1, "Avengers: Doomsday"),
  film(2, "Spider-Man: Brand New Day"),
  film(3, "The Debut"),
  film(4, "Dune: Part Three"),
  film(5, "Supergirl"),
  film(6, "The Super Mario Galaxy Movie"),
  film(7, "Toy Story 5"),
  film(8, "Shrek 5"),
  film(9, "Moana"),
  film(10, "Minions & Monsters"),
  film(11, "The Mandalorian and Grogu"),
  film(12, "Project Hail Mary"),
  film(13, "The Devil Wears Prada 2"),
  film(14, "Scream 7"),
  film(15, "Mortal Kombat II"),
  film(16, "Street Fighter"),
  film(17, "Clayface"),
  film(18, "Masters of the Universe"),
  film(19, "The Hunger Games: Sunrise on the Reaping"),
  film(20, "28 Years Later: The Bone Temple"),
];
