// School access requests, settings, theme, and accessibility preferences.
const MORGAN = "morgan.chen@example.com";
const TAYLOR = "taylor.brooks@example.com";

// Pretend the operating system prefers dark (or light) before the page runs.
function stubSystemTheme(win, dark) {
  const real = win.matchMedia.bind(win);
  cy.stub(win, "matchMedia").callsFake((query) =>
    query.includes("prefers-color-scheme")
      ? {
          matches: dark,
          media: query,
          addEventListener() {},
          removeEventListener() {},
        }
      : real(query),
  );
}

describe("Teacher school access", () => {
  beforeEach(() => cy.task("seedDb"));

  it("leaving the verify page leaves no account behind", () => {
    const signUp = () => {
      cy.visit("/signup");
      cy.get("input[name=fullname]").type("Robin Hale");
      cy.get("input[name=email]").type("robin.hale@example.com");
      cy.get("input[name=password]").type("test-pass-123");
      cy.get("input[name=confirm]").type("test-pass-123");
      cy.contains("button", "Create account").click();
      cy.location("pathname").should("eq", "/signup/verify");
      cy.get("[data-cy=verify-email]").should("exist");
    };

    // Quit the code step by going back.
    signUp();
    cy.go("back");
    cy.location("pathname").should("eq", "/signup");

    // The email and password lead nowhere: there is no account.
    cy.visit("/login");
    cy.get("input[name=email]").type("robin.hale@example.com");
    cy.get("input[name=password]").type("test-pass-123");
    cy.contains("button", "Log in").click();
    cy.get(".form-error").should("contain", "No account uses this email");

    // The verify page, opened again, has nothing to resume.
    cy.visit("/signup/verify");
    cy.location("pathname").should("eq", "/signup");

    // The same details sign up again, and the code creates the account.
    signUp();
    cy.task("setVerificationCode", {
      email: "robin.hale@example.com",
      code: "123456",
    });
    cy.get("[data-cy=verify-code]").type("123456");
    cy.get("[data-cy=verify-submit]").click();
    cy.location("pathname").should("eq", "/dashboard");
    cy.get(".user-button").should("exist");
  });

  it("signs up, requests a school, and is approved by an admin", () => {
    cy.visit("/signup?role=teacher");
    cy.get("input[name=fullname]").type("Quinn Avery");
    cy.get("input[name=email]").type("quinn.avery@example.com");
    cy.get("input[name=password]").type("test-pass-123");
    cy.get("input[name=confirm]").type("test-pass-123");
    cy.contains("button", "Create account").click();

    // No account exists until the emailed code is entered on its own page.
    cy.location("pathname").should("eq", "/signup/verify");
    cy.get(".user-button").should("not.exist");
    cy.get("[data-cy=verify-email]").should(
      "contain",
      "quinn.avery@example.com",
    );
    cy.task("setVerificationCode", {
      email: "quinn.avery@example.com",
      code: "123456",
    });
    cy.get("[data-cy=verify-code]").type("123456");
    cy.get("[data-cy=verify-submit]").click();
    cy.get("[data-cy=verify-email]").should("not.exist");

    cy.get("[data-cy=send-request]").should("be.disabled");
    cy.contains("label.choice", "Arbor Creek")
      .find("[data-cy=school-option]")
      .check();
    cy.get("#request-message").type("Room 114, grade 7.");
    cy.get("[data-cy=send-request]").click();
    cy.get("[data-cy=request-pending]").should("contain", "Arbor Creek");
    cy.get("[data-cy=check-status]").click();
    cy.get("[data-cy=check-status-result]").should(
      "contain",
      "Still waiting for a decision",
    );
    cy.contains(".nav-link", "Substitute access").should("not.exist");
    cy.logout();

    cy.login(MORGAN);
    cy.visit("/dashboard");
    cy.get("[data-cy=pending-count]").should("have.text", "2");
    cy.get("[data-cy=review-requests]").click();
    cy.contains("[data-cy=request-row]", "Quinn Avery")
      .find("[data-cy=approve-request]")
      .click();
    cy.get("[data-cy=confirm]").click();
    cy.contains("Quinn Avery now has access").should("exist");
    cy.get("[data-cy=requests-tab-history]").click();
    cy.contains("[data-cy=request-row]", "Quinn Avery").should(
      "contain",
      "Approved",
    );
    cy.logout();

    cy.request("POST", "/api/v1/accounts/sessions", {
      email: "quinn.avery@example.com",
      password: "test-pass-123",
    });
    cy.visit("/dashboard");
    cy.get("[data-cy=create-class]").should("exist");
  });

  it("shows a rejected teacher the reason and lets them ask again", () => {
    cy.login("drew.patel@example.com");
    cy.visit("/dashboard");
    cy.get("[data-cy=request-rejected]").should("contain", "staff list");
    cy.get("[data-cy=ask-again]").click();
    cy.get("[data-cy=school-option]").should("have.length", 2);
  });
});

