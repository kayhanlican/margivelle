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

  it("always says whether today has a lesson plan", () => {
    // Taylor covers Mathematics 7; its seed plans are all in the past.
    cy.login("taylor.brooks@example.com");
    cy.visit("/classes/23e00e8f-81f9-44a7-80c1-2a00bdefa507");
    cy.get("[data-cy=no-plan-today]").should("contain", "most recent");
    cy.get("[data-cy=tab-lesson]").click();
    // (On a weekend the class doesn't meet, and the section says that.)
    cy.get("[data-cy=plan-today]")
      .invoke("text")
      .should(
        "match",
        /Jordan Lee hasn't added a plan for today|doesn't meet on/,
      );
    cy.get("[data-cy=option-upcoming]").should("contain", "Coming up (0)");
    cy.contains("button", "See past plans").click();
    cy.get("[data-cy=option-past]").should("have.attr", "aria-checked", "true");
    cy.get("[data-cy=content-card]").should("have.length", 5);
    cy.logout();

    // Jordan adds today's plan (the date starts as today); it leads the tab.
    cy.login("jordan.lee@example.com");
    cy.visit("/classes/23e00e8f-81f9-44a7-80c1-2a00bdefa507");
    cy.get("[data-cy=tab-lesson]").click();
    cy.contains("button", "Add today's plan").click();
    cy.get("input[name=title]").type("Fraction Games");
    cy.get("textarea[name=content]").type("Stations around the room.");
    cy.get("[data-cy=item-editor-save]").click();
    cy.get("[data-cy=plan-today]")
      .should("contain", "Fraction Games")
      .and("not.contain", "No lesson plan for today");
    cy.get("[data-cy=tab-overview]").click();
    cy.get("[data-cy=week-table] tr")
      .should("have.length", 5)
      .first()
      .should("contain", "Mon")
      .and("contain", "Period 1")
      .and("contain", "8:00");
    cy.get("[data-cy=no-plan-today]").should("not.exist");
    cy.get("[data-cy=featured-plan]").should("contain", "Fraction Games");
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

  it("gives each weekday its own period and time", () => {
    // The second Mathematics 7 meets in period 3, but in 5 on Fridays.
    cy.login("jordan.lee@example.com");
    cy.visit("/classes/f1c31b5c-9949-4cde-96ef-0a5e46588811");
    cy.get("[data-cy=week-table]")
      .should("contain", "Period 3")
      .and("contain", "Period 5");
    cy.contains("button", "Edit details").click();

    // Untick Friday, then tick it again: it copies the nearest day set.
    cy.get("[data-cy=meeting-fri] input[type=checkbox]").uncheck();
    cy.get("[data-cy=meeting-fri]").should("contain", "Doesn't meet");
    cy.get("[data-cy=meeting-fri] input[type=checkbox]").check();
    cy.get("input[name=fri-period]").should("have.value", "3");
    cy.get("input[name=fri-period]").clear().type("7");
    cy.get("input[name=fri-start]").type("14:05");
    cy.get("input[name=fri-end]").type("14:55");
    cy.get("[data-cy=item-editor-save]").click();

    cy.get("[data-cy=week-table] tr")
      .eq(4)
      .should("contain", "Fri")
      .and("contain", "Period 7")
      .and("contain", "2:05");
    cy.contains("Periods 3, 7").should("exist");

    // A start time without an end time is caught before saving.
    cy.contains("button", "Edit details").click();
    cy.get("input[name=wed-end]").clear();
    cy.get("[data-cy=item-editor-save]").click();
    cy.contains("Wednesday: give both a start and an end time").should("exist");
  });
});
