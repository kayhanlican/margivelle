// Cypress support file: loaded before every spec.
import { register as registerCypressGrep } from "@cypress/grep";

registerCypressGrep();

const PASSWORD = "password123";

// Log in through the API (every seed account uses the same password).
Cypress.Commands.add("login", (email) => {
  cy.request("POST", "/api/v1/accounts/sessions", {
    email,
    password: PASSWORD,
  });
});

Cypress.Commands.add("logout", () => {
  cy.request("DELETE", "/api/v1/accounts/sessions");
});

// From the teacher dashboard, create a class and land on its page.
Cypress.Commands.add("createClass", (name) => {
  cy.visit("/dashboard");
  cy.get("[data-cy=create-class]").click();
  cy.get("input[name=name]").type(name);
  cy.get("[data-cy=item-editor-save]").click();
  cy.get("[data-cy=class-name]").should("have.text", name);
});

// On a classroom page, add a lesson plan.
Cypress.Commands.add("addLessonPlan", (title) => {
  cy.get("[data-cy=tab-lesson]").click();
  cy.get("[data-cy=add-item]").click();
  cy.get("input[name=title]").type(title);
  cy.get("input[name=lesson_date]").type("2030-01-15");
  cy.get("textarea[name=content]").type("Worksheet pages 1-3.");
  cy.get("[data-cy=item-editor-save]").click();
  cy.contains("[data-cy=content-card]", title).should("exist");
});

// In the open "New access code" dialog: choose one class and exactly the
// given categories, keep the default window, and generate the code.
Cypress.Commands.add("generateCode", (className, categories) => {
  cy.get("[data-cy=code-class-checkbox]").each(($box) => {
    const wanted = $box.attr("data-class-name") === className;
    if ($box.prop("checked") !== wanted) cy.wrap($box).click();
  });
  cy.get("[data-cy=next-step]").click();
  for (const key of ["lesson_plans", "notes", "roster", "seating_chart"]) {
    cy.get(`[data-cy=share-${key}]`).then(($box) => {
      if (
        !$box.prop("disabled") &&
        $box.prop("checked") !== categories.includes(key)
      ) {
        cy.wrap($box).click();
      }
    });
  }
  cy.get("[data-cy=next-step]").click();
  cy.get("[data-cy=next-step]").click();
  cy.get("[data-cy=generate-code]").click();
  cy.get("[data-cy=generated-code]").should("be.visible");
});
