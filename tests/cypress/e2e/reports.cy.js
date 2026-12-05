// Substitute reports: a substitute reports back, the teacher reads it.
const JORDAN = "jordan.lee@example.com";
const TAYLOR = "taylor.brooks@example.com";
// Mathematics 7, period 1: Taylor has an active seed code for it.
const CLASS_UUID = "23e00e8f-81f9-44a7-80c1-2a00bdefa507";

describe("Substitute reports", () => {
  beforeEach(() => cy.task("seedDb"));

  it("a substitute reports how class went and the teacher reads it", () => {
    cy.login(TAYLOR);
    cy.visit(`/classes/${CLASS_UUID}`);
    cy.get("[data-cy=write-report]").click();
    cy.get("input[name=report_date]").should("not.have.value", "");
    cy.get("textarea[name=summary]").type("Calm and focused period.");
    cy.get("textarea[name=follow_up]").type("Ava asked to retake the quiz.");
    cy.get("[data-cy=item-editor-save]").click();

    // Taylor's report is on the Reports tab, and only theirs.
    cy.get("[data-cy=tab-report]").click();
    cy.get("[data-cy=report-card]")
      .should("have.length", 1)
      .and("contain", "Your report")
      .and("contain", "Calm and focused period.")
      .and("contain", "Ava asked to retake the quiz.");
    cy.get("[data-cy=add-item]").should("contain", "Write report");
    cy.logout();

    // Jordan sees it flagged on the dashboard and the class overview.
    cy.login(JORDAN);
    cy.visit("/dashboard");
    cy.get(`[data-cy=class-card][href="/classes/${CLASS_UUID}"]`)
      .find("[data-cy=new-reports]")
      .should("contain", "New substitute report");
    cy.visit(`/classes/${CLASS_UUID}`);
    cy.get("[data-cy=write-report]").should("not.exist");
    cy.get("[data-cy=new-reports]").should(
      "contain",
      "Calm and focused period.",
    );
    cy.get("[data-cy=read-reports]").click();
    cy.get("[data-cy=report-card]")
      .should("contain", "From Taylor Brooks")
      .and("contain", "New");
    cy.get("[data-cy=add-item]").should("not.exist");

    // Once read, the dashboard no longer flags it.
    cy.visit("/dashboard");
    cy.get("[data-cy=new-reports]").should("not.exist");
  });
});
