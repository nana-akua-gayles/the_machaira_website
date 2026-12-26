import {
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import gsap from "gsap";

const SANTA_IMAGE = "/machaira-santa-cutout.png";
const FLYER_IMAGE = "/machaira-christmas-flyer.jpg";

const SNOW_COUNT = 65;

// Generate consistent snowflake properties.
const snowflakes = Array.from(
  { length: SNOW_COUNT },
  (_, index) => ({
    id: index,
    left: `${(index * 37) % 100}%`,
    size: 2 + ((index * 7) % 5),
    duration: 6 + ((index * 3) % 9),
    delay: -((index * 5) % 15),
    opacity: 0.35 + ((index * 11) % 60) / 100,
  })
);

export default function MachairaChristmas() {
  const sceneRef = useRef(null);
  const santaRef = useRef(null);
  const flyerRef = useRef(null);
  const ropeRef = useRef(null);
  const timelineRef = useRef(null);

  const [santaLoaded, setSantaLoaded] = useState(false);
  const [flyerLoaded, setFlyerLoaded] = useState(false);
  const [finished, setFinished] = useState(false);

  const imagesReady = santaLoaded && flyerLoaded;

  useLayoutEffect(() => {
    if (!imagesReady) return;

    const scene = sceneRef.current;
    const santa = santaRef.current;
    const flyer = flyerRef.current;
    const rope = ropeRef.current;

    if (!scene || !santa || !flyer || !rope) return;

    let timeline;

    const ctx = gsap.context(() => {
      const sceneWidth = scene.clientWidth;
      const sceneHeight = scene.clientHeight;

      const isMobile = sceneWidth < 768;

      // Preserve the original image proportions.
      const flyerRatio =
        flyer.naturalWidth / flyer.naturalHeight;

      const santaRatio =
        santa.naturalWidth / santa.naturalHeight;

      // Responsive flyer dimensions.
      const flyerWidth = Math.min(
        sceneWidth * (isMobile ? 0.78 : 0.48),
        sceneHeight * 0.49 * flyerRatio,
        440
      );

      const flyerHeight = flyerWidth / flyerRatio;

      // Responsive Father Christmas dimensions.
      const santaWidth = Math.min(
        sceneWidth * (isMobile ? 0.48 : 0.3),
        sceneHeight * 0.34 * santaRatio,
        280
      );

      const santaHeight = santaWidth / santaRatio;

      const centerX = sceneWidth / 2;

      // Final flyer position.
      const finalFlyerY = sceneHeight * 0.025;

      // Final Santa position.
      const finalSantaY =
        finalFlyerY + flyerHeight + 16;

      // Initial Santa position.
      const initialSantaY =
        finalSantaY - sceneHeight * 0.025;

      /*
       * The rope in the supplied Santa image
       * begins at approximately 47% of its width.
       *
       * Align the connecting rope with that point.
       */
      const ropeAnchor = 0.47;

      const santaX =
        centerX - santaWidth * ropeAnchor;

      const flyerX =
        centerX - flyerWidth / 2;

      // Animation state.
      const motion = {
        flyerY: -flyerHeight - 30,
        santaY: initialSantaY,
        santaRotation: 0,
        santaX: 0,
      };

      /*
       * Render all elements together.
       *
       * The rope is recalculated on every animation
       * frame so it never separates from the flyer
       * or the Father Christmas image.
       */
      const renderScene = () => {
        const santaTop = motion.santaY;

        const flyerBottom =
          motion.flyerY + flyerHeight;

        const ropeTop = Math.max(0, flyerBottom);

        const ropeHeight = Math.max(
          0,
          santaTop - ropeTop + 2
        );

        gsap.set(flyer, {
          width: flyerWidth,
          height: flyerHeight,
          left: flyerX,
          top: motion.flyerY,
          visibility: "visible",
        });

        gsap.set(santa, {
          width: santaWidth,
          height: santaHeight,
          left: santaX + motion.santaX,
          top: santaTop,
          rotation: motion.santaRotation,
          transformOrigin: "47% 0%",
          visibility: "visible",
        });

        gsap.set(rope, {
          left: centerX - 4,
          top: ropeTop,
          width: 8,
          height: ropeHeight,
          visibility: "visible",
        });
      };

      renderScene();

      timeline = gsap.timeline({
        defaults: {
          ease: "power2.inOut",
        },

        onUpdate: renderScene,

        onComplete: () => {
          setFinished(true);
        },
      });

      timelineRef.current = timeline;

      // =====================================
      // SCENE 1: Santa prepares to pull
      // =====================================

      timeline.to(motion, {
        santaRotation: -4,
        santaX: -5,
        santaY: initialSantaY + 8,
        duration: 0.5,
        ease: "sine.inOut",
      });

      timeline.to(motion, {
        santaRotation: 2,
        santaX: 3,
        santaY: initialSantaY,
        duration: 0.35,
      });

      // =====================================
      // SCENE 2: First struggling pull
      // =====================================

      timeline.to(motion, {
        santaRotation: -9,
        santaX: -8,
        santaY: initialSantaY + 22,

        flyerY: -flyerHeight * 0.78,

        duration: 0.8,
        ease: "power2.in",
      });

      // Resistance and recoil.
      timeline.to(motion, {
        santaRotation: 4,
        santaX: 4,
        santaY: initialSantaY + 8,

        flyerY: -flyerHeight * 0.83,

        duration: 0.35,
        ease: "power2.out",
      });

      // =====================================
      // SCENE 3: Second pull
      // =====================================

      timeline.to(motion, {
        santaRotation: -11,
        santaX: -10,
        santaY: initialSantaY + 30,

        flyerY: -flyerHeight * 0.53,

        duration: 0.9,
        ease: "power2.inOut",
      });

      timeline.to(motion, {
        santaRotation: 3,
        santaX: 3,
        santaY: initialSantaY + 15,

        flyerY: -flyerHeight * 0.58,

        duration: 0.35,
      });

      // =====================================
      // SCENE 4: Third struggling pull
      // =====================================

      timeline.to(motion, {
        santaRotation: -12,
        santaX: -12,
        santaY: initialSantaY + 35,

        flyerY: -flyerHeight * 0.25,

        duration: 1,
        ease: "power2.inOut",
      });

      timeline.to(motion, {
        santaRotation: 5,
        santaX: 4,
        santaY: initialSantaY + 20,

        flyerY: -flyerHeight * 0.29,

        duration: 0.4,
      });

      // =====================================
      // SCENE 5: Final powerful pull
      // =====================================

      timeline.to(motion, {
        santaRotation: -10,
        santaX: -8,
        santaY: finalSantaY + 12,

        flyerY: finalFlyerY,

        duration: 1.1,
        ease: "power3.out",
      });

      // =====================================
      // SCENE 6: Gentle settling
      // =====================================

      timeline.to(motion, {
        santaRotation: 2,
        santaX: 0,
        santaY: finalSantaY,

        duration: 0.55,
        ease: "sine.inOut",
      });

      timeline.to(motion, {
        santaRotation: 0,
        santaX: 0,
        santaY: finalSantaY,

        duration: 0.4,
        ease: "sine.out",
      });

    }, sceneRef);

    return () => {
      timeline?.kill();
      ctx.revert();
    };

  }, [imagesReady]);

  // Replay the entire animation.
  const handleReplay = () => {
    if (!timelineRef.current) return;

    setFinished(false);
    timelineRef.current.restart();
  };

  return (
    <main
      ref={sceneRef}
      className="machaira-christmas-scene"
    >

      {/* Continuous snowfall */}
      <div
        className="christmas-snow"
        aria-hidden="true"
      >
        {snowflakes.map((flake) => (
          <span
            key={flake.id}
            className="snowflake"
            style={{
              left: flake.left,

              width: `${flake.size}px`,

              height: `${flake.size}px`,

              opacity: flake.opacity,

              animationDuration:
                `${flake.duration}s`,

              animationDelay:
                `${flake.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Realistic braided connecting rope */}
      <svg
        ref={ropeRef}
        className="christmas-rope"
        viewBox="0 0 8 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="ropeTexture"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect
              width="8"
              height="8"
              fill="#89613d"
            />

            <path
              d="M-2 0 L8 8 M6 0 L16 8"
              stroke="#cfa879"
              strokeWidth="3"
            />

            <path
              d="M-2 3 L8 11 M6 3 L16 11"
              stroke="#654328"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        <rect
          width="8"
          height="40"
          fill="url(#ropeTexture)"
        />
      </svg>

      {/* Original Machaira flyer */}
      <img
        ref={flyerRef}
        src={FLYER_IMAGE}
        alt="Machaira Christmas greeting"
        className="machaira-flyer"
        draggable={false}
        onLoad={() => setFlyerLoaded(true)}
        onError={() =>
          console.error("Christmas flyer failed to load")
        }
      />

      {/* Father Christmas */}
      <img
        ref={santaRef}
        src={SANTA_IMAGE}
        alt="Father Christmas pulling the rope"
        className="father-christmas"
        draggable={false}
        onLoad={() => setSantaLoaded(true)}
        onError={() =>
          console.error("Father Christmas failed to load")
        }
      />

      {/* Replay after the animation */}
      {finished && (
        <button
          type="button"
          className="christmas-replay"
          onClick={handleReplay}
        >
          Replay animation
        </button>
      )}

      <style>{`

        /* =========================
           MAIN SCENE
        ========================= */

        .machaira-christmas-scene {
          position: fixed;
          inset: 0;

          width: 100%;
          height: 100vh;
          height: 100dvh;

          overflow: hidden;
          background: transparent;

          isolation: isolate;
          z-index: 9999;

          pointer-events: none;
        }

        /* =========================
           FATHER CHRISTMAS
        ========================= */

        .father-christmas {
          position: absolute;

          display: block;

          max-width: none;

          object-fit: contain;

          visibility: hidden;

          z-index: 3;

          user-select: none;
          pointer-events: none;

          will-change: transform;

          filter: drop-shadow(
            0 5px 8px rgba(0, 0, 0, 0.15)
          );
        }

        /* =========================
           CHRISTMAS FLYER
        ========================= */

        .machaira-flyer {
          position: absolute;

          display: block;

          max-width: none;

          object-fit: contain;

          visibility: hidden;

          z-index: 2;

          user-select: none;
          pointer-events: none;

          border-radius: 8px;

          box-shadow:
            0 12px 35px rgba(0, 0, 0, 0.25);

          will-change: top;
        }

        /* =========================
           REALISTIC ROPE
        ========================= */

        .christmas-rope {
          position: absolute;

          visibility: hidden;

          z-index: 1;

          overflow: visible;

          pointer-events: none;

          filter: drop-shadow(
            1px 2px 2px rgba(0, 0, 0, 0.25)
          );
        }

        /* =========================
           FALLING SNOW
        ========================= */

        .christmas-snow {
          position: absolute;
          inset: 0;

          overflow: hidden;

          pointer-events: none;

          z-index: 4;
        }

        .snowflake {
          position: absolute;

          top: -15px;

          display: block;

          background: white;

          border-radius: 50%;

          box-shadow:
            0 0 5px rgba(255, 255, 255, 0.8),
            0 0 2px rgba(150, 170, 190, 0.5);

          animation-name: fallingSnow;

          animation-timing-function: linear;

          animation-iteration-count: infinite;

          will-change: transform;
        }

        @keyframes fallingSnow {

          0% {
            transform: translate3d(
              0,
              -20px,
              0
            );
          }

          50% {
            transform: translate3d(
              20px,
              50vh,
              0
            );
          }

          100% {
            transform: translate3d(
              -10px,
              110vh,
              0
            );
          }

        }

        /* =========================
           REPLAY BUTTON
        ========================= */

        .christmas-replay {
          position: absolute;

          bottom: 16px;
          right: 16px;

          z-index: 5;

          padding: 9px 16px;

          border: 1px solid
            rgba(255, 255, 255, 0.5);

          border-radius: 30px;

          background:
            rgba(20, 20, 20, 0.65);

          color: white;

          font-size: 13px;

          cursor: pointer;

          pointer-events: auto;

          backdrop-filter: blur(8px);
        }

        .christmas-replay:hover {
          background:
            rgba(20, 20, 20, 0.85);
        }

        @media (max-width: 768px) {

          .christmas-replay {
            bottom: 12px;
            right: 12px;

            font-size: 12px;
          }

        }

        @media (prefers-reduced-motion: reduce) {

          .snowflake {
            animation: none;
          }

        }

      `}</style>

    </main>
  );
}