import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  LifeBuoy,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { useApiData } from "../api.js";
import { LogoMark } from "../components/Logo.jsx";
import PublicLayout from "../components/PublicLayout.jsx";

// Contact details shown in the Help section at the bottom of the page.
const SUPPORT_PHONE = {
  display: "+1 (734) 277-8273",
  href: "tel:+17342778273",
};
const SUPPORT_HOURS = "Monday to Friday, 8 a.m. to 5 p.m. Eastern";
const OFFICE_ADDRESS = [
  "Margivelle Support Office",
  "418 Linden Hollow Road, Suite 200",
  "Ann Arbor, MI 48104",
];

const ASSURANCES = [
  {
    icon: ShieldCheck,
    title: "Shared by category",
    text: "Lesson plans, notes, roster, seating: the teacher picks.",
  },
  {
    icon: CalendarClock,
    title: "Open only in the window",
    text: "Access starts and ends on the teacher's schedule.",
  },
  {
    icon: Lock,
    title: "Revoke at any time",
    text: "One click, and the code stops working.",
  },
  {
    icon: MailCheck,
    title: "Codes tied to an email",
    text: "An emailed code works only for that account.",
  },
];

const TEACHER_POINTS = [
  [
    "Lesson plans by date",
    "Today's plan is easy to find, and so is next week's.",
  ],
  ["Classroom notes", "Routines, dismissal, where the calculators live."],
  ["Roster", "Every student, searchable, for this class only."],
  ["Seating charts", "Drawn as the room is, with the board at the front."],
];

const SUBSTITUTE_POINTS = [
  "Today's lesson plan, first thing on the page.",
  "Only what the teacher shared; the rest is clearly marked.",
  "Read-only, so nothing can be changed by accident.",
  "Gone when the window ends. Nothing to clean up.",
];

const STEPS = [
  {
    title: "The teacher keeps a logbook",
    text: "Lesson plans by date, classroom notes, the roster, and seating charts, kept up to date in one place.",
  },
  {
    title: "Creates a code when they're out",
    text: "Pick the classes, what to share, and the hours it works. Copy the code or email it to the substitute.",
  },
  {
    title: "The substitute opens the classroom",
    text: "They redeem the code and see exactly what was shared, only during the window. Access ends on its own.",
  },
];

const ROLES = [
  {
    name: "Teachers",
    text: "Sign up, join your school once an administrator approves you, then manage your classes and create or revoke access codes.",
  },
  {
    name: "Substitutes",
    text: "Sign up, redeem codes, and read the classrooms shared with you, read-only.",
  },
  {
    name: "Administrators",
    text: "Set up with us for your school. Approve your teachers and see the class directory; classroom content stays private to each teacher.",
  },
];

const QUESTIONS = [
  {
    question: "What can a substitute see?",
    answer:
      "Only the classes on their code, and only the categories the teacher chose: lesson plans, classroom notes, the roster, or seating charts. The class name, period, room, and teacher are always shown.",
  },
  {
    question: "When does access start and stop?",
    answer:
      "The teacher sets a start and an end. A substitute can redeem a code early, but sees nothing until the window opens, and nothing after it closes. The teacher can revoke a code at any time.",
  },
  {
    question: "How do I get an account?",
    answer:
      "Substitutes and teachers sign up with an email and password. Teachers then ask to join their school, and one of its administrators approves them. Administrator accounts are set up by us when a school starts using Margivelle, so contact us to get started.",
  },
  {
    question: "Can someone else use a code I emailed?",
    answer:
      "No. A code sent by email can be redeemed only by the account with that address. A copied code works for whoever the teacher gives it to, and each code works once.",
  },
];

// Small, static preview of a page in the app.  It is a picture of the
// product, so assistive technology gets one description instead of its text.
function Preview({ label, title, crumb, children }) {
  return (
    <figure className="preview" role="img" aria-label={label}>
      <div className="preview-bar" aria-hidden="true">
        <LogoMark size={16} />
        <span className="preview-crumb">{crumb}</span>
      </div>
      <div className="preview-body" aria-hidden="true">
        <span className="eyebrow">Period 1 · Room 201</span>
        <p className="preview-title">{title}</p>
        {children}
      </div>
    </figure>
  );
}

