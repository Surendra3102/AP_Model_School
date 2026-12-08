import { useRef, useState } from "react";
import { ArrowUpRight, GraduationCap, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";

const sections = [
  ["about", "About"], ["academics", "Academics"], ["facilities", "Facilities"],
  ["gallery", "Campus"], ["contact", "Contact"],
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  return (
    <header className="school-header" onKeyDown={event => {
      if (isOpen && event.key === "Escape") {
        setIsOpen(false);
        toggleRef.current?.focus();
      }
    }}>
      <a className="school-skip" href="#main-content">Skip to content</a>
      <nav className="school-wrap school-nav" aria-label="School navigation">
        <a href="#home" className="school-brand" onClick={() => setIsOpen(false)}>
          <span className="school-mark"><GraduationCap size={24} aria-hidden="true" /></span>
          AP Model School
        </a>
        <button type="button" ref={toggleRef} className="school-menu" aria-controls="school-navigation"
          aria-expanded={isOpen} aria-label={isOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setIsOpen(open => !open)}>
          {isOpen ? <X /> : <Menu />}
        </button>
        <div className="school-nav-links" id="school-navigation" data-open={isOpen}>
          {sections.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={() => setIsOpen(false)}>{label}</a>
          ))}
          <Link to="/login" className="school-nav-login" onClick={() => setIsOpen(false)}>
            School login <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
