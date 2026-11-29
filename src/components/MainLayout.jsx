
import { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import Navbar from "./Navbar";
import Footer from "./Footer";
import WelcomeModal from "./WelcomeModal";
import DevotionalOverlay from "./DevotionalOverlay";
import NewsletterAnnouncement from "./NewsletterAnnouncement";

import { getTodaysDevotional } from "../lib/devotionalService";
import { trackPageView } from "../lib/analytics";

import "./componentStylesheet/MainLayout.css";

function MainLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  // ==========================================
  // ANALYTICS TRACKING
  // ==========================================

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);


  // ==========================================
  // WELCOME MODAL
  // ==========================================

  const [showWelcomeModal] = useState(() => {
    if (typeof window === "undefined") return false;

    const isHomePage =
      location.pathname === "/" || location.pathname === "";

    const hasSeenWelcome = sessionStorage.getItem(
      "hasSeenWelcomeModal"
    );

    if (isHomePage && !hasSeenWelcome) {
      sessionStorage.setItem("hasSeenWelcomeModal", "true");
      return true;
    }

    return false;
  });

  // ==========================================
  // NAVIGATE TO SELECTED DEVOTIONAL
  // ==========================================

  const handleSelectEpisode = (episode) => {
    if (!episode?.id) return;

    navigate(`/devotional/${episode.id}`);
  };

  // ==========================================
  // FETCH TODAY'S DEVOTIONAL
  // ==========================================

  const handleTodayEpisode = async () => {
    try {
      const devotional = await getTodaysDevotional();

      if (devotional?.id) {
        navigate(`/devotional/${devotional.id}`);
      } else {
        console.warn("No devotional found for today.");
      }
    } catch (error) {
      console.error(
        "Error fetching today's devotional:",
        error
      );
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="app-layout">
      <Navbar />

      <main className="page-content">
        <Outlet />
      </main>

      <Footer />

      <DevotionalOverlay
        onReadDevotional={handleTodayEpisode}
      />

      {showWelcomeModal && (
        <WelcomeModal
          onSelectEpisode={handleSelectEpisode}
          onTodayEpisode={handleTodayEpisode}
        />
      )}

      <NewsletterAnnouncement />
    </div>
  );
}

MainLayout.displayName = "MainLayout";

export default MainLayout;
