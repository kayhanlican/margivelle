export const mathUuid = "00000000-0000-4000-8000-000000000001";
export const mathApi = `/api/v1/classes/${mathUuid}`;

export function addNote(title, content) {
  cy.contains("button.classroom-tab", "Classroom Notes").click();
  cy.contains("button", "Add Note").click();
  cy.field("Title").type(title);
  cy.field("Content").type(content);
}

export function saveEditor(button = "Save Changes") {
  cy.get('[role="dialog"]').contains("button", button).click();
}

export function localInputTime(date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}
