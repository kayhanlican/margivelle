// Fail on uncaught application exceptions; do not suppress them globally.
beforeEach(() => {
  cy.task("db:reset");
});

const emails = {
  teacher: "teacher1@example.com",
  otherTeacher: "teacher2@example.com",
  substitute: "sub1@example.com",
  otherSubstitute: "sub2@example.com",
};

Cypress.Commands.add("loginAs", (role = "teacher") => {
  cy.request("POST", "/api/v1/accounts/sessions", {
    email: emails[role],
    password: "password123",
  })
    .its("status")
    .should("eq", 200);
});

Cypress.Commands.add("openClassroom", (name = "Math") => {
  cy.visit("/dashboard");
  cy.contains("button.teacher-class-card, button.sub-class-card", name).click();
  cy.get(".classroom-hero h1").should("have.text", name);
});

Cypress.Commands.add("field", (label) => {
  return cy
    .get('[role="dialog"]')
    .contains("label", label)
    .find("input, textarea, select");
});
