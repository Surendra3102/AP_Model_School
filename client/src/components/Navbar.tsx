
import { useState } from "react";
import { Menu, X, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom"

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  const links = [
    "Home",
    "About",
    "Academics",
    "Facilities",
    "Gallery",
    "Contact"
  ];

  return (
    <nav className="navbar">
      <a href="#home" className="brand">
        <GraduationCap size={38} />
        <span>
          <strong>AP MODEL SCHOOL</strong>
          <small>Learn • Grow • Achieve</small>
        </span>
      </a>

      <button
        className="menu-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle navigation"
      >
        {isOpen ? <X /> : <Menu />}
      </button>

      <div className={`nav-links ${isOpen ? "active" : ""}`}>
        {links.map((link) => (
          <a
            key={link}
            href={`#${link.toLowerCase()}`}
            onClick={() => setIsOpen(false)}
          >
            {link}
          </a>
        ))}

        <Link
            to="/login"
            className="login-btn"
            onClick={() => setIsOpen(false)}
        >
        Login
        </Link>

      </div>
    </nav>
  );
}

export default Navbar;
