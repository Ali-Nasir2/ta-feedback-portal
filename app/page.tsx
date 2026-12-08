"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Section = "C" | "D" | "E";
type View = "home" | "feedback" | "login" | "dashboard";
type Rating = number | null;
type FeedbackForm = Record<Section, {
  overallRating: Rating;
  assessmentChecking: Rating;
  evaluationQuality: Rating;
  timeManagement: Rating;
  replySpeed: Rating;
  fairness: Rating;
  communicationQuality: Rating;
  comment: string;
}>;
type DashboardData = {
  taSection: Section;
  overallAverage: number | null;
  overallResponses: number;
  overallZeroResponses: number;
  overallNonZeroAverage: number | null;
  overallNonZeroResponses: number;
  bySection: Array<{ sourceSection: Section; average: number | null; responses: number; zeroResponses: number; nonZeroAverage: number | null; nonZeroResponses: number }>;
  detailRatings: Array<{ label: string; average: number | null; responses: number }>;
  comments: Array<{ sourceSection: Section; comment: string }>;
  responseDetails: Array<{
    sourceSection: Section;
    responseNumber: number;
    overallRating: number;
    assessmentChecking: number | null;
    evaluationQuality: number | null;
    timeManagement: number | null;
    replySpeed: number | null;
    fairness: number | null;
    communicationQuality: number | null;
    total: number | null;
    average: number | null;
  }>;
};
type PublicRatings = Record<Section, { average: number | null; responses: number }>;

const sections: Section[] = ["C", "D", "E"];
const detailMetrics: Array<{ key: "assessmentChecking" | "evaluationQuality" | "timeManagement" | "replySpeed" | "fairness" | "communicationQuality"; label: string }> = [
  { key: "assessmentChecking", label: "Quiz, assignment & assessment checking" },
  { key: "evaluationQuality", label: "Evaluation quality" },
  { key: "timeManagement", label: "Time management" },
  { key: "replySpeed", label: "Reply time" },
  { key: "fairness", label: "Fairness" },
  { key: "communicationQuality", label: "Communication quality" },
];
const blankFeedback = (): FeedbackForm => ({
  C: { overallRating: null, assessmentChecking: null, evaluationQuality: null, timeManagement: null, replySpeed: null, fairness: null, communicationQuality: null, comment: "" },
  D: { overallRating: null, assessmentChecking: null, evaluationQuality: null, timeManagement: null, replySpeed: null, fairness: null, communicationQuality: null, comment: "" },
  E: { overallRating: null, assessmentChecking: null, evaluationQuality: null, timeManagement: null, replySpeed: null, fairness: null, communicationQuality: null, comment: "" },
});

