
import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { X, Check, ArrowUpRight, ArrowRight } from "lucide-react";
import devotionalImage from "../assets/images/seated.png";

export default function DevotionalOverlay({ onReadDevotional }) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSnoozed, setIsSnoozed] = useState(false);

  const snoozeTimer = useRef(null);

  const location = useLocation();

  // Pages permitted to display the invitation.
  const allowedPaths = [
    "/",
    "/about",
    "/newsfeed",
    "/aboutChurch",
    "/forum",
    "/forum/new",
    "/partnership",
    "/testimonials",
    "/subscribe",
  ];

  const isAllowedPage =
    allowedPaths.includes(location.pathname) ||
    /^\/forum\/[^/]+$/.test(location.pathname);

  // Initial appearance and route restrictions.
  useEffect(() => {
    if (snoozeTimer.current) {
      clearTimeout(snoozeTimer.current);
      snoozeTimer.current = null;
    }

    if (!isAllowedPage) {
      setIsVisible(false);
      setIsExpanded(false);
      setIsSnoozed(false);
      return;
    }

    const dismissedDate = localStorage.getItem(
      "devotional_prompt_dismissed_date"
    );

    if (dismissedDate === new Date().toDateString()) {
      setIsVisible(false);
      setIsExpanded(false);
      return;
    }

    setIsVisible(false);
    setIsExpanded(false);
    setIsSnoozed(false);

    const timer = setTimeout(() => {
      setIsVisible(true);
      setIsExpanded(false);
      setIsSnoozed(false);
    }, 120000);

    return () => clearTimeout(timer);
  }, [location.pathname, isAllowedPage]);

  // Automatically expand the invitation after 30 seconds.
  useEffect(() => {
    if (!isVisible || isExpanded || isSnoozed || !isAllowedPage) {
      return;
    }

    const timer = setTimeout(() => {
      setIsExpanded(true);
    }, 30000);

    return () => clearTimeout(timer);
  }, [isVisible, isExpanded, isSnoozed, isAllowedPage]);

  // Clear outstanding timers on unmount.
  useEffect(() => {
    return () => {
      if (snoozeTimer.current) {
        clearTimeout(snoozeTimer.current);
      }
    };
  }, []);

  // Dismiss for the rest of today.
  const dismissForToday = () => {
    localStorage.setItem(
      "devotional_prompt_dismissed_date",
      new Date().toDateString()
    );

    if (snoozeTimer.current) {
      clearTimeout(snoozeTimer.current);
      snoozeTimer.current = null;
    }

    setIsSnoozed(true);
    setIsVisible(false);
    setIsExpanded(false);
  };

  const handleYes = () => {
    dismissForToday();
  };

  // Navigate to the devotional.
  const handleRead = () => {
    if (snoozeTimer.current) {
      clearTimeout(snoozeTimer.current);
      snoozeTimer.current = null;
    }

    setIsVisible(false);
    setIsExpanded(false);
    setIsSnoozed(false);

    onReadDevotional?.();
  };

  // Minimize and remind again in two minutes.
  const handleClose = () => {
    setIsExpanded(false);
    setIsSnoozed(true);

    if (snoozeTimer.current) {
      clearTimeout(snoozeTimer.current);
    }

    snoozeTimer.current = setTimeout(() => {
      const dismissedDate = localStorage.getItem(
        "devotional_prompt_dismissed_date"
      );

      if (
        dismissedDate !== new Date().toDateString() &&
        isAllowedPage
      ) {
        setIsVisible(true);
        setIsSnoozed(false);
        setIsExpanded(true);
      }

      snoozeTimer.current = null;
    }, 120000);
  };

  const handleOpen = () => {
    if (snoozeTimer.current) {
      clearTimeout(snoozeTimer.current);
      snoozeTimer.current = null;
    }

    setIsSnoozed(false);
    setIsExpanded(true);
  };

  if (!isVisible || !isAllowedPage) return null;

  return (
    <>
      <style>{`
        @keyframes machairaInvitationIn {
          from {
            opacity: 0;
            transform: translateY(22px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes machairaImageIn {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .machaira-invitation-in {
          animation: machairaInvitationIn 0.65s cubic-bezier(.16,1,.3,1) both;
        }

        .machaira-image-in {
          animation: machairaImageIn 0.8s 0.1s ease both;
        }

        .machaira-invitation {
          box-shadow: 0 24px 80px rgba(36, 15, 17, 0.22);
        }

        @media (prefers-reduced-motion: reduce) {
          .machaira-invitation-in,
          .machaira-image-in {
            animation: none;
          }
        }
      `}</style>

      {/* COLLAPSED INVITATION */}
      {!isExpanded ? (
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Open today's Machaira devotional invitation"
          title="Today's devotional"
          className="
            machaira-invitation-in
            fixed bottom-5 right-4 z-50
            flex items-center gap-3
            rounded-full
            border border-[#E9DCCB]
            bg-[#FCF8F1]
            py-2 pl-2 pr-5
            text-left
            shadow-[0_10px_35px_rgba(48,25,23,0.15)]
            transition-all duration-300
            hover:-translate-y-1 hover:shadow-xl
            sm:bottom-7 sm:right-7
          "
        >
          <div className="relative flex h-[57px] w-[57px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#76252B]">
            <img
              src={devotionalImage}
              alt=""
              aria-hidden="true"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="min-w-0">
            <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#A17C50]">
              Today's Feast
            </span>

            <span className="mt-1 block text-[15px] font-semibold text-[#382526]">
              A word for today
            </span>
          </div>

          <div className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#76252B] text-[#FFF9F1]">
            <ArrowUpRight size={16} />
          </div>
        </button>
      ) : (
        /* EXPANDED INVITATION */
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Today's Machaira devotional invitation"
          className="
            machaira-invitation
            machaira-invitation-in
            fixed bottom-3 left-3 right-3 z-50
            max-h-[calc(100dvh-1.5rem)]
            overflow-y-auto
            rounded-[24px]
            bg-[#FBF7F0]
            text-[#332526]
            sm:bottom-6 sm:left-auto sm:right-6
            sm:w-[460px]
            lg:bottom-8 lg:right-8 lg:w-[510px]
          "
        >
          {/* BURGUNDY EDITORIAL SECTION */}
          <div className="relative overflow-hidden rounded-t-[24px] bg-[#641E27] px-6 pb-6 pt-6 sm:px-8 sm:pt-7">

            <button
              type="button"
              onClick={handleClose}
              aria-label="Remind me again in two minutes"
              title="Remind me in two minutes"
              className="
                absolute right-4 top-4 z-30
                flex h-9 w-9 items-center justify-center
                rounded-full bg-white/10
                text-white/90
                transition-colors hover:bg-white/20
              "
            >
              <X size={17} />
            </button>

            <div className="relative z-10">

              {/* BRANDING */}
              <div className="pt-1">
                <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-[#E4C99D]">
                  Machaira Daily Invitation
                </span>
              </div>

              {/* MAIN CONTENT */}
              <div className="mt-7 flex items-center">

                <div className="relative z-20 w-[62%] pb-1">
                  <h2 className="max-w-[280px] text-[21px] font-semibold leading-[1.12] tracking-[-0.04em] text-[#FFF9F0] sm:text-[24px]">
                    Have you read today's devotional?
                  </h2>

                  <p className="mt-4 max-w-[260px] text-[12px] leading-[1.8] text-[#E8D7CE] sm:text-[13px]">
                    Before you face the world, hear from the One who holds it all together.
                    Today has its own challenges. Don't walk into it empty. God left you a word on the table!
                  </p>
                </div>

                {/* IMAGE COMPOSITION */}
                <div className="relative -mr-4 flex h-[205px] w-[42%] shrink-0 items-center justify-center sm:-mr-5 sm:h-[230px]">
                  <div className="absolute h-[155px] w-[155px] rounded-full bg-[#A65C53]/20 blur-2xl" />

                  <img
                    src={devotionalImage}
                    alt=""
                    aria-hidden="true"
                    className="
                      machaira-image-in
                      relative z-10
                      h-full w-full
                      object-contain
                      drop-shadow-[0_12px_18px_rgba(0,0,0,0.24)]
                    "
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ACTION SECTION */}
          <div className="px-6 pb-6 pt-5 sm:px-8 sm:pb-7">

            <div className="flex flex-col gap-3 sm:flex-row">

              <button
                type="button"
                onClick={handleYes}
                className="
                  flex min-h-[50px] flex-1
                  items-center justify-center gap-2
                  rounded-xl border border-[#E5DAD0]
                  bg-white px-4 py-3
                  text-xs font-semibold text-[#655650]
                  transition-colors hover:bg-[#F6EEE7]
                  sm:text-[13px]
                "
              >
                <Check size={15} strokeWidth={2.2} />
                Yes, I have
              </button>

              <button
                type="button"
                onClick={handleRead}
                className="
                  group flex min-h-[50px] flex-[1.25]
                  items-center justify-center gap-2.5
                  rounded-xl bg-[#76252B]
                  px-4 py-3
                  text-xs font-semibold text-[#FFF9F1]
                  shadow-[0_5px_14px_rgba(118,37,43,0.16)]
                  transition-all duration-200
                  hover:bg-[#5F1B21]
                  sm:text-[13px]
                "
              >
                No, take me there

                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </button>

            </div>
          </div>
        </div>
      )}
    </>
  );
}
