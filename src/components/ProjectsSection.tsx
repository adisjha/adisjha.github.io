import React from "react";
import "../assets/styles/SectionTemplate.scss";
import ChessPuzzle from "./ChessPuzzle";

interface ProjectsSectionProps {
  thumbnail: string;
  mode: "light" | "dark";
}

function ProjectsSection({ mode, thumbnail }: ProjectsSectionProps) {
  return (
    <section
      id="projects"
      className={`section-template section-template--${mode}`}
    >
      <div className="section-template__inner">
        <header className="section-template__header">
          <h2>Projects</h2>
        </header>
        <article className="section-template__body epic-project">
          <div>
            <h3>EPIC</h3>
            <p>
              EPIC is a particle-in-cell library in C++ for simulating how
              charged particles and electromagnetic fields evolve together. I
              wrote its 2D and 3D kernels: a Boris particle pusher, cloud-in-cell
              charge deposition, a Poisson solver, and Yee-grid Maxwell solvers.
              It is optimized for performance, with the goal of running
              plasma simulations on modest hardware.
            </p>
            <p>
              The image shows electron phase space during the two-stream
              instability, where two beams moving in opposite directions drive
              a growing electric field that winds them into a vortex. EPIC
              reproduced the theoretical growth rate to within 0.5%.
            </p>
          </div>
          <figure>
            <img src={thumbnail} width={2000} height={2000} loading="lazy"
              alt="Electron phase space showing the two beams winding around one another" />
            <figcaption>Two-stream instability in phase space</figcaption>
          </figure>
        </article>
        <article className="section-template__body epic-project chess-project">
          <div>
            <h3>annihilator</h3>
            <p>
              annihilator is a chess engine I wrote from scratch in C++. I built
              its bitboard move generator (checked against perft counts), an
              alpha-beta search with a transposition table, quiescence search,
              and pruning, and a tapered evaluation of material, pawn structure,
              king safety, and piece activity. It also compiles to WebAssembly,
              so the engine runs directly in the browser.{" "}
              <span className="pub-links">[<a href="https://github.com/adisjha/annihilator" target="_blank" rel="noreferrer">source</a>]</span>
            </p>
            <p>
              Each puzzle comes from annihilator&rsquo;s own self-play games, and
              an exhaustive search confirmed that it has exactly one winning
              first move. The engine verifies each move you play and responds
              with the strongest defense.
            </p>
          </div>
          <ChessPuzzle />
        </article>
      </div>
    </section>
  );
}

export default ProjectsSection;

