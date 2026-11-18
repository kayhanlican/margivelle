import {
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  Plus,
  School,
  Settings,
  ShieldCheck,
  UserRoundCheck,
  Users,
} from "lucide-react";

import DashboardLayout, {
  DashboardSection,
  StatCard,
} from "../components/DashboardLayout.jsx";

// Administrators have account information and placeholder cards only.
const NAV_ITEMS = [
  { href: "#overview", label: "Dashboard", icon: LayoutDashboard },
  { href: "#teachers", label: "Teachers", icon: Users },
  { href: "#substitutes", label: "Substitutes", icon: UserRoundCheck },
  { href: "#assignments", label: "Assignments", icon: CalendarDays },
  { href: "#school", label: "School Management", icon: School },
  { href: "#access-codes", label: "Access Codes", icon: KeyRound },
  { href: "#account-settings", label: "Account Settings", icon: Settings },
];

function ManagementCard({ id, icon: Icon, title, children }) {
  return (
    <div className="admin-management-card" id={id}>
      <div className="admin-management-icon">
        <Icon size={25} />
      </div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function DisabledButton({ icon: Icon = Plus, children }) {
  return (
    <button type="button" className="dashboard-primary-button" disabled>
      <Icon size={18} />
      {children}
    </button>
  );
}

function ComingSoon() {
  return (
    <span className="admin-coming-soon">
      Coming soon
      <ArrowRight size={16} />
    </span>
  );
}

export default function AdminDashboard({ user }) {
  return (
    <DashboardLayout
      user={user}
      roleLabel="Administrator"
      eyebrow="ADMINISTRATOR WORKSPACE"
      subtitle="Manage your school, coordinate substitute assignments, and support your teachers."
      navItems={NAV_ITEMS}
    >
      <section className="dashboard-stats">
        <StatCard
          icon={Users}
          label="Total Teachers"
          value="—"
          caption="Registered teachers"
        />
        <StatCard
          icon={UserRoundCheck}
          label="Substitutes"
          value="—"
          caption="Available substitute staff"
        />
        <StatCard
          icon={CalendarDays}
          label="Assignments"
          value="—"
          caption="Scheduled assignments"
        />
        <StatCard
          icon={School}
          label="Total Classes"
          value="—"
          caption="Classes at your school"
        />
      </section>

      <DashboardSection
        title="Staff Management"
        description="Manage the teachers and substitutes associated with your school."
      >
        <div className="admin-management-grid">
          <ManagementCard id="teachers" icon={Users} title="Teachers">
            <p>
              View teacher accounts, manage school memberships, and oversee
              classroom assignments.
            </p>
            <DisabledButton>Add Teacher</DisabledButton>
          </ManagementCard>
          <ManagementCard
            id="substitutes"
            icon={UserRoundCheck}
            title="Substitutes"
          >
            <p>
              View registered substitute teachers and coordinate their
              assignments with your school&apos;s teaching staff.
            </p>
            <DisabledButton>Add Substitute</DisabledButton>
          </ManagementCard>
        </div>
      </DashboardSection>

      <DashboardSection
        id="assignments"
        title="Substitute Assignments"
        description="Schedule substitutes and coordinate classroom coverage."
        actions={<DisabledButton>Create Assignment</DisabledButton>}
      >
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-icon">
            <CalendarDays size={30} />
          </div>
          <h3>Assignment Management</h3>
          <p>
            Scheduled substitute assignments will appear here in a future
            release.
          </p>
        </div>
      </DashboardSection>

      <DashboardSection
        id="school"
        title="School Management"
        description="Manage your school's information, classes, and administrative resources."
      >
        <div className="admin-management-grid">
          <ManagementCard icon={Building2} title="School Information">
            <p>View your school&apos;s name, address, and associated staff.</p>
            <ComingSoon />
          </ManagementCard>
          <ManagementCard icon={ClipboardList} title="Class Directory">
            <p>
              View the classes offered at your school and the teachers
              responsible for them.
            </p>
            <ComingSoon />
          </ManagementCard>
        </div>
      </DashboardSection>

      <DashboardSection
        id="access-codes"
        title="Access Code Management"
        description="Oversee substitute access to classroom materials."
      >
        <div className="admin-access-card">
          <div className="admin-access-content">
            <div className="admin-management-icon">
              <KeyRound size={26} />
            </div>
            <div>
              <h3>Manage Classroom Access</h3>
              <p>
                Access codes allow assigned substitutes to view the classroom
                information they need. Manage codes associated with substitute
                assignments.
              </p>
              <DisabledButton icon={KeyRound}>
                Manage Access Codes
              </DisabledButton>
            </div>
          </div>
          <div className="admin-access-footer">
            <ShieldCheck size={18} />
            <span>
              Access should be restricted to authorized substitute assignments.
            </span>
          </div>
        </div>
      </DashboardSection>

      <DashboardSection
        id="account-settings"
        title="Account Information"
        description="Your administrator account details."
      >
        <div className="admin-account-card">
          {[
            ["Full Name", user.fullname],
            ["Email Address", user.email],
            ["School", user.school?.name],
            ["Account Role", "Administrator"],
          ].map(([label, value]) => (
            <div className="admin-account-row" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </DashboardSection>
    </DashboardLayout>
  );
}
