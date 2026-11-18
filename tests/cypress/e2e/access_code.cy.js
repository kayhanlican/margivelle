const JORDAN = "jordan.lee@example.com";
const TAYLOR = "taylor.brooks@example.com";
const CLASS_NAME = "Cypress Shared Class";

describe("Access codes", () => {
  beforeEach(() => {
    cy.task("seedDb");
  });

  it("shares only lesson plans and stops sharing after revoke", () => {
    // Jordan creates a class with a lesson plan.
    cy.login(JORDAN);
    cy.createClass(CLASS_NAME);
    cy.addLessonPlan("Shared Plan");

    // Jordan generates a code for that class, sharing lesson plans only.
    cy.visit("/dashboard");
    cy.get("[data-cy=manage-access-codes]").click();
    cy.location("pathname").should("eq", "/access-codes");
    cy.get("[data-cy=open-access-form]").click();
    cy.generateCode(CLASS_NAME, ["lesson_plans"]);

    cy.get("[data-cy=generated-code]")
      .invoke("text")
      .then((code) => {
        cy.get("[data-cy=code-done]").click();
        cy.logout();

        // Taylor redeems it and sees lesson plans only.
        cy.login(TAYLOR);
        cy.visit("/dashboard");
        cy.get("[data-cy=redeem-input]").type(code);
        cy.get("[data-cy=redeem-submit]").click();
        cy.contains("[data-cy=class-card]", CLASS_NAME).click();
        cy.get("[data-cy=tab-lesson]").should("exist");
        cy.get("[data-cy=tab-student]").should("not.exist");
        cy.get("[data-cy=tab-chart]").should("not.exist");
        cy.get("[data-cy=tab-lesson]").click();
        cy.contains("[data-cy=content-card]", "Shared Plan").should("exist");
        cy.logout();

        // Jordan revokes the code; it moves from Current to Past.
        cy.login(JORDAN);
        cy.visit("/access-codes");
        cy.get(`[data-cy=codes-current] [data-code=${code}]`)
          .should("contain", "Active")
          .find("[data-cy=revoke-code]")
          .click();
        cy.get("[data-cy=confirm]").click();
        cy.get(`[data-cy=codes-current] [data-code=${code}]`).should(
          "not.exist",
        );
        cy.get("[data-cy=codes-tab-past]").click();
        cy.get(`[data-cy=codes-past] [data-code=${code}]`).should(
          "contain",
          "Revoked",
        );
        cy.logout();

        // Taylor no longer has the class.
        cy.login(TAYLOR);
        cy.visit("/dashboard");
        cy.get("[data-cy=redeem-input]").should("exist");
        cy.contains("[data-cy=class-card]", CLASS_NAME).should("not.exist");
      });
  });
});
