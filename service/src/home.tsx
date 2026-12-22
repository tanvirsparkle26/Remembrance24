import React, { useState, useEffect } from "react";
import {
  Users,
  Compass,
  UserRoundPlus,
  BookOpen,
  PlusCircle,
  ChartNoAxesCombined,
  CloudCheck,
  Pause,
  Play,
} from "lucide-react";
import { Timer, Cards, Modal, fmt, label, route } from "./common";
const verses = [
  [
    "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
    "Surely in the remembrance of Allah do hearts find comfort.",
    "13:28",
  ],
  ["فَاذْكُرُونِي أَذْكُرْكُمْ", "So remember Me, and I will remember you.", "2:152"],
  [
    "يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا",
    "O believers, remember Allah often.",
    "33:41",
  ],
];
function Verse() {
  const [index, set] = useState(0),
    [playing, play] = useState(
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  useEffect(() => {
    if (playing) {
      const i = setInterval(() => set((x) => (x + 1) % verses.length), 12000);
      return () => clearInterval(i);
    }
  }, [playing]);
  const v = verses[index];
  return (
    <section
      className={"verse " + (playing ? "moving" : "")}
      aria-label="Qur’an verses"
    >
      <div className="quote" key={index}>
        <div lang="ar" dir="rtl">
          {v[0]}
        </div>
        <div className="translation">“{v[1]}”</div>
      </div>
      <div className="citation">
        <span>Qur’an {v[2]}</span>
        <div className="dots">
          {verses.map((v, i) => (
            <button
              key={i}
              aria-label={"Read Qur’an " + v[2]}
              aria-pressed={i === index}
              onClick={() => {
                set(i);
                play(false);
              }}
            />
          ))}
          <button
            aria-label={playing ? "Pause verses" : "Play verses"}
            onClick={() => play(!playing)}
          >
            {playing ? (
              <Pause size={12} fill="currentColor" />
            ) : (
              <Play size={12} fill="currentColor" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
export function How() {
  return (
    <section className="how" id="how">
      <div className="container">
        <h2>How it works</h2>
        <div className="steps">
          {[
            [
              UserRoundPlus,
              "Create an account",
              "Sign up with your email to save your progress.",
            ],
            [
              Users,
              "Join a community",
              "Choose one or more of the four daily challenges.",
            ],
            [
              BookOpen,
              "Begin reciting",
              "Read Darood Sharif or Zikr at your own pace.",
            ],
            [
              PlusCircle,
              "Count each recitation",
              "Tap the plus button once after each recitation.",
            ],
            [
              ChartNoAxesCombined,
              "Follow your progress",
              "See your daily count alongside the shared total.",
            ],
            [
              CloudCheck,
              "Return anytime",
              "Your saved count follows you across devices.",
            ],
          ].map(([Icon, title, body]: any) => (
            <div key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Home({ ctx }) {
  const { s } = ctx;
  const [choose, set] = useState(false);
  return (
    <>
      <section className="hero">
        <div className="scene" />
        <div className="container">
          <Verse />
          <h1>
            Together in Remembrance,
            <br />
            <em>United in Blessings.</em>
          </h1>
          <p>
            Join people around the world in completing collective Darood Sharif
            and Zikr challenges. Every recitation contributes to our shared
            daily goal.
          </p>
          <div className="actions">
            <button className="gold" onClick={() => set(true)}>
              <Users size={20} />
              Join a Challenge
            </button>
            <a className="btn glass" href="#communities">
              <Compass size={19} />
              Explore Communities
            </a>
          </div>
        </div>
      </section>
      <section className="container challenges" id="communities">
        <div className="line wrap sectionTitle">
          <h2>Daily Challenges</h2>
          {s && <Timer state={s} />}
        </div>
        {s ? <Cards state={s} /> : <p>Loading challenges…</p>}
      </section>
      <How />
      <div className="motto">
        Every contribution matters. Every remembrance brings us closer to our
        shared goal.
      </div>
      {choose && (
        <Modal title="Join a Challenge" close={() => set(false)}>
          <p>Choose a community to see today’s progress and begin.</p>
          {s?.groups
            .filter((g) => g.active)
            .map((g) => (
              <a className="option" key={g.id} href={"/community/" + g.id}>
                <img
                  width="64"
                  src={g.category === "darood" ? "/dome.svg" : "/kaaba.svg"}
                  alt=""
                />
                <b>{label(g)}</b>
                <span>{fmt(g.total)} today</span>
              </a>
            ))}
          <button className="plain" onClick={() => set(false)}>
            Cancel
          </button>
        </Modal>
      )}
    </>
  );
}
