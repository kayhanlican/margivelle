// Contact Support, before and after logging in.
describe("Contact support", () => {
  beforeEach(() => cy.task("seedDb"));

  it("lets a visitor send a message and shows the address", () => {
    cy.visit("/");
    cy.get("[data-cy=footer-support]").click();
    cy.location("pathname").should("eq", "/support");
    cy.get("[data-cy=support-email] a")
      .should("have.text", "support@margivelle.com")
      .and("have.attr", "href", "mailto:support@margivelle.com");
    cy.get("input[name=name]").type("Pat Visitor");
    cy.get("input[name=email]").type("pat.visitor@example.com");
    cy.get("input[name=subject]").type("Question about codes");
    cy.get("textarea[name=message]").type("How long does a code last?");
    cy.get("[data-cy=support-submit]").click();
    cy.get("[data-cy=support-sent]").should(
      "contain",
      "We'll reply to pat.visitor@example.com",
    );
  });

  it("sends as the account from the account menu", () => {
    cy.login("taylor.brooks@example.com");
    cy.visit("/dashboard");
    cy.get(".user-button").click();
    cy.get("[data-cy=menu-support]").click();
    cy.get("[data-cy=support-as]").should(
      "contain",
      "taylor.brooks@example.com",
    );
    cy.get("input[name=email]").should("not.exist");
    cy.get("input[name=subject]").type("Seating chart");
    cy.get("textarea[name=message]").type(
      "The chart for period 1 looks empty.",
    );
    cy.get("[data-cy=support-submit]").click();
    cy.get("[data-cy=support-sent]").should(
      "contain",
      "We'll reply to taylor.brooks@example.com",
    );
  });

  it("is linked from the login page", () => {
    cy.visit("/login");
    cy.contains("a", "Contact support").click();
    cy.location("pathname").should("eq", "/support");
  });

  it("links Help in the home page header to the contact section", () => {
    cy.visit("/");
    cy.get("[data-cy=nav-help]").click();
    cy.location("hash").should("eq", "#help");
    cy.get("#help").should("be.visible");
    cy.window().its("scrollY").should("be.greaterThan", 0);
    cy.get("[data-cy=help-email]").should(
      "have.attr",
      "href",
      "mailto:support@margivelle.com",
    );
    cy.get("[data-cy=help-phone]")
      .should("have.text", "+1 (734) 277-8273")
      .and("have.attr", "href", "tel:+17342778273");
    cy.get("[data-cy=help-address]").should("contain", "Ann Arbor, MI 48104");
    cy.get("[data-cy=help-contact-support]").click();
    cy.location("pathname").should("eq", "/support");
  });
});
