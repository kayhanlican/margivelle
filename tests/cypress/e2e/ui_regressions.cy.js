// Regression tests for dialogs, styling, navigation, and access codes.
const JORDAN = "jordan.lee@example.com";
const TAYLOR = "taylor.brooks@example.com";
const MATH_SUPPORT = "/classes/93f57d42-4b72-4529-8a02-6c9f7950dd9f";

// A dialog must be a full-screen overlay attached to <body>, not page content.
function shouldBeOverlay() {
  cy.get(".dialog-backdrop")
    .should("have.length", 1)
    .and("be.visible")
    .and(($backdrop) => {
      expect(getComputedStyle($backdrop[0]).position).to.equal("fixed");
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

  it("are hidden until opened, trap focus, and close with Escape", () => {
    cy.get("[data-cy=dialog]").should("not.exist");
    cy.get("[data-cy=tab-note]").click();
    cy.get("[data-cy=dialog]").should("not.exist");

    cy.get("[data-cy=edit-item]").first().click();
    shouldBeOverlay();
    cy.get("[data-cy=dialog]").should("contain", "Edit classroom note");
    cy.focused().should("have.attr", "name", "title");
    cy.get("body").should("have.class", "has-dialog");
    cy.get("body").type("{esc}");
    cy.get("[data-cy=dialog]").should("not.exist");
    cy.get("body").should("not.have.class", "has-dialog");

    cy.get("[data-cy=delete-item]").first().click();
    shouldBeOverlay();
    cy.get("[role=alertdialog]").should(
      "contain",
      "Delete this classroom note?",
    );
    cy.focused().should("contain", "Cancel");
    cy.contains("[role=alertdialog] button", "Cancel").click();
    cy.get("[data-cy=dialog]").should("not.exist");

    cy.get("[data-cy=tab-student]").click();
    cy.get("[data-cy=dialog]").should("not.exist");
  });

  it("styles buttons and fields from the design system", () => {
    cy.get("[data-cy=tab-lesson]").click();
    cy.get("[data-cy=add-item]").should(($button) => {
      const style = getComputedStyle($button[0]);
      expect(style.backgroundColor).to.equal("rgb(31, 90, 76)");
      expect(style.cursor).to.equal("pointer");
    });
    cy.get("[data-cy=add-item]").click();
    cy.get("[data-cy=dialog] input[name=title]")
      .should("have.attr", "placeholder")
      .and("match", /^e\.g\./);
    cy.get("[data-cy=dialog] input[name=title]").should(($input) => {
      expect(getComputedStyle($input[0]).borderTopLeftRadius).to.equal("5px");
    });
  });

  it("moves a student to another seat in the seating editor", () => {
    cy.get("[data-cy=tab-chart]").click();
    cy.get(".chart-bar [data-cy=edit-item]").click();
    shouldBeOverlay();
    cy.get("button[aria-label^='Row 1, seat 1']").click();
    cy.contains(".picker-item", "Henry King").click();
    cy.contains("button", "Save changes").click();
    cy.get("[data-cy=dialog]").should("not.exist");
    cy.contains(".chart-size", "5 seated").should("exist");
  });

  it("keeps the Classes navigation item active inside a class", () => {
    cy.contains(".nav-link", "Classes").should("have.class", "active");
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

  it("generates in steps and moves a revoked code to Past", () => {
    cy.visit("/access-codes");
    cy.get("[data-cy=open-access-form]").click();
    shouldBeOverlay();
    cy.get("[data-cy=next-step]").should("be.disabled");
    cy.generateCode("Math Support", ["lesson_plans", "notes"]);
    cy.get("[data-cy=generated-code]")
      .invoke("text")
      .then((code) => {
        cy.get("[data-cy=code-done]").click();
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

  it("tells sections of the same course apart in code summaries", () => {
    cy.visit("/access-codes");
    cy.get("[data-cy=open-access-form]").click();
    // Jordan teaches Mathematics 7 in period 1, and in 3 (5 on Fridays).
    cy.generateCode("Mathematics 7", ["lesson_plans"]);
    cy.get("[data-cy=summary-classes]").should(
      "have.text",
      "Mathematics 7 · Period 1, Mathematics 7 · Periods 3, 5",
    );
    cy.get("[data-cy=code-done]").click();
    cy.get("[data-code=TAYLR-SEED2]").should(
      "contain",
      "Mathematics 7 · Period 1, Algebra I · Period 2, Mathematics 7 · Periods 3, 5",
    );
  });

  it("shares an unused code by email from a dialog", () => {
    cy.visit("/access-codes");
    cy.get("[data-code=CPYMX-SEED4] [data-cy=share-code]").click();
    shouldBeOverlay();
    cy.focused().should("have.attr", "name", "email");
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

describe("Substitute access windows", () => {
  beforeEach(() => {
    cy.task("seedDb");
    cy.login(TAYLOR);
    cy.visit("/dashboard");
  });

  it("shows only active and upcoming windows", () => {
    // Seed: Taylor has one active code, one expired, and one revoked.
    cy.get("[data-cy=access-window]").should("have.length", 1);
    cy.get("[data-cy=access-window]").first().should("contain", "Active");
    cy.get("[data-cy=access-windows]").should("not.contain", "Revoked");
    cy.get("[data-cy=access-windows]").should("not.contain", "Expired");
  });
});

describe("Desktop layout with long names", () => {
  // The longest class name and room the API accepts, as single words.
  const LONG_NAME = "Interdisciplinary".repeat(12).slice(0, 200);
  const LONG_ROOM = "R".repeat(100);

  function shouldNotScrollSideways() {
    cy.document().should((doc) => {
      const root = doc.documentElement;
      expect(root.scrollWidth).to.be.at.most(root.clientWidth);
    });
  }

  beforeEach(() => {
    cy.task("seedDb");
    cy.login(JORDAN);
    cy.request("POST", "/api/v1/classes", {
      name: LONG_NAME,
      room: LONG_ROOM,
      meetings: [{ weekday: "mon", period: 6 }],
    })
      .its("body.class_uuid")
      .as("classUuid");
  });

  it("wraps a maximum-length class name instead of widening pages", function () {
    cy.request("POST", "/api/v1/access-codes", {
      class_uuids: [this.classUuid],
      starts_at: new Date(Date.now() - 3600e3).toISOString(),
      ends_at: new Date(Date.now() + 86400e3).toISOString(),
      shared: {
        lesson_plans: true,
        notes: false,
        roster: false,
        seating_chart: false,
      },
    })
      .its("body.code")
      .as("code");
    for (const path of [
      "/dashboard",
      `/classes/${this.classUuid}`,
      "/access-codes",
    ]) {
      cy.visit(path);
      cy.contains(LONG_NAME.slice(0, 40)).should("be.visible");
      shouldNotScrollSideways();
    }

    // The substitute's dashboard lists the class and its access window.
    cy.logout();
    cy.login("alex.rivera@example.com");
    cy.get("@code").then((code) => {
      cy.request("POST", "/api/v1/access-codes/redeem", { code });
    });
    cy.visit("/dashboard");
    cy.contains(LONG_NAME.slice(0, 40)).should("be.visible");
    shouldNotScrollSideways();
  });
});
