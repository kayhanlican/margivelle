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

  it("keeps an unsaved note when the session expires before saving", () => {
    cy.login("jordan.lee@example.com");
    cy.createClass("Cypress Expiry");
    cy.get("[data-cy=tab-note]").click();
    cy.get("[data-cy=add-item]").click();
    cy.get("input[name=title]").type("Fire drill");
    cy.get("textarea[name=content]").type("Exit by the east stairs.");

    // The session ends while the note is open (as after 24 hours).
    cy.clearCookie("session_id");
    cy.get("[data-cy=item-editor-save]").click();

    // The page stays, the text is kept, and the teacher logs in again here.
    cy.get("[data-cy=session-expired]").should("be.visible");
    cy.location("pathname").should("match", /^\/classes\//);
    cy.get("textarea[name=content]").should(
      "have.value",
      "Exit by the east stairs.",
    );
    // Escape closes only the top dialog, never the editor underneath.
    cy.get("body").type("{esc}");
    cy.get("[data-cy=session-expired]").should("not.exist");
    cy.get("textarea[name=content]").should("exist");
    cy.get("[data-cy=item-editor-save]").click();
    cy.get("[data-cy=session-password]").type("password123");
    cy.get("[data-cy=session-login]").click();
    cy.get("[data-cy=session-expired]").should("not.exist");

    cy.get("[data-cy=item-editor-save]").click();
    cy.contains("[data-cy=content-card]", "Fire drill").should("exist");
  });

  it("returns to the classroom after logging in from an expired page", () => {
    cy.login("jordan.lee@example.com");
    cy.createClass("Cypress Return");
    cy.location("pathname").then((classPath) => {
      cy.clearCookie("session_id");
      cy.reload();
      cy.location("pathname").should("eq", "/login");
      cy.get("input[name=email]").type("jordan.lee@example.com");
      cy.get("input[name=password]").type("password123");
      cy.contains("button", "Log in").click();
      cy.location("pathname").should("eq", classPath);
      cy.get("[data-cy=class-name]").should("have.text", "Cypress Return");
    });
  });
});
