import {
  Activity,
  FileCheck,
  HeartPulse,
  Languages,
  Puzzle,
} from "lucide-react";

// Kinds of support a student may need, in display order.  Must match
// SUPPORT_NEEDS in margivelle/api/classroom.py.
export const SUPPORT_NEEDS = [
  { value: "plan", label: "IEP or 504 plan", icon: FileCheck },
  { value: "medical", label: "Medical or allergy", icon: HeartPulse },
  { value: "behavior", label: "Behavior support", icon: Activity },
  { value: "language", label: "English learner", icon: Languages },
  { value: "learning", label: "Learning support", icon: Puzzle },
];

const BY_VALUE = Object.fromEntries(
  SUPPORT_NEEDS.map((need) => [need.value, need]),
);

export const needLabel = (value) => BY_VALUE[value]?.label ?? value;
export const needIcon = (value) => BY_VALUE[value]?.icon ?? Puzzle;

// "Ava Robinson" -> "AR".
export function initials(fullname) {
  const words = fullname.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

// A steady hue for a name, so each student's monogram keeps its color.
const HUES = [152, 32, 200, 340, 268, 96, 12, 180];
export function hueFor(fullname) {
  let hash = 0;
  for (const character of fullname) {
    hash = (hash * 31 + character.charCodeAt(0)) % 9973;
  }
  return HUES[hash % HUES.length];
}

// True if a substitute should know something before class: a listed need
// or support instructions.
export const needsSupport = (student) =>
  student.support_needs.length > 0 || Boolean(student.support_note);
