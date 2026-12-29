import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

const BACKGROUND_IMAGE = "/christmas-background.jpg";
const SANTA_IMAGE = "/machaira-santa-cutout.png";
const FLYER_IMAGE = "/machaira-christmas-flyer.jpg";

const SNOW_COUNT = 110;

const snowflakes = Array.from(
  { length: SNOW_COUNT },
  (_, index) => ({
    id: index,
    left: `${(index * 37) % 100}%`,
    size: 2 + ((index * 7) % 6),
    duration: 5 + ((index * 3) % 8),
    delay: -((index * 5) % 15),
    opacity: 0.45 + ((index * 11) % 50) / 100,
    drift: -35 + ((index * 13) % 70),
  })
);

export default function MachairaChristmas({ onClose }) {
  const sceneRef = useRef(null);
  const santaRef = useRef(null);
  const flyerRef = useRef(null);
  const ropeRef = useRef(null);
  const timelineRef = useRef(null);
  const swingRef = useRef(null);

  const [name, setName] = useState("");
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [santaLoaded, setSantaLoaded] = useState(false);
  const [flyerLoaded, setFlyerLoaded] = useState(false);
  const [assetError, setAssetError] = useState(false);

  const imagesReady = santaLoaded && flyerLoaded;

  useLayoutEffect(() => {
    if (!imagesReady || !started) return;

    const scene = sceneRef.current;
    const santa = santaRef.current;
    const flyer = flyerRef.current;
    const rope = ropeRef.current;

    if (!scene || !santa || !flyer || !rope) return;

    let timeline;
    let swing;

    const ctx = gsap.context(() => {
      const sceneWidth = scene.clientWidth;
      const sceneHeight = scene.clientHeight;
      const isMobile = sceneWidth < 768;

      const flyerRatio =
        flyer.naturalWidth / flyer.naturalHeight;

      const santaRatio =
        santa.naturalWidth / santa.naturalHeight;

      const flyerWidth = Math.min(
        sceneWidth * (isMobile ? 0.88 : 0.55),
        sceneHeight * 0.51 * flyerRatio,
        650
      );

      const flyerHeight = flyerWidth / flyerRatio;

      const santaWidth = Math.min(
        sceneWidth * (isMobile ? 0.36 : 0.25),
        sceneHeight * 0.23 * santaRatio,
        230
      );

      const santaHeight = santaWidth / santaRatio;
      const centerX = sceneWidth / 2;
      const ropeAnchor = 0.47;
      const finalFlyerY = sceneHeight * 0.055;

      const finalSantaY =
        finalFlyerY + flyerHeight + sceneHeight * 0.025;

      const initialSantaY = finalSantaY;

      const santaX = centerX - santaWidth * ropeAnchor;
      const flyerX = centerX - flyerWidth / 2;

      const motion = {
        flyerY: -flyerHeight - 30,
        santaY: initialSantaY,
        santaRotation: 0,
        santaX: 0,
      };

      const renderScene = () => {
        const santaTop = motion.santaY;
        const flyerBottom = motion.flyerY + flyerHeight;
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

          swing = gsap.to(santa, {
            rotation: 7,
            duration: 2,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
            transformOrigin: "47% 0%",
          });

          swingRef.current = swing;
        },
      });

      timelineRef.current = timeline;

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

      timeline.to(motion, {
        santaRotation: -9,
        santaX: -8,
        santaY: initialSantaY + 22,
        flyerY: -flyerHeight * 0.78,
        duration: 0.8,
        ease: "power2.in",
      });

      timeline.to(motion, {
        santaRotation: 4,
        santaX: 4,
        santaY: initialSantaY + 8,
        flyerY: -flyerHeight * 0.83,
        duration: 0.35,
        ease: "power2.out",
      });

      timeline.to(motion, {
        santaRotation: -11,
        santaX: -10,
        santaY: initialSantaY + 30,
        flyerY: -flyerHeight * 0.53,
        duration: 0.9,
      });

      timeline.to(motion, {
        santaRotation: 3,
        santaX: 3,
        santaY: initialSantaY + 15,
        flyerY: -flyerHeight * 0.58,
        duration: 0.35,
      });

      timeline.to(motion, {
        santaRotation: -12,
        santaX: -12,
        santaY: initialSantaY + 35,
        flyerY: -flyerHeight * 0.25,
        duration: 1,
      });

      timeline.to(motion, {
        santaRotation: 5,
        santaX: 4,
        santaY: initialSantaY + 20,
        flyerY: -flyerHeight * 0.29,
        duration: 0.4,
      });

      timeline.to(motion, {
        santaRotation: -10,
        santaX: -8,
        santaY: finalSantaY + 12,
        flyerY: finalFlyerY,
        duration: 1.1,
        ease: "power3.out",
      });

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
      swing?.kill();
      ctx.revert();
    };
  }, [imagesReady, started]);

  const handleStart = (event) => {
    event.preventDefault();

    if (!name.trim() || !imagesReady) return;

    setStarted(true);
    setFinished(false);
  };

  const handleReplay = () => {
    if (!timelineRef.current) return;

    swingRef.current?.kill();

    setFinished(false);
    timelineRef.current.restart();
  };

  const handleSkip = () => {
    if (!started) {
      onClose?.();
      return;
    }

    timelineRef.current?.progress(1);
  };

  const handleContinue = () => {
    timelineRef.current?.kill();
    swingRef.current?.kill();
    onClose?.();
  };

  return (
    <div
      ref={sceneRef}
      className="machaira-christmas-scene"
    >
      <div className="christmas-background" />

      <div className="christmas-background-overlay" />

      <div
        className="christmas-snow"
        aria-hidden="true"
      >
        {snowflakes.map((flake) => (
          <span
            key={flake.id}
            className="christmas-snowflake"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--snow-drift": `${flake.drift}px`,
            }}
          />
        ))}
      </div>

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

      <img
        ref={flyerRef}
        src={FLYER_IMAGE}
        alt="Machaira Christmas greeting"
        className="machaira-flyer"
        draggable={false}
        onLoad={() => setFlyerLoaded(true)}
        onError={() => setAssetError(true)}
      />

      <img
        ref={santaRef}
        src={SANTA_IMAGE}
        alt="Father Christmas pulling the rope"
        className="father-christmas"
        draggable={false}
        onLoad={() => setSantaLoaded(true)}
        onError={() => setAssetError(true)}
      />

      {!started && (
        <div className="christmas-welcome">
          <div className="christmas-welcome-card">
            <div className="christmas-brand">
              MACHAIRA
            </div>

            <h1>A Christmas Surprise</h1>

            <p>
              A special Christmas message awaits you.
              Enter your name to begin.
            </p>

            <form onSubmit={handleStart}>
              <input
                type="text"
                placeholder="Enter your name"
                aria-label="Your name"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                maxLength={40}
                autoComplete="given-name"
                required
              />

              <button
                type="submit"
                className="christmas-start"
                disabled={!imagesReady || !name.trim()}
              >
                {assetError
                  ? "Images could not load"
                  : !imagesReady
                  ? "Loading surprise..."
                  : "Open My Surprise"}
              </button>
            </form>

            {assetError && (
              <p role="alert">
                The Christmas images could not load.
                Please refresh the page.
              </p>
            )}
          </div>
        </div>
      )}

      {finished && (
        <div
          className="christmas-greeting"
          aria-live="polite"
        >
          <h2>Merry Christmas, {name.trim()}!</h2>
          <p>From the Machaira family</p>
        </div>
      )}

      <div className="christmas-controls">
        {!started && (
          <button
            type="button"
            onClick={handleContinue}
          >
            Skip
          </button>
        )}

        {started && !finished && (
          <button
            type="button"
            onClick={handleSkip}
          >
            Skip Animation
          </button>
        )}

        {finished && (
          <>
            <button
              type="button"
              onClick={handleReplay}
            >
              ↻ Replay
            </button>

            <button
              type="button"
              className="christmas-continue"
              onClick={handleContinue}
            >
              Continue to Machaira
            </button>
          </>
        )}
      </div>

      <style>{`
        .machaira-christmas-scene {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100vh;
          height: 100dvh;
          overflow: hidden;
          background: #d5b48e;
          isolation: isolate;
          z-index: 999999;
          font-family: Arial, sans-serif;
          color: white;
        }

        .machaira-christmas-scene * {
          box-sizing: border-box;
        }

        .christmas-background {
          position: absolute;
          inset: 0;
          background-image: url("${BACKGROUND_IMAGE}");
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          z-index: 0;
        }

        .christmas-background-overlay {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at center,
            rgba(255, 230, 180, 0.03),
            rgba(60, 20, 10, 0.12)
          );
          pointer-events: none;
          z-index: 1;
        }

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
            0 6px 10px rgba(0,0,0,0.25)
          );
        }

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
            0 12px 35px rgba(0,0,0,0.3),
            0 0 20px rgba(255,210,130,0.25);
          will-change: top;
        }

        .christmas-rope {
          position: absolute;
          visibility: hidden;
          z-index: 1;
          overflow: visible;
          pointer-events: none;
          filter: drop-shadow(
            1px 2px 2px rgba(0,0,0,0.25)
          );
        }

        .christmas-snow {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 4;
        }

        .christmas-snowflake {
          position: absolute;
          top: -15px;
          display: block;
          background: #ffffff;
          border-radius: 50%;
          box-shadow:
            0 0 5px rgba(255,255,255,0.95),
            0 0 3px rgba(130,150,180,0.6);
          animation-name: machairaSnowfall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform;
        }

        @keyframes machairaSnowfall {
          0% {
            transform: translate3d(0, -20px, 0);
          }

          50% {
            transform: translate3d(
              var(--snow-drift), 55vh, 0
            );
          }

          100% {
            transform: translate3d(0, 115vh, 0);
          }
        }

        .christmas-welcome {
          position: absolute;
          inset: 0;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 20px;
          z-index: 10;
        }

        .christmas-welcome-card {
          width: min(440px, 92vw);
          padding: clamp(24px, 5vw, 44px);
          text-align: center;
          background: rgba(65, 10, 17, 0.92);
          border: 1px solid rgba(255,215,140,0.7);
          border-radius: 22px;
          box-shadow:
            0 20px 60px rgba(0,0,0,0.3),
            0 0 30px rgba(255,190,80,0.2);
          backdrop-filter: blur(12px);
          animation: christmasWelcome 0.8s ease both;
        }

        .christmas-brand {
          color: #f6d590;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 5px;
        }

        .christmas-welcome-card h1 {
          font-family: Georgia, serif;
          font-size: clamp(30px, 5vw, 46px);
          line-height: 1.1;
          color: #fff2d6;
          margin: 20px 0;
        }

        .christmas-welcome-card p {
          color: #f9e9d6;
          font-size: 16px;
          line-height: 1.6;
        }

        .christmas-welcome-card form {
          display: flex;
          flex-direction: column;
          gap: 14px;
          margin-top: 24px;
        }

        .christmas-welcome-card input {
          width: 100%;
          padding: 15px 18px;
          border-radius: 12px;
          border: 1px solid #e3bd78;
          background: white;
          color: #401219;
          font-size: 16px;
          outline: none;
        }

        .christmas-welcome-card input:focus {
          box-shadow:
            0 0 0 3px rgba(255,210,120,0.35);
        }

        .christmas-start {
          padding: 15px 20px;
          border: none;
          border-radius: 12px;
          background: linear-gradient(
            135deg,
            #f9e1a3,
            #d5a34d,
            #f4d895
          );
          color: #481b13;
          font-weight: 700;
          font-size: 16px;
          cursor: pointer;
        }

        .christmas-start:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @keyframes christmasWelcome {
          from {
            opacity: 0;
            transform: translateY(25px) scale(0.95);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .christmas-greeting {
          position: absolute;
          left: 50%;
          bottom: 78px;
          transform: translateX(-50%);
          width: min(90%, 650px);
          text-align: center;
          z-index: 10;
          pointer-events: none;
          animation: christmasGreeting 1s ease both;
        }

        .christmas-greeting h2 {
          font-family: Georgia, serif;
          font-size: clamp(22px, 4vw, 42px);
          color: #fff5dc;
          margin: 0;
          text-shadow:
            0 2px 5px #48120c,
            0 0 15px rgba(110,40,10,0.8);
        }

        .christmas-greeting p {
          margin: 5px 0 0;
          font-size: clamp(13px, 2vw, 19px);
          color: #fff3dc;
          text-shadow: 0 2px 5px #48120c;
        }

        @keyframes christmasGreeting {
          from {
            opacity: 0;
            transform: translate(-50%, 15px);
          }

          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }

        .christmas-controls {
          position: absolute;
          bottom: max(
            16px,
            env(safe-area-inset-bottom)
          );
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 10px;
          width: max-content;
          max-width: 95%;
          z-index: 20;
        }

        .christmas-controls button {
          padding: 12px 18px;
          border: 1px solid rgba(255,220,160,0.8);
          border-radius: 30px;
          background: rgba(65,10,17,0.9);
          color: #fff4db;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          backdrop-filter: blur(8px);
          transition: transform 0.2s ease;
        }

        .christmas-controls button:hover {
          transform: translateY(-2px);
        }

        .christmas-controls .christmas-continue {
          background: linear-gradient(
            135deg,
            #ffe3a1,
            #d5a34d
          );
          color: #42170e;
        }

        @media (max-width: 600px) {
          .christmas-background {
            background-position: center;
          }

          .christmas-welcome-card {
            padding: 25px;
          }

          .christmas-greeting {
            bottom: 75px;
          }

          .christmas-controls button {
            padding: 10px 13px;
            font-size: 12px;
          }
        }

        @media (max-height: 500px) and (orientation: landscape) {
          .christmas-welcome-card {
            padding: 16px 24px;
          }

          .christmas-welcome-card h1 {
            font-size: 26px;
            margin: 8px 0;
          }

          .christmas-welcome-card p {
            font-size: 14px;
            margin: 8px 0;
          }

          .christmas-welcome-card form {
            margin-top: 10px;
            gap: 8px;
          }

          .christmas-greeting {
            bottom: 58px;
          }

          .christmas-greeting h2 {
            font-size: 20px;
          }

          .christmas-greeting p {
            font-size: 12px;
          }

          .christmas-controls {
            bottom: 8px;
          }

          .christmas-controls button {
            padding: 8px 14px;
            font-size: 12px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .christmas-snowflake,
          .christmas-welcome-card,
          .christmas-greeting {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}