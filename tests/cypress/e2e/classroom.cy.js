describe("Classroom page", () => {
  beforeEach(() => {
    cy.task("seedDb");
  });

  it("keeps a new lesson plan after reloading the classroom URL", () => {
    cy.login("jordan.lee@example.com");
    cy.createClass("Cypress Geometry");
    cy.addLessonPlan("Angles Warm-Up");

    // Refreshing /classes/<uuid> must serve the app (defect D1).
    cy.reload();
    cy.get("[data-cy=class-name]").should("have.text", "Cypress Geometry");
    cy.get("[data-cy=tab-lesson]").click();
    cy.contains("[data-cy=content-card]", "Angles Warm-Up").should("exist");
  });
});
