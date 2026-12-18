/**
 * Footer Component
 */
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <p className="footer-text">
          Autor:{' '} 
          <a
            href="https://github.com/DamianOpi-pl"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            Damian Opioła <i className="fa-brands fa-github"></i>
          </a>
        </p>
      </div>
    </footer>
  );
}
