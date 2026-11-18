// The four kinds of classroom information a teacher can share.
export const SHARE_CATEGORIES = [
  { key: "lesson_plans", label: "Lesson plans" },
  { key: "notes", label: "Classroom notes" },
  { key: "roster", label: "Student roster" },
  { key: "seating_chart", label: "Seating chart" },
];

// {lesson_plans: true, notes: false, ...} -> "Lesson plans, ..."
export function sharedLabels(shared) {
  return SHARE_CATEGORIES.filter(({ key }) => shared[key])
    .map(({ label }) => label)
    .join(", ");
}