function TeacherPreview() {
  return (
    <Preview
      label="Preview of a teacher's classroom page with lesson plans by date"
      title="Mathematics 7"
      crumb="Classes / Mathematics 7"
    >
      <div className="preview-tabs">
        <span>Overview</span>
        <span className="is-active">Lesson plans 5</span>
        <span>Notes 3</span>
        <span>Roster 8</span>
        <span>Seating 1</span>
      </div>
      {[
        [
          "Mon",
          "9",
          "Introduction to Fractions",
          "Begin with a 10-minute review of equivalent fractions, then worksheet pages 1–3 in pairs.",
        ],
        [
          "Tue",
          "10",
          "Adding and Subtracting Fractions",
          "Review common denominators. Work three examples together, then assigned practice.",
        ],
      ].map(([weekday, day, title, text]) => (
        <div className="preview-day" key={day}>
          <div className="preview-date">
            <span>{weekday}</span>
            <strong>{day}</strong>
          </div>
          <div>
            <p className="preview-entry-title">{title}</p>
            <p className="preview-text">{text}</p>
          </div>
        </div>
      ))}
    </Preview>
  );
}

function SubstitutePreview() {
  return (
    <Preview
      label="Preview of the substitute's read-only classroom view with today's plan"
      title="Mathematics 7"
      crumb="Classrooms / Mathematics 7"
    >
      <span className="tag tag--accent preview-readonly">Read-only access</span>
      <div className="preview-split">
        <div className="preview-feature">
          <span className="tag tag--accent">Today</span>
          <p className="preview-entry-title">Multiplying Fractions</p>
          <p className="preview-text">
            Review simplifying before multiplying. Guided examples, then
            worksheet pages 4–5.
          </p>
        </div>
        <ul className="preview-index">
          <li>
            Lesson plans <strong>5</strong>
          </li>
          <li>
            Classroom notes <strong>3</strong>
          </li>
          <li className="is-off">
            Students <span>Not shared</span>
          </li>
          <li className="is-off">
            Seating <span>Not shared</span>
          </li>
        </ul>
      </div>
    </Preview>
  );
}

