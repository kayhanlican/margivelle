import { Link } from "react-router-dom";
import {
  BookOpen,
  UserRound,
  Presentation,
  UsersRound,
  ShieldCheck,
  UserPlus,
  KeyRound,
  LogIn,
  ClipboardList,
  Settings,
  CircleHelp,
  ArrowRight,
  LayoutGrid,
  CalendarDays,
  FileText,
  CheckCircle2,
  ChevronDown,
  LockKeyhole,
} from "lucide-react";

import SiteHeader from "../components/SiteHeader";

const features = [
  {
    title: "Lesson Plans",
    description:
      "Prepare and share daily teaching instructions, activities, and learning materials.",
    icon: BookOpen,
    color: "blue",
  },
  {
    title: "Student Rosters",
    description:
      "Keep class lists organized so substitutes can quickly identify their students.",
    icon: UsersRound,
    color: "green",
  },
  {
    title: "Seating Charts",
    description:
      "Provide a visual classroom layout to help substitutes navigate the room.",
    icon: LayoutGrid,
    color: "purple",
  },
  {
    title: "Classroom Notes",
    description:
      "Share classroom routines, expectations, reminders, and important instructions.",
    icon: FileText,
    color: "orange",
  },
  {
    title: "Substitute Assignments",
    description:
      "Coordinate classroom coverage and keep substitute schedules organized.",
    icon: CalendarDays,
    color: "teal",
  },
  {
    title: "Secure Access",
    description:
      "Keep classroom information accessible to the appropriate authorized users.",
    icon: LockKeyhole,
    color: "pink",
  },
];

const schoolDaySteps = [
  {
    title: "Before the School Day",
    description:
      "Teachers prepare lesson plans, seating charts, student rosters, and classroom notes.",
    icon: ClipboardList,
  },
  {
    title: "When Coverage Is Needed",
    description:
      "Administrators coordinate substitute assignments and classroom access.",
    icon: CalendarDays,
  },
  {
    title: "When the Substitute Arrives",
    description:
      "Substitutes log in and review the materials prepared for their assigned classes.",
    icon: LogIn,
  },
  {
    title: "Throughout the Day",
    description:
      "Substitutes refer to classroom information and instructions as the day progresses.",
    icon: CheckCircle2,
  },
];

const faqs = [
  {
    question: "Who can use Substitute Handoff?",
    answer:
      "Substitute Handoff is designed for teachers, substitute teachers, and school administrators. Each role has its own responsibilities and access permissions.",
  },
  {
    question: "How do I get an account?",
    answer:
      "Substitute teachers sign up directly. Teachers request access to a participating school and are approved by its administrator. Schools contact our team for pricing and onboarding; we create administrator accounts for them.",
  },
  {
    question: "How does a school get started?",
    answer:
      "School representatives contact our team to discuss pricing, fees, and onboarding. After the school is set up, we create its administrator accounts. Administrators can then review teacher access requests.",
  },
  {
    question: "What information can substitutes access?",
    answer:
      "The portal is designed to provide substitutes with the lesson plans, schedules, rosters, seating charts, and classroom notes relevant to their authorized assignments.",
  },
  {
    question: "Can teachers update their classroom information?",
    answer:
      "The planned teacher dashboard will allow teachers to maintain their lesson plans, classroom instructions, and other teaching materials.",
  },
  {
    question: "Who manages substitute assignments?",
    answer:
      "School administrators coordinate substitute assignments and manage access to the appropriate classrooms.",
  },
];

