// Six simple examples of working behavior. Each test starts with fresh test data.

describe("Simple, human-readable classroom tests", () => {
  it("Teacher login: valid credentials open the teacher dashboard", () => {
    // Given: the teacher is on the login page.
    cy.visit("/login");

    // When: the teacher enters valid credentials and signs in.
    cy.get("#login-email").type("teacher1@example.com");
    cy.get("#login-password").type("password123", { log: false });
    cy.contains("button", "Log In").click();

    // Then: the dashboard welcomes the teacher by name.
    cy.location("pathname").should("equal", "/dashboard");
    cy.contains("Welcome, Teacher One!").should("be.visible");
  });

  it("Incorrect password: an error appears and the email is kept", () => {
    // Given: a valid teacher email and an incorrect password.
    cy.visit("/login");
    cy.get("#login-email").type("teacher1@example.com");
    cy.get("#login-password").type("incorrect-password", { log: false });

    // When: the teacher attempts to sign in.
    cy.contains("button", "Log In").click();

    // Then: the error is visible, and the form is ready for another attempt.
    cy.contains("Wrong email or password").should("be.visible");
    cy.location("pathname").should("equal", "/login");
    cy.get("#login-email").should("have.value", "teacher1@example.com");
    cy.contains("button", "Log In").should("be.enabled");
  });

  it("View a lesson plan: the saved title and instructions appear", () => {
    // Given: the teacher has opened the Math classroom from the dashboard.
    cy.loginAs("teacher");
    cy.openClassroom("Math");

    // When: the teacher selects Lesson Plans.
    cy.contains("button.classroom-tab", "Lesson Plans").click();

    // Then: the fixture lesson's title and instructions are visible.
    cy.contains("h3", "Seed Lesson").should("be.visible");
    cy.contains("p", "Read chapter one").should("be.visible");
  });

  it("Create a classroom note: the saved note remains after reopening", () => {
    // Given: the teacher is adding a classroom note.
    cy.loginAs("teacher");
    cy.openClassroom("Math");
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("button", "Add Note").click();

    // When: the teacher enters a title and content, then saves.
    cy.field("Title").type("Simple classroom note");
    cy.field("Content").type("Please use the blue folder.");
    cy.get('[role="dialog"]').contains("button", "Save Changes").click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("h3", "Simple classroom note").should("be.visible");

    // Then: leaving and reopening the classroom still shows the saved note.
    cy.openClassroom("Math");
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("article", "Simple classroom note")
      .should("be.visible")
      .and("contain", "Please use the blue folder.");
  });

  it("Move a seated student: the student appears only in the new seat", () => {
    // Given: a new two-by-two seating chart in the Math classroom.
    cy.loginAs("teacher");
    cy.openClassroom("Math");
    cy.contains("button.classroom-tab", "Seating Charts").click();
    cy.contains("button", "Create Seating Chart").click();
    cy.field("Chart Name").type("Simple seating chart");
    cy.field("Rows").type("2");
    cy.field("Columns").type("2");
    cy.get('[role="dialog"]').contains("button", "Create Grid").click();

    // When: Student One is assigned to the first seat, then moved to the last.
    cy.get('button[aria-label="Row 1, column 1: Empty"]').click();
    cy.get(".classroom-seat-picker select").select("Student One");
    cy.get('button[aria-label="Row 2, column 2: Empty"]').click();
    cy.get(".classroom-seat-picker select").select("Student One");
    cy.get('[role="dialog"]').contains("button", "Save Chart").click();
    cy.get('[role="dialog"]').should("not.exist");

    // Then: the old seat is empty, and exactly one seat contains Student One.
    cy.get('.classroom-seat[title="Row 1, Column 1"]').should(
      "contain",
      "Empty",
    );
    cy.get('.classroom-seat[title="Row 2, Column 2"]').should(
      "contain",
      "Student One",
    );
    cy.get(".classroom-seat-student")
      .filter(':contains("Student One")')
      .should("have.length", 1);
  });

  it("Cancel a new note: the unsaved note does not appear", () => {
    // Given: the teacher has entered a new note but has not saved it.
    cy.loginAs("teacher");
    cy.openClassroom("Math");
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("button", "Add Note").click();
    cy.field("Title").type("Cancelled simple note");
    cy.field("Content").type("This text must not be saved.");

    // When: the teacher cancels and reopens the classroom's notes.
    cy.get('[role="dialog"]').contains("button", "Cancel").click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.openClassroom("Math");
    cy.contains("button.classroom-tab", "Classroom Notes").click();

    // Then: existing notes load, but the cancelled note is absent.
    cy.contains("h3", "Seed Note").should("be.visible");
    cy.contains("h3", "Cancelled simple note").should("not.exist");
    cy.contains("p", "This text must not be saved.").should("not.exist");
  });
});