export default function LandingPage() {
  return (
    <PublicLayout>
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow">For teachers and substitutes</span>
          <h1 className="hero-title">
            Every substitute walks in <em>prepared.</em>
          </h1>
          <p className="hero-lede">
            Margivelle is a classroom logbook that a teacher can hand over,
            briefly and safely, with a single code.
          </p>
          <div className="button-row hero-actions">
            <Link className="btn btn--primary btn--lg" to="/signup">
              Create an account
            </Link>
            <Link className="btn btn--secondary btn--lg" to="/login">
              Log in
            </Link>
          </div>
          <p className="hero-footnote">
            For substitutes and teachers. School administrator?{" "}
            <Link to="/support">Contact us</Link>
          </p>
        </div>

        <div className="hero-art">
          <div className="hero-sheet" aria-hidden="true">
            <span className="eyebrow">Lesson plan · Mon 9</span>
            <p className="hero-sheet-title">Introduction to Fractions</p>
            <span className="hero-sheet-line" />
            <span className="hero-sheet-line" />
            <span className="hero-sheet-line hero-sheet-line--short" />
          </div>
          <figure className="slip" aria-label="Example access code">
            <div className="slip-head">
              <span className="eyebrow">Access code</span>
              <span className="status status--active">Active</span>
            </div>
            <p className="slip-code code">K7QMX-3HTRP</p>
            <dl className="slip-details">
              <div>
                <dt>Classes</dt>
                <dd>Mathematics 7 · Algebra I</dd>
              </div>
              <div>
                <dt>Shared</dt>
                <dd>Lesson plans, Classroom notes</dd>
              </div>
              <div>
                <dt>Window</dt>
                <dd>Today, 7:00 AM – 3:30 PM</dd>
              </div>
              <div>
                <dt>From</dt>
                <dd>Jordan Lee, Room 201</dd>
              </div>
            </dl>
            <figcaption className="slip-caption">
              One code, chosen classes, chosen information, a fixed window.
            </figcaption>
          </figure>
          <p className="hero-note" aria-hidden="true">
            <svg width="44" height="34" viewBox="0 0 44 34">
              <path
                d="M4 30C10 18 22 8 38 5M38 5l-8-2M38 5l-4 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            only what you choose
          </p>
        </div>
      </section>

      <section className="assurances" aria-label="Built-in safeguards">
        <ul>
          {ASSURANCES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={18} aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                <span>{text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="showcase">
        <div className="showcase-text">
          <span className="eyebrow">For teachers</span>
          <h2 className="landing-title">A logbook for every class.</h2>
          <p className="showcase-lede">
            Everything a stranger to your room would need, kept where you can
            update it in a minute.
          </p>
          <dl className="showcase-list">
            {TEACHER_POINTS.map(([term, text]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <Link className="btn btn--secondary" to="/signup?role=teacher">
            Create a teacher account <ArrowRight size={15} />
          </Link>
        </div>
        <TeacherPreview />
      </section>

      <section className="showcase showcase--reverse">
        <div className="showcase-text">
          <span className="eyebrow">For substitutes</span>
          <h2 className="landing-title">Open the room, find the plan.</h2>
          <p className="showcase-lede">
            Redeem the code you were given and the classroom opens on what
            matters today.
          </p>
          <ul className="showcase-checks">
            {SUBSTITUTE_POINTS.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <Link className="btn btn--secondary" to="/signup">
            Create a substitute account <ArrowRight size={15} />
          </Link>
        </div>
        <SubstitutePreview />
      </section>

      <p className="ornament" aria-hidden="true">
        ⁂
      </p>
      <section className="landing-section" id="how-it-works">
        <div className="landing-heading">
          <span className="eyebrow">How it works</span>
          <h2 className="landing-title">
            From your room to theirs in three steps.
          </h2>
        </div>
        <ol className="steps-row">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="steps-row-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <p className="ornament" aria-hidden="true">
        ⁂
      </p>
      <section className="landing-section landing-split" id="questions">
        <div>
          <div className="landing-heading">
            <span className="eyebrow">Who it&apos;s for</span>
            <h2 className="landing-title">
              Each role sees what its job needs.
            </h2>
          </div>
          <dl className="roles">
            {ROLES.map((role) => (
              <div key={role.name}>
                <dt>{role.name}</dt>
                <dd>{role.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <div className="landing-heading">
            <span className="eyebrow">Questions</span>
            <h2 className="landing-title">Good to know.</h2>
          </div>
          <div className="faq">
            {QUESTIONS.map((item) => (
              <details key={item.question}>
                <summary>
                  {item.question}
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="landing-cta-inner">
          <div>
            <h2 className="landing-title">
              Ready for tomorrow&apos;s substitute?
            </h2>
            <p className="showcase-lede">
              Set up a class tonight; hand it over in the morning.
            </p>
          </div>
          <div className="button-row">
            <Link className="btn btn--primary btn--lg" to="/login">
              Log in <ArrowRight size={16} />
            </Link>
            <Link className="btn btn--secondary btn--lg" to="/signup">
              Create an account
            </Link>
          </div>
        </div>
      </section>

      <HelpSection />
    </PublicLayout>
  );
}

// "Help" in the header scrolls here: every way to reach support.
function HelpSection() {
  const support = useApiData("/api/v1/support");
  const email = support.data?.email;

  return (
    <section className="landing-help" id="help" aria-labelledby="help-title">
      <div className="landing-help-inner">
        <div className="landing-heading">
          <span className="eyebrow">Help</span>
          <h2 className="landing-title" id="help-title">
            Need help? We&apos;re here.
          </h2>
        </div>
        <ul className="help-cards">
          <li className="help-card">
            <LifeBuoy size={20} aria-hidden="true" />
            <h3>Contact support</h3>
            <p>Send us a message and we&apos;ll reply by email.</p>
            <Link
              className="btn btn--primary"
              to="/support"
              data-cy="help-contact-support"
            >
              Contact support <ArrowRight size={16} />
            </Link>
          </li>
          <li className="help-card">
            <Mail size={20} aria-hidden="true" />
            <h3>Email</h3>
            <p>Write to us directly, any time.</p>
            {email && (
              <a href={`mailto:${email}`} data-cy="help-email">
                {email}
              </a>
            )}
          </li>
          <li className="help-card">
            <Phone size={20} aria-hidden="true" />
            <h3>Phone</h3>
            <p>{SUPPORT_HOURS}.</p>
            <a href={SUPPORT_PHONE.href} data-cy="help-phone">
              {SUPPORT_PHONE.display}
            </a>
          </li>
          <li className="help-card">
            <MapPin size={20} aria-hidden="true" />
            <h3>Office</h3>
            <address data-cy="help-address">
              {OFFICE_ADDRESS.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </address>
          </li>
        </ul>
      </div>
    </section>
  );
}
