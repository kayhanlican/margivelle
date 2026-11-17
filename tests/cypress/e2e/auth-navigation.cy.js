import { mathUuid } from "../support/helpers.js";

describe("Browser authentication and classroom navigation", () => {
  it("signs in through the actual form and signs out", () => {
    cy.visit("/login");
    cy.get('input[type="email"]').type("teacher1@example.com");
    cy.get('input[type="password"]').type("password123", { log: false });
    cy.get('button[type="submit"]').click();
    cy.location("pathname").should("eq", "/dashboard");
    cy.contains("Welcome, Teacher One!").should("be.visible");
    cy.contains("button", "Log Out").click();
    cy.location("pathname").should("eq", "/login");
    cy.request({ url: "/api/v1/accounts/sessions/me", failOnStatusCode: false })
      .its("status")
      .should("eq", 403);
  });

  it("recovers from incorrect credentials without clearing the email", () => {
    cy.visit("/login");
    cy.get('input[type="email"]').type("teacher1@example.com");
    cy.get('input[type="password"]').type("wrong-password", { log: false });
    cy.get('button[type="submit"]').click();
    cy.contains("Wrong email or password").should("be.visible");
    cy.get('input[type="email"]').should("have.value", "teacher1@example.com");
    cy.get('input[type="password"]')
      .clear()
      .type("password123", { log: false });
    cy.get('button[type="submit"]').click();
    cy.contains("Welcome, Teacher One!").should("be.visible");
  });

  it("loads a bookmarked classroom URL instead of a server 404 [existing bug 1]", () => {
    cy.loginAs();
    cy.visit({ url: `/classes/${mathUuid}`, failOnStatusCode: false });
    cy.get(".classroom-hero h1").should("have.text", "Math");
  });
});
