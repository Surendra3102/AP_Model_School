import { useState } from "react";
import { ArrowRight, BookOpen, GraduationCap, Library, Microscope, Monitor, ShieldCheck, Trophy, Users } from "lucide-react";
import CampusStory from "../components/CampusStory";
import CampusVisual from "../components/CampusVisual";

const campusLocations = [
  { label: "School entrance", src: "/images/school-entrance.png", alt: "Entrance to the AP Model School campus", heading: "AP Model School", description: "An environment where students build knowledge, discover their strengths and grow in confidence." },
  { label: "Science laboratory", src: "/images/school-science-lab.png", alt: "Science laboratory with sinks, microscopes and experiment benches", heading: "Put curiosity to work.", description: "Explore ideas from the classroom through observation and hands-on experiments." },
  { label: "Library", src: "/images/school-library.png", alt: "Library with bookshelves and students reading at study tables", heading: "Find your next great read.", description: "Browse the shelves, find a quiet place to study, or work through a new idea together." },
  { label: "Games ground", src: "/images/school-games-ground.png", alt: "Games ground with a running track, outdoor courts and students playing football", heading: "Play as a team.", description: "Build confidence and teamwork on the track, courts and playing field." },
];

const learning = [
  { icon: BookOpen, title: "Quality education", description: "Build a strong academic foundation and the confidence to keep learning." },
  { icon: Users, title: "Student development", description: "Grow through collaboration and opportunities for personal development." },
  { icon: Trophy, title: "Achievements", description: "Discover talents, set goals and celebrate progress." },
];

const facilities = [
  { icon: Library, title: "Library", description: "A quiet space to read, discover and study." },
  { icon: Microscope, title: "Science laboratories", description: "Explore scientific ideas through hands-on experiments." },
  { icon: Monitor, title: "Computer education", description: "Build practical skills for a digital world." },
  { icon: ShieldCheck, title: "Student support", description: "A supportive environment for every learner." },
];

export default function Home() {
  const [locationIndex, setLocationIndex] = useState(0);
  const location = campusLocations[locationIndex];
  const contactEmail = import.meta.env.VITE_SCHOOL_CONTACT_EMAIL?.trim();

  return (
    <main className="school-home" id="main-content" tabIndex={-1}>
      <CampusStory chapters={campusLocations} />

      <div className="school-wrap school-journey">
        <section className="school-chapter" id="about">
          <header className="school-section-head school-reveal">
            <p className="school-kicker">About our school</p>
            <h2>A place to learn and grow.</h2>
            <p>AP Model School helps students develop their abilities and work toward their goals.</p>
          </header>
          <div className="school-learning school-reveal">
            {learning.map(({ icon: Icon, title, description }) => (
              <article key={title}>
                <Icon size={25} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="school-chapter school-academics" id="academics">
          <div className="school-academic-panel school-reveal">
            <header className="school-section-head">
              <p className="school-kicker">Academics</p>
              <h2>Learning beyond the classroom.</h2>
            </header>
            <div className="school-academic-list">
              <article>
                <GraduationCap size={24} aria-hidden="true" />
                <div><h3>Academic excellence</h3><p>Develop curiosity, discipline and confidence in the classroom.</p></div>
              </article>
              <article>
                <BookOpen size={24} aria-hidden="true" />
                <div><h3>Knowledge and skills</h3><p>Apply classroom learning through practice and exploration.</p></div>
              </article>
            </div>
          </div>
        </section>

        <section className="school-chapter" id="facilities">
          <header className="school-section-head school-reveal">
            <p className="school-kicker">Facilities</p>
            <h2>Spaces that support learning.</h2>
          </header>
          <div className="school-facilities school-reveal">
            {facilities.map(({ icon: Icon, title, description }) => (
              <article key={title}>
                <span className="school-facility-icon"><Icon size={24} aria-hidden="true" /></span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="school-chapter" id="gallery">
          <header className="school-section-head school-reveal">
            <p className="school-kicker">Our campus</p>
            <h2>Explore the campus.</h2>
          </header>
          <div className="campus-location-controls" role="group" aria-label="Choose a campus location">
            {campusLocations.map(({ label }, index) => (
              <button key={label} type="button" aria-pressed={locationIndex === index}
                onClick={() => setLocationIndex(index)}>{label}</button>
            ))}
          </div>
          <CampusVisual key={location.src} src={location.src} alt={location.alt}
            caption={location.label} />
        </section>

        <section className="school-chapter school-contact school-reveal" id="contact">
          <div className="school-section-head">
            <p className="school-kicker">Contact</p>
            <h2>School and admissions enquiries</h2>
            {!contactEmail && <p>Visit the school office for information about admissions and school activities.</p>}
          </div>
          {contactEmail && <a className="school-button school-button-dark" href={`mailto:${contactEmail}`}>Email the school <ArrowRight size={18} aria-hidden="true" /></a>}
        </section>
      </div>
    </main>
  );
}
