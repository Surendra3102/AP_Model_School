import { ArrowUp } from "lucide-react";

export default function Footer() {
  return (
    <footer className="school-footer">
      <div className="school-wrap school-footer-content">
        <div>
          <strong>AP Model School</strong>
          <p>? {new Date().getFullYear()} AP Model School</p>
        </div>
        <a href="#home">Back to top <ArrowUp size={17} aria-hidden="true" /></a>
      </div>
    </footer>
  );
}