function Mark() {
  return <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

function Header({ onHome, right }: { onHome: () => void; right: string }) {
  return (
    <header className="site-header">
      <button className="brand" onClick={onHome} aria-label="TA Feedback home">
        <Mark /><span>TA / FEEDBACK</span>
      </button>
      <span className="header-label">{right}</span>
    </header>
  );
}

function PrivacyNote() {
  return <p className="privacy-note"><span className="privacy-dot" aria-hidden="true" />No names or roll numbers collected · submission times retained for integrity review</p>;
}

function RatingScale({ value, onChange, label, title, locked, onAttempt }: { value: Rating; onChange: (value: number) => void; label: string; title: string; locked: boolean; onAttempt: () => void }) {
  return (
    <div className="rating-block">
      <span className="field-label">{title} · 0–10</span>
      <div className={`rating-scale${locked ? " is-locked" : ""}`} role="radiogroup" aria-label={label} aria-disabled={locked}>
        {Array.from({ length: 11 }, (_, rating) => (
          <button
            key={rating}
            type="button"
            role="radio"
            aria-checked={value === rating}
            className={`rating-option${value === rating ? " selected" : ""}`}
            onClick={() => locked ? onAttempt() : onChange(rating)}
          >{rating}</button>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [sourceSection, setSourceSection] = useState<Section | "">("");
  const [feedback, setFeedback] = useState<FeedbackForm>(blankFeedback);
  const [status, setStatus] = useState("");
  const [blockedSection, setBlockedSection] = useState<Section | null>(null);
  const [showGuidance, setShowGuidance] = useState(false);
  const guidanceTimer = useRef<number | null>(null);
  const scrollEndHandler = useRef<(() => void) | null>(null);
  const scrollAttempt = useRef(0);
  const [busy, setBusy] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [publicRatings, setPublicRatings] = useState<PublicRatings>({
    C: { average: null, responses: 0 },
    D: { average: null, responses: 0 },
    E: { average: null, responses: 0 },
  });
  const [publicRatingsLoaded, setPublicRatingsLoaded] = useState(false);
  const [publicRatingsFailed, setPublicRatingsFailed] = useState(false);
  const [loginError, setLoginError] = useState("");

  const averages = useMemo(() => dashboard?.bySection ?? [], [dashboard]);
  const orderedSections = sourceSection ? [...sections.filter((section) => section !== sourceSection), sourceSection] : sections;

  async function loadDashboard() {
    const response = await fetch("/api/ta/dashboard", { cache: "no-store" });
    if (!response.ok) return false;
    const result = await response.json() as DashboardData;
    setDashboard(result);
    return true;
  }

  useEffect(() => {
    if (view !== "home") return;
    let active = true;
    setPublicRatingsLoaded(false);
    setPublicRatingsFailed(false);
    void fetch("/api/ratings/summary", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Ratings unavailable");
        return await response.json() as { ratings: Array<{ section: Section; average: number | null; responses: number }> };
      })
      .then((result) => {
        if (!active) return;
        const next: PublicRatings = {
          C: { average: null, responses: 0 },
          D: { average: null, responses: 0 },
          E: { average: null, responses: 0 },
        };
        for (const rating of result.ratings) next[rating.section] = { average: rating.average, responses: rating.responses };
        setPublicRatings(next);
        setPublicRatingsLoaded(true);
      })
      .catch(() => { if (active) setPublicRatingsFailed(true); });
    return () => { active = false; };
  }, [view]);

  useEffect(() => {
    if (view !== "dashboard") return;
    let active = true;
    void loadDashboard().then((ok) => {
      if (!ok && active) {
        setDashboard(null);
        setLoginError("Your session ended. Enter your TA access code again.");
        setView("login");
      }
    }).catch(() => {
      if (!active) return;
      setDashboard(null);
      setLoginError("Could not load your results. Please try signing in again.");
      setView("login");
    });
    const refreshTimer = window.setInterval(() => {
      if (active && document.visibilityState === "visible") {
        void loadDashboard().catch(() => {});
      }
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [view]);

  function openFeedback() {
    setStatus("");
    setBlockedSection(null);
    setView("feedback");
  }

  function selectSection(section: Section | "") {
    setSourceSection(section);
    setStatus("");
    setBlockedSection(null);
    setShowGuidance(false);
    if (guidanceTimer.current !== null) window.clearTimeout(guidanceTimer.current);
    if (scrollEndHandler.current) window.removeEventListener("scrollend", scrollEndHandler.current);
    scrollEndHandler.current = null;
    if (section) {
      const attempt = ++scrollAttempt.current;
      window.requestAnimationFrame(() => {
        document.getElementById(`ta-section-${section}`)?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        });
        const revealGuidance = () => {
          if (attempt !== scrollAttempt.current) return;
          if (guidanceTimer.current !== null) window.clearTimeout(guidanceTimer.current);
          if (scrollEndHandler.current) window.removeEventListener("scrollend", scrollEndHandler.current);
          guidanceTimer.current = null;
          scrollEndHandler.current = null;
          setShowGuidance(true);
        };
        scrollEndHandler.current = revealGuidance;
        window.addEventListener("scrollend", revealGuidance, { once: true });
        guidanceTimer.current = window.setTimeout(revealGuidance, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 250 : 1800);
      });
    } else {
      scrollAttempt.current++;
    }
  }

  function closeGuidance() {
    setShowGuidance(false);
    if (sourceSection) {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>(`#ta-section-${sourceSection} .rating-option`)?.focus();
      });
    }
  }

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceSection) {
      setStatus("Please select your section first.");
      return;
    }
    if (feedback[sourceSection].overallRating === null) {
      setStatus("Please complete all seven ratings for the TA in your section before submitting.");
      return;
    }
    if (detailMetrics.some((metric) => feedback[sourceSection][metric.key] === null)) {
      setStatus("Please complete all seven ratings for the TA in your section before submitting.");
      return;
    }
    setBusy(true);
    setStatus("");
    setBlockedSection(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sourceSection, feedback }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Your feedback could not be submitted.");
      setFeedback(blankFeedback());
      setSourceSection("");
      setStatus("Thank you. Your feedback has been submitted anonymously.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Your feedback could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const response = await fetch("/api/ta/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accessCode }),
      });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error || "The access code was not accepted.");
      }
      setAccessCode("");
      setView("dashboard");
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "The access code was not accepted.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/ta/logout", { method: "POST" });
    setDashboard(null);
    setLoginError("");
    setView("home");
  }

  return (
    <main className="page-shell">
      <Header onHome={() => { setStatus(""); setView("home"); }} right={view === "dashboard" ? "TA DASHBOARD" : view === "login" ? "TA ACCESS" : "STUDENT FEEDBACK · TA ACCESS"} />

      {view === "home" && (
        <>
          <section className="public-rating-strip" aria-label="Overall TA ratings">
            <div className="public-rating-heading">
              <p className="eyebrow">PUBLIC RATINGS</p>
              <p>Average  ratings </p>
            </div>
            <div className="public-rating-grid">
              {(["C", "D", "E"] as Section[]).map((section) => (
                <article className="public-rating" key={section}>
                  <p className="public-rating-section">TA · SECTION {section}</p>
                  <h2>{section === "C" ? "Ammar" : section === "D" ? "Ali" : "Manal"}</h2>
                  <p className="public-rating-score">
                    {publicRatings[section].average === null ? "—" : publicRatings[section].average!.toFixed(1)}<span>/ 10</span>
                  </p>
                  <p className="public-response-count">{publicRatingsLoaded ? `${publicRatings[section].responses}  ${publicRatings[section].responses === 1 ? "rating" : "ratings"}` : publicRatingsFailed ? "Ratings unavailable" : "Loading ratings…"}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="home-hero">
            <h1>TA Feedback</h1>
            <div className="hero-copy">
              <h2>Share anonymous feedback for the TAs of Sections C, D, and E.</h2>
              <p>No names or roll numbers are collected. Submission times are retained for integrity review. Each TA sees their own ratings and comments, grouped by student section.</p>
            </div>
          </section>
          <section className="home-pathways" aria-label="Choose how to continue">
            <article className="pathway">
              <span className="section-number">01</span>
              <div className="pathway-content">
                <h2>Student feedback</h2>
                <p>Rate the TA for your section. Ratings for the other two TAs and comments are optional.</p>
                <button className="button button-primary" onClick={openFeedback}>Give feedback</button>
              </div>
            </article>
            <article className="pathway">
              <span className="section-number">02</span>
              <div className="pathway-content">
                <h2>TA access</h2>
                <p>View your own overall rating, section averages, response counts, and comments.</p>
                <button className="button button-outline" onClick={() => { setLoginError(""); setView("login"); }}>TA access</button>
              </div>
            </article>
          </section>
          <PrivacyNote />
        </>
      )}

      {view === "feedback" && (
        <form className="feedback-page" onSubmit={submitFeedback}>
          <div className="feedback-intro">
            <div>
              <p className="eyebrow">STUDENT FEEDBACK</p>
              <h1>TA Feedback</h1>
              <p className="intro-copy">No names or roll numbers are collected. Ratings and comments are shown to TAs by section.</p>
            </div>
            <div className="section-select-group">
              <div className="section-submit-row">
                <div className="section-select-wrap">
                  <label className="field-label" htmlFor="source-section">Your section</label>
                  <select id="source-section" className="section-select" value={sourceSection} onChange={(event) => selectSection(event.target.value as Section | "")}>
                    <option value="" disabled>Choose C, D, or E</option>
                    {sections.map((section) => <option key={section} value={section}>Section {section}</option>)}
                  </select>
                </div>
              </div>
              <p className="field-help">Your own section’s TA rating is required.</p>
              {status && (!sourceSection || status.startsWith("Thank")) && <p className={`status-message${status.startsWith("Thank") ? " success" : ""}`} role={status.startsWith("Thank") ? "status" : "alert"}>{status}</p>}
            </div>
          </div>

          <div className="ta-rating-list">
            {orderedSections.map((section, index) => {
              const isOwn = sourceSection === section;
              return (
                <section className="ta-rating" id={`ta-section-${section}`} key={section}>
                  <span className="section-number">0{index + 1}</span>
                  <div className="ta-rating-content">
                    <div className="rating-heading">
                      <h2>TA for Section {section}</h2>
                      <span className={isOwn ? "required-tag" : "optional-tag"}>{isOwn ? "Required" : "Overall rating only · optional"}</span>
                    </div>
                    <RatingScale
                      title="Overall rating"
                      label={`Overall rating for TA for Section ${section}`}
                      value={feedback[section].overallRating}
                      locked={!sourceSection}
                      onAttempt={() => setBlockedSection(section)}
                      onChange={(overallRating) => { setStatus(""); setBlockedSection(null); setFeedback((current) => ({ ...current, [section]: { ...current[section], overallRating } })); }}
                    />
                    {isOwn && (
                      <div className="detail-ratings">
                        <div className="detail-intro">
                          <h3>Additional feedback for your TA</h3>
                          <p>Rate each area from 0 to 10. All six detailed ratings are required.</p>
                        </div>
                        {detailMetrics.map((metric) => (
                          <RatingScale
                            key={metric.key}
                            title={metric.label}
                            label={`${metric.label} for TA for Section ${section}`}
                            value={feedback[section][metric.key]}
                            locked={!sourceSection}
                            onAttempt={() => setBlockedSection(section)}
                            onChange={(rating) => { setStatus(""); setBlockedSection(null); setFeedback((current) => ({ ...current, [section]: { ...current[section], [metric.key]: rating } })); }}
                          />
                        ))}
                      </div>
                    )}
                    <label className="field-label comment-label" htmlFor={`comment-${section}`}>Comment (optional)</label>
                    <textarea
                      id={`comment-${section}`}
                      className="comment-box"
                      maxLength={2000}
                      readOnly={!sourceSection}
                      value={feedback[section].comment}
                      onClick={(event) => { if (!sourceSection) { event.preventDefault(); setBlockedSection(section); } }}
                      onChange={(event) => { if (sourceSection) setFeedback((current) => ({ ...current, [section]: { ...current[section], comment: event.target.value } })); }}
                      placeholder="Share feedback about this TA"
                    />
                    {!sourceSection && blockedSection === section && <p className="field-warning" role="alert">Please select your section first.</p>}
                    {isOwn && (
                      <div className="own-submit-row">
                        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit feedback"}</button>
                        <span className="footer-hint">All comments are optional.</span>
                      </div>
                    )}
                    {isOwn && sourceSection && status && !status.startsWith("Thank") && <p className="status-message" role="alert">{status}</p>}
                  </div>
                </section>
              );
            })}
          </div>
          <div className="form-footer">
            <PrivacyNote />
          </div>
          {showGuidance && (
            <div className="guidance-overlay" onClick={closeGuidance}>
              <aside className="guidance-popover" role="dialog" aria-modal="true" aria-labelledby="guidance-title" onClick={(event) => event.stopPropagation()}>
              <button className="guidance-close" type="button" onClick={closeGuidance} aria-label="Close instructions">×</button>
              <p className="eyebrow" id="guidance-title">BEFORE YOU SUBMIT</p>
              <p><strong>Your section’s TA:</strong> complete the overall rating and all six category ratings. Comments are optional.</p>
              <p><strong>Other TAs:</strong> you can optionally give an overall rating if you have interacted with them.</p>
              <button className="button button-primary guidance-done" type="button" autoFocus onClick={closeGuidance}>Got it</button>
              </aside>
            </div>
          )}
        </form>
      )}

      {view === "login" && (
        <section className="login-page">
          <div className="login-heading">
            <p className="eyebrow">TA ACCESS</p>
            <h1>TA Dashboard</h1>
            <p>Each TA can view only their own results.</p>
          </div>
          <form className="login-form" onSubmit={signIn}>
            <span className="section-number">01</span>
            <div className="login-fields">
              <h2>TA access</h2>
              <label className="field-label" htmlFor="access-code">Access code</label>
              <input id="access-code" type="password" autoComplete="current-password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} required />
              <button className="button button-primary" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
              {loginError && <p className="status-message" role="alert">{loginError}</p>}
            </div>
          </form>
          <PrivacyNote />
        </section>
      )}

      {view === "dashboard" && dashboard && (
        <section className="dashboard-page">
          <aside className="dashboard-summary">
            <p className="eyebrow">YOUR PRIVATE RESULTS</p>
            <h1>TA for<br />Section {dashboard.taSection}</h1>
            <p className="summary-description">Only your results are shown here.</p>
            <span className="field-label overall-label">All-rating average (including zero)</span>
            <p className="overall-score">{dashboard.overallAverage === null ? "—" : dashboard.overallAverage.toFixed(1)}<span>/ 10</span></p>
            <p className="response-total">{dashboard.overallResponses} ratings across all sections, including {dashboard.overallZeroResponses} zero ratings</p>
            <div className="dashboard-alternate-score">
              <span className="field-label">Average excluding zero ratings</span>
              <strong>{dashboard.overallNonZeroResponses ? dashboard.overallNonZeroAverage!.toFixed(1) : "—"}<span>/ 10</span></strong>
              <small>{dashboard.overallNonZeroResponses} non-zero ratings</small>
            </div>
            <button className="text-button" onClick={() => void signOut()}>Sign out</button>
          </aside>

          <div className="dashboard-main">
            <section className="dashboard-section">
              <span className="section-number">01</span>
              <div className="dashboard-section-content">
                <h2>Ratings by section</h2>
                <p className="section-caption">Average ratings for this TA, by student section.</p>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Student section</th><th>All-rating avg.</th><th>Excluding-zero avg.</th><th>Zero ratings</th><th>All ratings</th></tr></thead>
                    <tbody>{averages.map((row) => <tr key={row.sourceSection}><td>Section {row.sourceSection}</td><td>{row.average === null ? "—" : `${row.average.toFixed(1)} / 10`}</td><td>{row.nonZeroAverage === null ? "—" : `${row.nonZeroAverage.toFixed(1)} / 10`} ({row.nonZeroResponses})</td><td>{row.zeroResponses}</td><td>{row.responses}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            </section>
            <section className="dashboard-section">
              <span className="section-number">02</span>
              <div className="dashboard-section-content">
                <h2>Detailed feedback</h2>
                <p className="section-caption">Detailed ratings from Section {dashboard.taSection}, which your TA supports. Each item shows its response count.</p>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Area</th><th>Average</th><th>Responses</th></tr></thead>
                    <tbody>{dashboard.detailRatings.map((item) => <tr key={item.label}><td>{item.label}</td><td>{item.average === null ? "—" : `${item.average.toFixed(1)} / 10`}</td><td>{item.responses}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            </section>
            <section className="dashboard-section comments-section">
              <span className="section-number">03</span>
              <div className="dashboard-section-content">
                <h2>Comments</h2>
                <p className="section-caption">Grouped by the section they came from.</p>
                {dashboard.comments.length === 0 ? <p className="empty-state">No comments have been submitted yet.</p> : (
                  <div className="comments-list">
                    {dashboard.comments.map((item, index) => <article className="comment-item" key={`${item.sourceSection}-${index}`}><h3>From Section {item.sourceSection}</h3><p>{item.comment}</p></article>)}
                  </div>
                )}
              </div>
            </section>
            <section className="dashboard-section">
              <span className="section-number">04</span>
              <div className="dashboard-section-content">
                <h2>Individual rating breakdown</h2>
                <p className="section-caption">Anonymous rated responses, grouped by student section. New entries refresh automatically. Detailed categories and totals are available for responses from your own section; other sections provide an overall rating only. Response numbers do not identify unique students.</p>
                {dashboard.responseDetails.length === 0 ? <p className="empty-state">No rated responses have been submitted yet.</p> : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Source section</th>
                          <th>Response</th>
                          <th>Overall</th>
                          <th>Assessment checking</th>
                          <th>Evaluation quality</th>
                          <th>Time management</th>
                          <th>Reply time</th>
                          <th>Fairness</th>
                          <th>Communication quality</th>
                          <th>Total / 70</th>
                          <th>Average / 10</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.responseDetails.map((row) => (
                          <tr key={row.sourceSection + "-" + row.responseNumber}>
                            <td>Section {row.sourceSection}</td>
                            <td>Response {row.responseNumber}</td>
                            <td>{row.overallRating}</td>
                            <td>{row.assessmentChecking ?? "—"}</td>
                            <td>{row.evaluationQuality ?? "—"}</td>
                            <td>{row.timeManagement ?? "—"}</td>
                            <td>{row.replySpeed ?? "—"}</td>
                            <td>{row.fairness ?? "—"}</td>
                            <td>{row.communicationQuality ?? "—"}</td>
                            <td>{row.total === null ? "—" : row.total}</td>
                            <td>{row.average === null ? "—" : row.average.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
          <PrivacyNote />
        </section>
      )}
    </main>
  );
}
