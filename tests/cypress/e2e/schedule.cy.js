// The teacher dashboard lists every class, then shows the week as a
// calendar on a timeline or as a list; every class in it opens the class.

describe("Teacher schedule", () => {
  beforeEach(() => {
    cy.task("seedDb");
    cy.login("jordan.lee@example.com");
    cy.visit("/dashboard");
  });

  it("shows all classes, and the week as a calendar or a list", () => {
    cy.get("[data-cy=class-card]").should("have.length", 6);

    // Calendar: days across, placed by time.  Math Support is only on
    // Friday; the second Mathematics 7 is at 1:00 on Fridays.
    cy.get("[data-cy=calendar-day]").should("have.length", 5);
    cy.get("[data-cy=schedule-calendar] [role=group][aria-label=Tuesday]")
      .should("not.contain", "Math Support")
      .and("contain", "Algebra I");
    cy.get("[data-cy=schedule-calendar] [role=group][aria-label=Friday]")
      .should("contain", "Math Support")
      .and("contain", "1:00");
    cy.contains(
      "[data-cy=schedule-calendar] [aria-label=Monday] [data-cy=schedule-class]",
      "8:00",
    ).then(($early) => {
      cy.contains(
        "[data-cy=schedule-calendar] [aria-label=Monday] [data-cy=schedule-class]",
        "11:30",
      ).should(($late) => {
        // Later classes sit lower, longer classes are taller.
        expect($late.position().top).to.be.greaterThan($early.position().top);
      });
    });

    // List view, remembered after a reload.
    cy.get("[data-cy=option-list]").click();
    cy.get("[data-cy=schedule-calendar]").should("not.exist");
    cy.reload();
    cy.contains("[data-cy=schedule-list] .schedule-day", "Monday")
      .find("[data-cy=schedule-class]")
      .should("have.length", 3);
    cy.contains("[data-cy=schedule-list] .schedule-day", "Friday")
      .find("[data-cy=schedule-class]")
      .first()
      .should("contain", "11:30");

    // A class in the schedule opens its page.
    cy.get("[data-cy=option-calendar]").click();
    cy.contains("[data-cy=schedule-class]", "Math Support").click();
    cy.get("[data-cy=class-name]").should("have.text", "Math Support");
  });
});
