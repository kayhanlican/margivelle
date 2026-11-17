import { mathApi, saveEditor } from "../support/helpers.js";

function beginChart(name = "Browser Chart") {
  cy.contains("button.classroom-tab", "Seating Charts").click();
  cy.contains("button", "Create Seating Chart").click();
  cy.field("Chart Name").type(name);
  cy.field("Rows").type("2");
  cy.field("Columns").type("2");
  cy.get('[role="dialog"]').contains("button", "Create Grid").click();
}

function assign(row, column, student) {
  cy.get(
    `[role="dialog"] button[aria-label^="Row ${row}, column ${column}:"]`,
  ).click();
  cy.get(".classroom-seat-picker select").select(student);
}

function savedChart() {
  return cy.task("db:snapshot").then((state) => {
    expect(state.seating_charts).to.have.length(1);
    return state;
  });
}

describe("Seating-chart browser editing", () => {
  beforeEach(() => {
    cy.loginAs();
    cy.openClassroom();
  });

  it("creates, assigns and reopens a persistent chart", () => {
    beginChart();
    assign(1, 1, "Student One");
    assign(2, 2, "Student Two");
    saveEditor("Save Chart");
    cy.get('[role="dialog"]').should("not.exist");
    cy.get('.classroom-seat[title="Row 1, Column 1"]').should(
      "contain",
      "Student One",
    );
    savedChart().then((state) => {
      expect(state.seating_assignments).to.have.length(2);
      expect(state.seating_charts[0].row_count).to.equal(2);
    });
    cy.openClassroom();
    cy.contains("button.classroom-tab", "Seating Charts").click();
    cy.get('.classroom-seat[title="Row 2, Column 2"]').should(
      "contain",
      "Student Two",
    );
    cy.get(".classroom-chart-title-row").contains("button", "Edit").click();
    cy.get('button[aria-label="Row 1, column 1: Student One"]').should(
      "be.visible",
    );
  });

  it("moves a student rather than creating duplicate seats", () => {
    beginChart();
    assign(1, 1, "Student One");
    assign(2, 2, "Student One");
    cy.get('button[aria-label="Row 1, column 1: Empty"]').should("exist");
    saveEditor("Save Chart");
    savedChart().then((state) => {
      expect(state.seating_assignments).to.have.length(1);
      expect(state.seating_assignments[0]).to.include({
        student_id: 1,
        row: 2,
        column: 2,
      });
    });
  });

  it("clears a seat and preserves the empty grid", () => {
    beginChart();
    assign(1, 1, "Student One");
    assign(1, 1, "Empty seat");
    saveEditor("Save Chart");
    savedChart().then((state) =>
      expect(state.seating_assignments).to.have.length(0),
    );
    cy.get(".classroom-seat").should("have.length", 4);
  });

  it("prevents shrinking over an occupied seat until explicitly cleared", () => {
    beginChart();
    assign(2, 2, "Student One");
    cy.field("Rows").clear().type("1");
    cy.get(".classroom-chart-resize-warning").should(
      "contain",
      "1 assignment(s)",
    );
    cy.get('[role="dialog"]')
      .contains("button", "Save Chart")
      .should("be.disabled");
    cy.contains("button", "Clear Outside Seats").click();
    saveEditor("Save Chart");
    savedChart().then((state) => {
      expect(state.seating_assignments).to.have.length(0);
      expect(state.seating_charts[0].row_count).to.equal(1);
    });
  });

  it("rejects a grid exceeding the 1000-seat limit before saving", () => {
    beginChart();
    cy.field("Rows").clear().type("100");
    cy.field("Columns").clear().type("11");
    cy.get('[role="dialog"]')
      .contains("button", "Save Chart")
      .should("be.disabled");
    cy.task("db:snapshot").its("seating_charts").should("have.length", 0);
  });

  it("retains assignments and dimensions after a rejected chart save", () => {
    beginChart();
    assign(1, 2, "Student Two");
    cy.intercept(
      { method: "POST", pathname: `${mathApi}/seating-charts`, times: 1 },
      { statusCode: 500, body: { message: "Chart storage unavailable" } },
    ).as("chartFailure");
    saveEditor("Save Chart");
    cy.wait("@chartFailure");
    cy.get('[role="dialog"] [role="alert"]').should(
      "contain",
      "Chart storage unavailable",
    );
    cy.field("Chart Name").should("have.value", "Browser Chart");
    cy.field("Rows").should("have.value", "2");
    cy.get('button[aria-label="Row 1, column 2: Student Two"]').should(
      "be.visible",
    );
    cy.task("db:snapshot").its("seating_charts").should("have.length", 0);
    saveEditor("Save Chart");
    cy.get('[role="dialog"]').should("not.exist");
    savedChart().then((state) =>
      expect(state.seating_assignments).to.have.length(1),
    );
  });

  it("cancels chart creation without persisting assignments", () => {
    beginChart();
    assign(1, 1, "Student One");
    cy.get('[role="dialog"]').contains("button", "Cancel").click();
    cy.task("db:snapshot").then((state) => {
      expect(state.seating_charts).to.have.length(0);
      expect(state.seating_assignments).to.have.length(0);
    });
  });

  it("preserves a saved chart on failed edit, then persists the retry", () => {
    beginChart();
    assign(1, 1, "Student One");
    saveEditor("Save Chart");
    cy.get('[role="dialog"]').should("not.exist");
    cy.get(".classroom-chart-title-row").contains("button", "Edit").click();
    cy.field("Chart Name").clear().type("Edited Chart");
    assign(2, 2, "Student One");
    cy.intercept(
      { method: "PATCH", pathname: `${mathApi}/seating-charts/1`, times: 1 },
      { statusCode: 409, body: { message: "Chart update conflict" } },
    ).as("failedChartEdit");
    saveEditor();
    cy.wait("@failedChartEdit");
    cy.get('[role="dialog"] [role="alert"]').should(
      "contain",
      "Chart update conflict",
    );
    savedChart().then((state) => {
      expect(state.seating_charts[0].name).to.equal("Browser Chart");
      expect(state.seating_assignments[0]).to.include({ row: 1, column: 1 });
    });
    saveEditor();
    cy.get('[role="dialog"]').should("not.exist");
    cy.get(".classroom-chart-title-row").should("contain", "Edited Chart");
    savedChart().then((state) => {
      expect(state.seating_assignments).to.have.length(1);
      expect(state.seating_assignments[0]).to.include({ row: 2, column: 2 });
    });
  });

  it("deletes a saved chart and its assignments without deleting students", () => {
    beginChart();
    assign(1, 1, "Student One");
    saveEditor("Save Chart");
    cy.get('[role="dialog"]').should("not.exist");
    cy.get(".classroom-chart-title-row").contains("button", "Delete").click();
    cy.get('[role="alertdialog"]').contains("button", "Delete").click();
    cy.get('[role="alertdialog"]').should("not.exist");
    cy.contains("No seating charts available").should("be.visible");
    cy.task("db:snapshot").then((state) => {
      expect(state.seating_charts).to.have.length(0);
      expect(state.seating_assignments).to.have.length(0);
      expect(state.students).to.have.length(3);
    });
  });
});
