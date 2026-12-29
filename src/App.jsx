import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "./components/MainLayout";
import { AuthProvider } from "./context/AuthContext";
import MachairaChristmas from "./pages/christmas/MachairaChristmas";

// ==============================
// PAGES
// ==============================

// HOME
import Home from "./pages/home/Home";

// ABOUT
import About from "./pages/about/About";

// NEWSFEED
import Newsfeed from "./pages/newsfeed/NewsfeedPage";

// DEVOTIONAL
import Devotional from "./pages/devotional/Devotional";
import DevotionalReader from "./pages/devotional/DevotionalReader";
import PreviousDevotional from "./pages/devotional/PreviousDevotional";

// LEADERBOARD
import Leaderboard from "./pages/leaderboard/Leaderboard";

// DISCUSSION FORUM
import DiscussionForum from "./pages/discussionForum/DiscussionForum";
import DiscussionThread from "./pages/discussionForum/DiscussionThread";
import DiscussionNewPost from "./pages/discussionForum/DiscussionNewPost";

// CHURCH
import AboutChurch from "./pages/churchabout/AboutChurch";

// PARTNERSHIP
import Partnership from "./pages/partnership/Partnership";

// AUTH
import AuthPage from "./pages/auth/AuthPage";

// TESTIMONIALS
import Testimonials from "./pages/testimonials/Testimonials";

// SUBSCRIPTION
import Subscribe from "./pages/Subscribe";

// ANALYTICS
import AnalyticsDashboard from "./pages/AnalyticsDashboard";

// ==============================
// MAIN APPLICATION
// ==============================

function App() {

  // Show Christmas experience once per session
  const [showChristmas, setShowChristmas] = useState(() => {
    try {
      return !sessionStorage.getItem("machaira-christmas-seen");
    } catch {
      return true;
    }
  });

  // Close Christmas experience
  const closeChristmas = () => {
    try {
      sessionStorage.setItem(
        "machaira-christmas-seen",
        "true"
      );
    } catch {
      // Continue even if session storage is unavailable
    }

    setShowChristmas(false);
  };

  return (
    <AuthProvider>
      <BrowserRouter>

        {/* ==========================
            CHRISTMAS EXPERIENCE
        ========================== */}

        {showChristmas && (
          <MachairaChristmas
            onClose={closeChristmas}
          />
        )}

        {/* ==========================
            MAIN MACHAIRA WEBSITE
        ========================== */}

        <Routes>

          {/* Main Website Layout */}
          <Route element={<MainLayout />}>

            {/* Home */}
            <Route
              path="/"
              element={<Home />}
            />

            {/* About */}
            <Route
              path="/about"
              element={<About />}
            />

            {/* Devotional */}
            <Route
              path="/devotional"
              element={<Devotional />}
            />

            <Route
              path="/devotional/:id"
              element={<DevotionalReader />}
            />

            <Route
              path="/previous-devotionals"
              element={<PreviousDevotional />}
            />

            {/* Leaderboard */}
            <Route
              path="/leaderboard"
              element={<Leaderboard />}
            />

            {/* Church Blog */}
            <Route
              path="/newsfeed"
              element={<Newsfeed />}
            />

            <Route
              path="/aboutChurch"
              element={<AboutChurch />}
            />

            {/* Discussion Forum */}
            <Route
              path="/forum"
              element={<DiscussionForum />}
            />

            <Route
              path="/forum/new"
              element={<DiscussionNewPost />}
            />

            <Route
              path="/forum/:id"
              element={<DiscussionThread />}
            />

            {/* Partnership */}
            <Route
              path="/partnership"
              element={<Partnership />}
            />

            {/* Auth */}
            <Route
              path="/login"
              element={<AuthPage />}
            />

            {/* Testimonials */}
            <Route
              path="/testimonials"
              element={<Testimonials />}
            />

            {/* Subscription */}
            <Route
              path="/subscribe"
              element={<Subscribe />}
            />

            {/* Analytics */}
            <Route
              path="/analytics"
              element={<AnalyticsDashboard />}
            />

          </Route>

        </Routes>

      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;