import { addNote, mathApi, saveEditor } from "../support/helpers.js";

describe("Failed saves preserve input and permit retry", () => {
  beforeEach(() => {
    cy.loginAs();
    cy.openClassroom();
  });

  for (const mode of ["server", "network", "validation"]) {
    it(`recovers from a ${mode} error without duplicating a note`, () => {
      let unavailable = true;
      cy.intercept("POST", `${mathApi}/notes`, (request) => {
        if (!unavailable) return request.continue();
        // Keep the outage active across Chrome's automatic connection retries.
        if (mode === "network") return request.destroy();
        return request.reply({
          statusCode: mode === "validation" ? 400 : 500,
          body: { message: "Injected save failure" },
        });
      }).as("failedSave");
      addNote("Retry note", "Keep this unsaved text.");
      saveEditor();
      cy.wait("@failedSave");
      cy.get('[role="dialog"] [role="alert"]').should("be.visible");
      cy.field("Title").should("have.value", "Retry note");
      cy.field("Content").should("have.value", "Keep this unsaved text.");
      cy.get('[role="dialog"]')
        .contains("button", "Save Changes")
        .should("be.enabled");
      cy.task("db:snapshot").then((state) => {
        expect(
          state.classroom_notes.filter((note) => note.title === "Retry note"),
        ).to.have.length(0);
        unavailable = false;
      });
      saveEditor();
      cy.get('[role="dialog"]').should("not.exist");
      cy.contains("h3", "Retry note").should("be.visible");
      cy.task("db:snapshot").then((state) => {
        expect(
          state.classroom_notes.filter((note) => note.title === "Retry note"),
        ).to.have.length(1);
      });
      cy.openClassroom();
      cy.contains("button.classroom-tab", "Classroom Notes").click();
      cy.contains("p", "Keep this unsaved text.").should("be.visible");
    });
  }

  it("retains lesson fields after a rejected save", () => {
    cy.contains("button.classroom-tab", "Lesson Plans").click();
    cy.contains("button", "Add Lesson Plan").click();
    cy.field("Title").type("Retry lesson");
    cy.field("Lesson Date").type("2026-11-18");
    cy.field("Content").type("Lesson must survive a failed request.");
    cy.intercept(
      { method: "POST", pathname: `${mathApi}/lesson-plans`, times: 1 },
      { statusCode: 500, body: { message: "Injected lesson failure" } },
    ).as("failedLesson");
    saveEditor();
    cy.wait("@failedLesson");
    cy.field("Title").should("have.value", "Retry lesson");
    cy.field("Lesson Date").should("have.value", "2026-11-18");
    cy.field("Content").should(
      "have.value",
      "Lesson must survive a failed request.",
    );
    cy.get('[role="dialog"] [role="alert"]').should(
      "contain",
      "Injected lesson failure",
    );
    saveEditor();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("h3", "Retry lesson").should("be.visible");
  });

  it("keeps the old note when an edit fails, then persists the retry", () => {
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("article", "Seed Note").contains("button", "Edit").click();
    cy.field("Content").clear().type("Updated emergency instructions");
    cy.intercept(
      { method: "PATCH", pathname: `${mathApi}/notes/1`, times: 1 },
      { statusCode: 500, body: { message: "Edit failed" } },
    ).as("failedEdit");
    saveEditor();
    cy.wait("@failedEdit");
    cy.field("Content").should("have.value", "Updated emergency instructions");
    cy.task("db:snapshot").then((state) => {
      expect(state.classroom_notes[0].content).to.equal(
        "Emergency instructions",
      );
    });
    saveEditor();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("p", "Updated emergency instructions").should("be.visible");
  });

  it("keeps delete confirmation usable after failure and deletes on retry", () => {
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("article", "Seed Note").contains("button", "Delete").click();
    cy.intercept(
      { method: "DELETE", pathname: `${mathApi}/notes/1`, times: 1 },
      { statusCode: 500, body: { message: "Deletion failed" } },
    ).as("failedDelete");
    cy.get('[role="alertdialog"]').contains("button", "Delete").click();
    cy.wait("@failedDelete");
    cy.get('[role="alertdialog"] [role="alert"]').should(
      "contain",
      "Deletion failed",
    );
    cy.task("db:snapshot").its("classroom_notes").should("have.length", 1);
    cy.get('[role="alertdialog"]')
      .contains("button", "Delete")
      .should("be.enabled")
      .click();
    cy.get('[role="alertdialog"]').should("not.exist");
    cy.contains("h3", "Seed Note").should("not.exist");
    cy.task("db:snapshot").its("classroom_notes").should("have.length", 0);
  });

  it("cancels unsaved note changes without sending a mutation", () => {
    let writes = 0;
    cy.intercept("POST", `${mathApi}/notes`, (request) => {
      writes += 1;
      request.continue();
    });
    addNote("Cancelled note", "Do not save this.");
    cy.get('[role="dialog"]').contains("button", "Cancel").click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.task("db:snapshot").then((state) => {
      expect(writes).to.equal(0);
      expect(state.classroom_notes).to.have.length(1);
    });
  });

  it("does not silently discard typing permitted while a save is pending", () => {
    cy.intercept("POST", `${mathApi}/notes`, (request) => {
      request.continue((response) => response.setDelay(2000));
    }).as("slowSave");
    addNote("Slow note", "Original draft");
    saveEditor();
    cy.get('[role="dialog"]')
      .contains("button", "Saving...")
      .should("be.disabled");
    cy.field("Content").then(($field) => {
      if ($field.is(":disabled") || $field.prop("readOnly")) {
        cy.wait("@slowSave");
        cy.get('[role="dialog"]').should("not.exist");
      } else {
        cy.field("Content").type(" with additional typing");
        cy.wait("@slowSave");
        cy.get("body").should(($body) => {
          const expected = "Original draft with additional typing";
          const retainedDraft = $body
            .find('[role="dialog"] textarea')
            .toArray()
            .some((field) => field.value === expected);
          const displayedSave = $body
            .find(".classroom-card-body")
            .toArray()
            .some((content) => content.textContent.includes(expected));
          expect(
            retainedDraft || displayedSave,
            "new typing remains saved or available as a draft",
          ).to.equal(true);
        });
      }
    });
  });
});
