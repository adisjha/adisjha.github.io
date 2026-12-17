import React from "react";
import "../assets/styles/SectionTemplate.scss";

function ResearchSection({ mode }: { mode: "light" | "dark" }) {
  return <section id="research" className={`section-template section-template--${mode}`}>
    <div className="section-template__inner">
      <header className="section-template__header"><h2>Research</h2></header>
      <div className="section-template__body">
        <section id="publications" className="research-listings">
          <h3>Preprints, Publications &amp; Presentations</h3>
          <h4>Manuscripts</h4>
          <ol><li>Jha, A. S. &amp; Padovan, A., “The harmonic resolvent operator can expose the fundamental energy-transfer pathways in fluid flows.” <em>Journal of Fluid Mechanics</em> (2026). <span className="pub-status">under revision</span>{" "}<span className="pub-links">[<a href="/documents/harmonic-resolvent-energy-transfer.pdf">PDF</a>]</span></li></ol>
          <h4>Presentations</h4>
          <ol start={2}><li>Jha, A. S. &amp; Padovan, A., “Insights into energy-transfer mechanisms in fluid flows via the harmonic resolvent.” <em>APS Division of Fluid Dynamics</em> (2026). <span className="pub-status">presented</span>{" "}<span className="pub-links">[<a href="/documents/asjha_dfd26.pdf">slides</a>]</span></li></ol>
        </section>
      </div>
    </div>
  </section>;
}
export default ResearchSection;