describe("Appearance and accessibility", () => {
  beforeEach(() => cy.task("seedDb"));

  it("follows the system theme until the user picks one", () => {
    cy.login(TAYLOR);
    cy.visit("/dashboard", {
      onBeforeLoad: (win) => stubSystemTheme(win, true),
    });
    cy.document().its("documentElement.dataset.theme").should("eq", "dark");
    cy.visit("/dashboard", {
      onBeforeLoad: (win) => stubSystemTheme(win, false),
    });
    cy.document().its("documentElement.dataset.theme").should("eq", "light");

    cy.visit("/settings/appearance");
    cy.get("[data-cy=theme-dark]").click();
    cy.contains("Saved.").should("exist");
    cy.get("body").should(($body) => {
      expect(getComputedStyle($body[0]).backgroundColor).to.equal(
        "rgb(14, 16, 15)",
      );
    });
  });

  it("applies the saved theme before the app renders, on any device", () => {
    cy.login(TAYLOR);
    cy.request("PATCH", "/api/v1/accounts/me/settings", { theme: "dark" });
    cy.visit("/dashboard");
    cy.document().its("documentElement.dataset.theme").should("eq", "dark");
    // A fresh browser has no local copy: the account's setting still wins.
    cy.clearLocalStorage();
    cy.visit("/dashboard", {
      onBeforeLoad: (win) => stubSystemTheme(win, false),
    });
    cy.document().its("documentElement.dataset.theme").should("eq", "dark");
    // And the next load paints dark before React runs.
    cy.visit("/dashboard", {
      onBeforeLoad(win) {
        stubSystemTheme(win, false);
        win.document.addEventListener("readystatechange", () => {
          win.themeAtParse = win.document.documentElement.dataset.theme;
        });
      },
    });
    cy.window().its("themeAtParse").should("eq", "dark");
  });

  it("keeps accessibility preferences across reloads", () => {
    cy.login(TAYLOR);
    cy.visit("/settings/accessibility");
    cy.get("[data-cy=text_size-xlarge]").check();
    cy.contains("Saved.").should("exist");
    cy.get("[data-cy=contrast-high]").check();
    cy.get("[data-cy=motion-reduced]").check();
    cy.contains("Saved.").should("exist");
    cy.reload();
    cy.document().then((doc) => {
      const data = doc.documentElement.dataset;
      expect(data.textSize).to.equal("xlarge");
      expect(data.contrast).to.equal("high");
      expect(data.motion).to.equal("reduced");
      expect(getComputedStyle(doc.documentElement).fontSize).to.equal("20px");
    });
  });

  it("opens settings from the account menu and uploads a photo", () => {
    cy.login(TAYLOR);
    cy.visit("/dashboard");
    cy.get("[data-cy=user-menu], .user-button").first().click();
    cy.get("[data-cy=menu-settings]").click();
    cy.location("pathname").should("eq", "/settings/appearance");
    cy.get("[data-cy=settings-profile]").click();
    cy.get("[data-cy=photo-input]").selectFile("tests/fixtures/photo.png", {
      force: true,
    });
    cy.contains("Photo updated.").should("exist");
    cy.get(".user-button img").should("exist");
    cy.get("[data-cy=photo-input]").selectFile(
      {
        contents: Cypress.Buffer.from("not really an image"),
        fileName: "fake.png",
        mimeType: "image/png",
      },
      { force: true },
    );
    cy.contains("Photos must be PNG, JPEG, or WebP images.").should("exist");
  });
});
