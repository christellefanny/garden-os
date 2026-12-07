import styles from "./LandingProductPreview.module.css";

const sampleDates = [
  { day: "APR 18", title: "Check seed-starting supplies", tag: "Saved task" },
  { day: "MAY 15", title: "Estimated last spring frost", tag: "Planning date" },
  { day: "MAY 29", title: "Review tomato transplant timing", tag: "Suggestion" },
];

export default function LandingProductPreview() {
  return (
    <section id="planner-preview" className={styles.preview} aria-labelledby="planner-preview-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>A look inside · Sample garden</p>
        <h2 id="planner-preview-title" className="seasonal-heading">See what you can plan</h2>
        <p>Sketch beds to your dimensions, look up estimated local frost dates, and see how long plants take to harvest or bloom.</p>
      </div>
      <div className={styles.panels}>
        <figure className={styles.panel}>
          <div className={styles.panelHead}><h3>Bed layout canvas</h3><span>Plan &amp; Design</span></div>
          <svg viewBox="0 0 480 210" className={styles.canvas} role="img" aria-label="Sample layout with an eight by four foot vegetable bed, a two foot path, and two patio pots.">
            <defs><pattern id="landing-bed-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" className={styles.grid} /></pattern></defs>
            <rect width="480" height="210" className={styles.ground} />
            <rect width="480" height="210" fill="url(#landing-bed-grid)" />
            <rect x="35" y="34" width="193" height="96" rx="10" className={styles.bed} />
            <path d="M83 39V125M131 39V125M180 39V125M40 82H223" className={styles.bedLines} />
            <rect x="68" y="63" width="127" height="37" rx="8" className={styles.label} />
            <text x="131.5" y="86" textAnchor="middle">8 × 4 ft bed</text>
            <rect x="264" y="18" width="49" height="174" rx="9" className={styles.path} />
            <path d="M288 26v158" className={styles.pathLine} />
            <rect x="244" y="144" width="89" height="36" rx="8" className={styles.label} />
            <text x="288.5" y="167" textAnchor="middle">2 ft path</text>
            <circle cx="377" cy="65" r="22" className={styles.pot} />
            <circle cx="424" cy="65" r="22" className={styles.pot} />
            <circle cx="377" cy="65" r="12" className={styles.bed} />
            <circle cx="424" cy="65" r="12" className={styles.bed} />
            <rect x="355" y="101" width="92" height="34" rx="8" className={styles.label} />
            <text x="401" y="123" textAnchor="middle">Patio pots</text>
          </svg>
          <figcaption>Set bed dimensions and leave room to move between beds and pots.</figcaption>
        </figure>
        <figure className={styles.panel}>
          <div className={styles.panelHead}><h3>Frost-aware calendar</h3><span>Calendar</span></div>
          <ol className={styles.schedule} aria-label="Example spring garden schedule">
            {sampleDates.map(({day,title,tag}) => <li key={day}><span className={styles.date}>{day}</span><div><strong>{title}</strong><small>{tag}</small></div></li>)}
          </ol>
          <figcaption>Keep planning estimates, planting suggestions, and your own tasks together. Dates shown are examples, not a forecast.</figcaption>
        </figure>
      </div>
    </section>
  );
}
