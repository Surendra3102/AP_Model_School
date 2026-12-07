
import {
  BookOpen,
  GraduationCap,
  Users,
  Trophy,
  ArrowRight,
  Microscope,
  Monitor,
  Library,
  ShieldCheck
} from "lucide-react";

function Home() {
  const facilities = [
    {
      icon: <Library size={30} />,
      title: "Modern Library",
      description: "A learning environment that encourages reading and knowledge."
    },
    {
      icon: <Microscope size={30} />,
      title: "Science Laboratories",
      description: "Practical learning through scientific experiments."
    },
    {
      icon: <Monitor size={30} />,
      title: "Computer Education",
      description: "Technology education for a digital future."
    },
    {
      icon: <ShieldCheck size={30} />,
      title: "Student Support",
      description: "A supportive environment for every student."
    }
  ];

  return (
    <main>
      {/* Hero Section */}
      <section className="hero" id="home">
        <div className="hero-overlay">
          <div className="hero-content">
            <span className="hero-tag">
              WELCOME TO AP MODEL SCHOOL
            </span>

            <h1>
              Learn Today.
              <br />
              <span>Lead Tomorrow.</span>
            </h1>

            <p>
              Empowering young minds through quality education,
              knowledge, creativity and innovation.
            </p>

            <div className="hero-actions">
              <a href="#about" className="primary-btn">
                Explore Our School <ArrowRight size={18} />
              </a>

              <a href="/login" className="secondary-btn">
                School Login
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Welcome Section */}
      <section className="section about-section" id="about">
        <div className="section-heading">
          <span>ABOUT OUR SCHOOL</span>
          <h2>Education That Builds a Better Future</h2>
          <p>
            AP Model School aims to provide students with an
            environment where they can learn, grow and achieve
            their goals.
          </p>
        </div>

        <div className="about-grid">
          <div className="about-card">
            <BookOpen size={35} />
            <h3>Quality Education</h3>
            <p>Encouraging academic excellence and lifelong learning.</p>
          </div>

          <div className="about-card">
            <Users size={35} />
            <h3>Student Development</h3>
            <p>Supporting students in academic and personal growth.</p>
          </div>

          <div className="about-card">
            <Trophy size={35} />
            <h3>Achievements</h3>
            <p>Motivating students to discover and develop their talents.</p>
          </div>
        </div>
      </section>

      {/* Academics */}
      <section className="academics-section" id="academics">
        <div className="section-heading">
          <span>OUR ACADEMICS</span>
          <h2>Learning Beyond Classrooms</h2>
          <p>
            Building knowledge, confidence and practical skills
            through education.
          </p>
        </div>

        <div className="academic-content">
          <div>
            <GraduationCap size={42} />
            <h3>Academic Excellence</h3>
            <p>
              A learning-focused environment that encourages
              curiosity, discipline and achievement.
            </p>
          </div>

          <div>
            <BookOpen size={42} />
            <h3>Knowledge and Skills</h3>
            <p>
              Supporting students with learning opportunities
              and skill development.
            </p>
          </div>
        </div>
      </section>

      {/* Facilities */}
      <section className="section" id="facilities">
        <div className="section-heading">
          <span>SCHOOL FACILITIES</span>
          <h2>Facilities for Better Learning</h2>
        </div>

        <div className="facility-grid">
          {facilities.map((facility) => (
            <article className="facility-card" key={facility.title}>
              <div className="facility-icon">{facility.icon}</div>
              <h3>{facility.title}</h3>
              <p>{facility.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Gallery */}
      <section className="gallery-section" id="gallery">
        <div className="section-heading">
          <span>OUR CAMPUS</span>
          <h2>A Place to Learn and Grow</h2>
          <p>
            Discover our school environment and learning spaces.
          </p>
        </div>

        <img
          src="/images/school-entrance.png"
          alt="AP Model School entrance"
          className="gallery-image"
        />
      </section>

      {/* Contact */}
      <section className="contact-section" id="contact">
        <h2>Start Your Learning Journey With Us</h2>
        <p>
          Contact AP Model School for school information and
          admission enquiries.
        </p>
        <a href="mailto:school@example.com" className="primary-btn">
          Contact Our School
        </a>
      </section>
    </main>
  );
}

export default Home;
