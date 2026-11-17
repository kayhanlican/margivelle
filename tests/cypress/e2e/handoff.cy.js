import {
  addNote,
  localInputTime,
  mathApi,
  saveEditor,
} from "../support/helpers.js";

describe("Teacher-to-substitute browser handoff", () => {
  it("loads the current frontend and classroom materials", () => {
    cy.loginAs();
    cy.openClassroom();
    cy.contains("button.classroom-tab", "Lesson Plans").click();
    cy.contains("h3", "Seed Lesson").should("be.visible");
    cy.contains("p", "Read chapter one").should("be.visible");
  });

  it("shares only selected classes and preserves read-only access", () => {
    cy.loginAs();
    cy.openClassroom();
    addNote("Handoff instructions", "Use the blue folder.");
    saveEditor();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("h3", "Handoff instructions").should("be.visible");
    cy.contains("button", "Back to Dashboard").click();
    cy.contains("button", "Generate Access Code").click();
    cy.contains("label.teacher-class-checkbox", "Math").find("input").check();
    cy.contains("label.teacher-class-checkbox", "Science")
      .find("input")
      .uncheck();
    cy.get("#access-start").type(
      localInputTime(new Date(Date.now() - 3600000)),
    );
    cy.get("#access-end").type(localInputTime(new Date(Date.now() + 3600000)));
    cy.intercept("POST", "/api/v1/access-codes").as("createCode");
    cy.contains("button", "Create Access Code").click();
    cy.wait("@createCode").its("response.statusCode").should("eq", 201);
    cy.get(".teacher-generated-code strong")
      .invoke("text")
      .then((code) => {
        cy.contains("button", "Log Out").click();
        cy.loginAs("substitute");
        cy.visit("/dashboard");
        cy.get('input[aria-label="Classroom access code"]').type(code);
        cy.get(".sub-access-form button[type='submit']").click();
      });
    cy.contains(".sub-class-card", "Math").should("be.visible");
    cy.get(".sub-class-card").should("have.length", 1);
    cy.contains(".sub-class-card", "Science").should("not.exist");
    cy.contains("button.sub-class-card", "Math").click();
    cy.contains("Read-Only Access").should("be.visible");
    cy.contains("button.classroom-tab", "Classroom Notes").click();
    cy.contains("h3", "Handoff instructions").should("be.visible");
    cy.contains("button", "Add Note").should("not.exist");
    cy.contains("button", "Edit Classroom").should("not.exist");
    cy.request({
      method: "PATCH",
      url: mathApi,
      body: { name: "Unauthorized" },
      failOnStatusCode: false,
    })
      .its("status")
      .should("eq", 403);
  });

  it("shows invalid-code feedback and allows correction without losing the code", () => {
    cy.loginAs("substitute");
    cy.visit("/dashboard");
    cy.get('input[aria-label="Classroom access code"]').type("INVALID-CODE");
    cy.get(".sub-access-form button[type='submit']").click();
    cy.contains("Invalid access code.").should("be.visible");
    cy.get('input[aria-label="Classroom access code"]').should(
      "have.value",
      "INVALID-CODE",
    );
    cy.get(".sub-access-form button[type='submit']").should("be.enabled");
    cy.task("db:snapshot").its("class_members").should("have.length", 0);
  });

  it("recovers after a failed code-redemption request", () => {
    cy.loginAs();
    const now = Date.now();
    cy.request("POST", "/api/v1/access-codes", {
      class_ids: [1],
      access_starts_at: new Date(now - 3600000).toISOString(),
      access_ends_at: new Date(now + 3600000).toISOString(),
    }).then(({ body }) => {
      cy.loginAs("substitute");
      cy.visit("/dashboard");
      cy.intercept(
        { method: "POST", pathname: "/api/v1/access-codes/redeem", times: 1 },
        {
          statusCode: 500,
          body: { message: "Redemption service unavailable" },
        },
      ).as("failedRedemption");
      cy.get('input[aria-label="Classroom access code"]').type(body.code);
      cy.get(".sub-access-form button[type='submit']").click();
      cy.wait("@failedRedemption");
      cy.contains("Redemption service unavailable").should("be.visible");
      cy.get('input[aria-label="Classroom access code"]').should(
        "have.value",
        body.code,
      );
      cy.task("db:snapshot").its("class_members").should("have.length", 0);
      cy.get(".sub-access-form button[type='submit']").click();
      cy.contains("button.sub-class-card", "Math").should("be.visible");
      cy.task("db:snapshot").its("class_members").should("have.length", 1);
    });
  });

  it("explains a dashboard refresh failure after successful redemption", () => {
    cy.loginAs();
    const now = Date.now();
    cy.request("POST", "/api/v1/access-codes", {
      class_ids: [1],
      access_starts_at: new Date(now - 3600000).toISOString(),
      access_ends_at: new Date(now + 3600000).toISOString(),
    }).then(({ body }) => {
      cy.loginAs("substitute");
      cy.intercept("GET", "/api/v1/classes").as("initialClasses");
      cy.visit("/dashboard");
      cy.wait("@initialClasses");
      cy.contains("No classrooms currently available").should("be.visible");
      cy.intercept(
        { method: "GET", pathname: "/api/v1/classes", times: 1 },
        { statusCode: 500, body: { message: "Refresh unavailable" } },
      ).as("failedRefresh");
      cy.get('input[aria-label="Classroom access code"]').type(body.code);
      cy.get(".sub-access-form button[type='submit']").click();
      cy.wait("@failedRefresh");
      cy.task("db:snapshot").its("class_members").should("have.length", 1);
      cy.get(".sub-main [role='alert']").should("be.visible");
      cy.contains("button", "Refresh").click();
      cy.contains("button.sub-class-card", "Math").should("be.visible");
    });
  });

  it("keeps future grants unavailable until their window starts", () => {
    cy.loginAs();
    const tomorrow = Date.now() + 86400000;
    cy.request("POST", "/api/v1/access-codes", {
      class_ids: [1],
      access_starts_at: new Date(tomorrow).toISOString(),
      access_ends_at: new Date(tomorrow + 3600000).toISOString(),
    }).then(({ body }) => {
      cy.loginAs("substitute");
      cy.visit("/dashboard");
      cy.get('input[aria-label="Classroom access code"]').type(body.code);
      cy.get(".sub-access-form button[type='submit']").click();
      cy.contains("Upcoming Classroom Access").should("be.visible");
      cy.get(".sub-class-card").should("not.exist");
      cy.request({ url: mathApi, failOnStatusCode: false })
        .its("status")
        .should("eq", 404);
    });
  });
});
