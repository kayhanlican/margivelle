// Student support needs: the teacher records them, substitutes see them.
const JORDAN = "jordan.lee@example.com";
const ALEX = "alex.rivera@example.com";
// Pre-Algebra, period 4: Alex's seed code shares its roster and seating.
const PRE_ALGEBRA = "3402a5df-1687-44e4-a6ba-43c43041d3fa";

describe("Student support needs", () => {
  beforeEach(() => cy.task("seedDb"));

  it("a teacher adds a student's needs and a substitute sees them", () => {
    cy.login(JORDAN);
    cy.visit(`/classes/${PRE_ALGEBRA}`);
    cy.get("[data-cy=tab-student]").click();
    cy.get("[data-cy=add-item]").click();
    cy.get("input[name=fullname]").type("Ben Ortiz");
    cy.get("input[name=support_needs][value=medical]").check();
    cy.get("input[name=support_needs][value=plan]").check();
    cy.get("textarea[name=support_note]").type("EpiPen in the top drawer.");
    cy.get("[data-cy=item-editor-save]").click();
    // Support details stay off the card; it has no note yet.
    cy.contains("[data-cy=student-card]", "Ben Ortiz")
      .should("not.contain", "EpiPen in the top drawer.")
      .and("contain", "No note")
      .and("have.attr", "aria-label")
      .and("contain", "IEP or 504 plan, Medical or allergy");

    // The card opens everything about the student, with the teacher's edit.
    cy.contains("[data-cy=student-card]", "Ben Ortiz").click();
    cy.get("[data-cy=student-dialog]")
      .should("contain", "Medical or allergy")
      .and("contain", "EpiPen in the top drawer.");
    cy.get("[data-cy=student-edit]").click();
    cy.get("textarea[name=note]").type("Sits by the window.");
    cy.get("[data-cy=item-editor-save]").click();
    // The note shows on the card; support stays in the details.
    cy.contains("[data-cy=student-card]", "Ben Ortiz")
      .should("contain", "Sits by the window.")
      .click();
    cy.get("[data-cy=student-dialog]")
      .should("contain", "Sits by the window.")
      .and("contain", "EpiPen in the top drawer.");
    cy.get("[data-dialog-close]").click();

    // Only students who need support, when filtered.
    cy.get("[data-cy=support-filter]").should("contain", "(2)").click();
    cy.get("[data-cy=student-card]").should("have.length", 2);
    cy.logout();

    // Alex redeems the seed code and sees them first, on the overview.
    cy.login(ALEX);
    cy.request("POST", "/api/v1/access-codes/redeem", { code: "ALEXR-SEED3" });
    cy.visit(`/classes/${PRE_ALGEBRA}`);
    cy.get("[data-cy=support-overview]")
      .should("contain", "Ben Ortiz")
      .and("contain", "EpiPen in the top drawer.")
      .and("contain", "Grace Campbell")
      .and("contain", "English learner");

    // Grace's seat is marked on the seating chart.
    cy.get("[data-cy=tab-chart]").click();
    cy.get("[data-cy=support-seat]")
      .should("have.length", 1)
      .and("contain", "Grace Campbell")
      .and("have.attr", "title")
      .and("contain", "English learner");

    // Her seat opens her details, without the teacher's actions.
    cy.get("[data-cy=support-seat]").click();
    cy.get("[data-cy=student-dialog]")
      .should("contain", "English learner")
      .and("contain", "helps translate");
    cy.get("[data-cy=student-edit]").should("not.exist");
    cy.get("[data-cy=student-remove]").should("not.exist");
  });
});