export default function LandingPage() {
  return (
    <div className="landing-page">
      {/* Shared Header with Landing Navigation */}
      <SiteHeader variant="landing" />

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="hero-content">
            <p className="eyebrow">FOR SCHOOLS, TEACHERS, AND SUBSTITUTES</p>

            <h1>Seamless Classroom Transitions</h1>

            <p className="hero-description">
              Organize, share, and access the information every substitute needs
              — so learning stays on track, even when you&apos;re away.
            </p>

            <div className="hero-actions">
              <Link className="button-primary" to="/login">
                <UserRound size={24} />
                Log In
              </Link>

              <Link className="button-outline" to="/signup">
                <UserPlus size={21} />
                Sign Up as a Substitute
              </Link>

              <Link className="button-outline" to="/request-account">
                Request Teacher Access
                <ArrowRight size={21} />
              </Link>
            </div>
          </div>
        </section>

        {/* Role Features */}
        <section id="features" className="features-section">
          <div className="section-heading">
            <p className="eyebrow">BUILT FOR EVERYONE</p>
            <h2>Three Roles. One Connected Platform.</h2>
          </div>

          <div className="role-grid">
            <article className="role-card teacher-card">
              <div className="role-icon teacher-icon">
                <Presentation size={36} />
              </div>

              <div>
                <h3>For Teachers</h3>
                <p>
                  Prepare your classes, share lesson plans, and leave clear
                  instructions for a smooth handoff.
                </p>
              </div>
            </article>

            <article className="role-card substitute-card">
              <div className="role-icon substitute-icon">
                <UsersRound size={36} />
              </div>

              <div>
                <h3>For Substitutes</h3>
                <p>
                  Quickly access your assignments, schedules, and all the
                  classroom information you need.
                </p>
              </div>
            </article>

            <article className="role-card admin-card">
              <div className="role-icon admin-icon">
                <ShieldCheck size={36} />
              </div>

              <div>
                <h3>For Administrators</h3>
                <p>
                  Set up your school with our team, then manage teachers,
                  substitute assignments, and secure classroom access.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Getting Started */}
        <section id="how-it-works" className="getting-started">
          <div className="getting-intro">
            <h2>How to Get Started</h2>
            <p>
              Substitutes sign up directly, teachers request access to their
              school, and schools contact our team for pricing and administrator
              setup.
            </p>
          </div>

          <div className="step">
            <div className="step-top">
              <span className="step-number">1</span>
              <UserPlus size={33} />
            </div>

            <h3>Get the right account</h3>
            <p>
              Substitutes sign up, teachers request access, and schools contact
              us to set up administrator accounts.
            </p>
          </div>

          <div className="step">
            <div className="step-top">
              <span className="step-number">2</span>
              <LogIn size={33} />
            </div>

            <h3>Log in to your account</h3>
            <p>Use your account to open your role-specific dashboard.</p>
          </div>

          <div className="step">
            <div className="step-top">
              <span className="step-number">3</span>
              <KeyRound size={33} />
            </div>

            <h3>Access your classroom</h3>
            <p>
              Substitutes enter an access key to view authorized classroom
              materials.
            </p>
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="feature-showcase" className="feature-showcase">
          <div className="section-heading">
            <p className="eyebrow">EXPLORE THE PORTAL</p>

            <h2>Everything You Need, All in One Place.</h2>

            <p className="section-description">
              Thoughtfully designed tools to help teachers prepare, substitutes
              succeed, and administrators stay organized.
            </p>
          </div>

          <div className="feature-showcase-grid">
            {features.map((feature) => {
              const FeatureIcon = feature.icon;

              return (
                <article className="showcase-card" key={feature.title}>
                  <div
                    className={`showcase-icon showcase-icon-${feature.color}`}
                  >
                    <FeatureIcon size={29} />
                  </div>

                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* A Day With Substitute Handoff */}
        <section id="school-day" className="school-day-section">
          <div className="section-heading">
            <p className="eyebrow">FROM PREPARATION TO CLASSROOM</p>

            <h2>A Smoother School Day Starts Here.</h2>

            <p className="section-description">
              See how Substitute Handoff brings everyone together throughout the
              school day.
            </p>
          </div>

          <div className="school-day-timeline">
            {schoolDaySteps.map((step, index) => {
              const StepIcon = step.icon;

              return (
                <article className="timeline-step" key={step.title}>
                  <div className="timeline-top">
                    <span className="timeline-number">{index + 1}</span>
                    <span className="timeline-line" />
                  </div>

                  <div className="timeline-icon">
                    <StepIcon size={29} />
                  </div>

                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Call to Action */}
        <section className="final-cta">
          <div className="final-cta-content">
            <div className="final-cta-icon">
              <BookOpen size={30} />
            </div>

            <div>
              <h2>Ready for a Smoother School Day?</h2>
              <p>
                Substitutes can sign up, teachers can request access, and
                schools can contact us to discuss pricing and get started.
              </p>
            </div>
          </div>

          <div className="final-cta-actions">
            <Link className="button-primary" to="/login">
              <LogIn size={20} />
              Log In
            </Link>

            <Link className="button-outline" to="/signup">
              <UserPlus size={19} />
              Sign Up
            </Link>

            <Link className="button-outline" to="/request-account">
              Request Teacher Access
              <ArrowRight size={19} />
            </Link>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section id="faq" className="faq-section">
          <div className="section-heading">
            <p className="eyebrow">NEED HELP?</p>

            <h2>Frequently Asked Questions</h2>

            <p className="section-description">
              Find answers to common questions about using Substitute Handoff.
            </p>
          </div>

          <div className="faq-list">
            {faqs.map((faq) => (
              <details className="faq-item" key={faq.question}>
                <summary>
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="faq-chevron"
                    size={21}
                    aria-hidden="true"
                  />
                </summary>

                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Bottom Navigation */}
        <section id="about" className="learn-more">
          <div className="learn-heading">
            <h2>
              Learn More
              <br />
              About the Portal
            </h2>
          </div>

          <div className="learn-item">
            <ClipboardList size={32} />

            <div>
              <h3>Key Features</h3>

              <p>Explore the tools that make substitute coverage easier.</p>

              <a href="#feature-showcase">
                See Features <ArrowRight size={17} />
              </a>
            </div>
          </div>

          <div className="learn-item">
            <Settings size={32} />

            <div>
              <h3>How It Works</h3>

              <p>
                Learn how teachers, substitutes, and administrators work
                together.
              </p>

              <a href="#how-it-works">
                View the Process <ArrowRight size={17} />
              </a>
            </div>
          </div>

          <div id="help" className="learn-item">
            <CircleHelp size={32} />

            <div>
              <h3>Get Help</h3>

              <p>Find answers to common questions and setup resources.</p>

              <a href="#faq">
                Visit FAQs <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
