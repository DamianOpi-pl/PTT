import './PageLayout.css';

/**
 * PageLayout — constrains page width and optionally renders
 * the right-rail AdSense column (desktop) and leaderboard (tablet).
 *
 * Props:
 *   showAd  — boolean, default false. Set true on the Transform page.
 *   children — page content
 */
export default function PageLayout({ children, showAd = false }) {
  return (
    <div className="page-layout">
      <div className="page-layout-content">
        {showAd && (
          <div className="page-layout-leaderboard">
            <div className="ad-slot ad-slot-leaderboard">
              {/* AdSense 728×90 — tablet fallback */}
            </div>
          </div>
        )}
        {children}
      </div>

      {showAd && (
        <aside className="page-layout-ad-rail">
          <div className="ad-rail-sticky">
            <div className="ad-slot ad-slot-rectangle">
              {/* AdSense 300×250 */}
            </div>
            <div className="ad-slot ad-slot-halfpage">
              {/* AdSense 300×600 — add script when traffic warrants */}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
