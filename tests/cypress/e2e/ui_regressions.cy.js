// Regression tests for dialogs, styling, and the access-code page.
const JORDAN = "jordan.lee@example.com";
const MATH_SUPPORT = "/classes/93f57d42-4b72-4529-8a02-6c9f7950dd9f";

// A dialog must be a full-screen overlay attached to <body>, not page content.
function shouldBeOverlay() {
  cy.get(".classroom-modal-backdrop")
    .should("have.length", 1)
    .and("be.visible")
    .and(($backdrop) => {
      const style = getComputedStyle($backdrop[0]);
      expect(style.position).to.equal("fixed");
      expect($backdrop.parent().is("body")).to.equal(true);
      expect($backdrop[0].getBoundingClientRect().top).to.equal(0);
    });
}

describe("Classroom dialogs", () => {
  beforeEach(() => {
    cy.task("seedDb");
    cy.login(JORDAN);
    cy.visit(MATH_SUPPORT);
  });

  it("are hidden until opened and close with Cancel and Escape", () => {
    cy.get("[data-cy=dialog]").should("not.exist");
    cy.get("[data-cy=tab-note]").click();
    cy.get("[data-cy=dialog]").should("not.exist");

    cy.get(".classroom-content").contains("button", "Edit").click();
    shouldBeOverlay();
    cy.get("[data-cy=dialog]").should("contain", "Edit Classroom Note");
    cy.get("body").type("{esc}");
    cy.get("[data-cy=dialog]").should("not.exist");

    cy.get(".classroom-content").contains("button", "Delete").click();
    shouldBeOverlay();
    cy.get("[role=alertdialog]").should("contain", "Delete classroom note?");
    cy.contains("button", "Cancel").click();
    cy.get("[data-cy=dialog]").should("not.exist");

    // Nothing from the notes tab follows the user to another tab.
    cy.get("[data-cy=tab-student]").click();
    cy.get("[data-cy=dialog]").should("not.exist");
  });

  it("styles buttons and form fields instead of browser defaults", () => {
    cy.get("[data-cy=tab-lesson]").click();
    cy.get(".classroom-content")
      .contains("button", "Edit")
      .should(($button) => {
        const style = getComputedStyle($button[0]);
        expect(style.borderTopLeftRadius).not.to.equal("0px");
        expect(style.cursor).to.equal("pointer");
      })
      .click();
    cy.get("[data-cy=dialog] input[name=title]").should(($input) => {
      expect(getComputedStyle($input[0]).borderTopLeftRadius).to.equal("8px");
    });
    cy.get("[data-cy=item-editor-save]").should(($button) => {
      expect(getComputedStyle($button[0]).color).to.equal("rgb(255, 255, 255)");
    });
  });

  it("edits a seating chart in an overlay and saves it", () => {
    cy.get("[data-cy=tab-chart]").click();
    cy.get(".classroom-chart-title-row").contains("button", "Edit").click();
    shouldBeOverlay();
    cy.get("button[aria-label^='Row 1, column 1']").click();
    cy.get(".classroom-seat-picker select").select("");
    cy.contains("button", "Save Changes").click();
    cy.get("[data-cy=dialog]").should("not.exist");
    cy.contains("5 students seated").should("exist");
  });
});

describe("Access-code page", () => {
  beforeEach(() => {
    cy.task("seedDb");
    cy.login(JORDAN);
  });

  it("keeps the dashboard compact and links to the page", () => {
    cy.visit("/dashboard");
    cy.get("[data-cy=code-row]").should("not.exist");
    cy.get("[data-cy=manage-access-codes]").click();
    cy.location("pathname").should("eq", "/access-codes");
    cy.get("[data-cy=codes-current] [data-cy=code-row]").should(
      "have.length",
      3,
    );
    cy.get("[data-cy=codes-tab-past]").click();
    cy.get("[data-cy=codes-past] [data-cy=code-row]").should("have.length", 2);
  });

  it("moves a revoked code from Current to Past", () => {
    cy.visit("/access-codes");
    cy.get("[data-cy=open-access-form]").click();
    shouldBeOverlay();
    cy.get("[data-cy=generate-code]").click();
    cy.get("[data-cy=generated-code]")
      .invoke("text")
      .then((code) => {
        cy.get(`[data-cy=codes-current] [data-code=${code}]`)
          .find("[data-cy=revoke-code]")
          .click();
        shouldBeOverlay();
        cy.get("[data-cy=confirm]").click();
        cy.get("[data-cy=dialog]").should("not.exist");
        cy.get(`[data-cy=codes-current] [data-code=${code}]`).should(
          "not.exist",
        );
        cy.contains("moved to Past").should("exist");
        cy.get("[data-cy=codes-tab-past]").click();
        cy.get(`[data-cy=codes-past] [data-code=${code}]`)
          .should("contain", "Revoked")
          .find("[data-cy=revoke-code]")
          .should("not.exist");
      });
  });

  it("shares an unused code by email from a dialog", () => {
    cy.visit("/access-codes");
    cy.get("[data-code=CPYMX-SEED4] [data-cy=share-code]").click();
    shouldBeOverlay();
    cy.get("[data-cy=dialog] input[name=email]").type(
      "alex.rivera@example.com",
    );
    cy.get("[data-cy=send-email]").click();
    cy.contains("Code sent to alex.rivera@example.com.").should("exist");
    cy.get("[data-code=CPYMX-SEED4]").should(
      "contain",
      "Emailed to alex.rivera@example.com",
    );
  });
});
