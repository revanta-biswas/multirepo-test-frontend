Feature: Story 2.3 - Frontend shows the created invoice (REQ-F-04, REQ-NF-01)

  Background:
    Given the invoice page is open and its backend address is "http://localhost:4000"

  @AC-1
  Scenario: The created invoice's id and total are shown
    When the server answers 201 with body {"id": 1, "customerId": "c1", "lines": [{"description": "a", "qty": 2, "price": 5}], "total": 10, "createdAt": "2026-12-18T07:16:05.000Z"}
    Then the page shows "Invoice 1 created, total 10"

  @AC-1
  Scenario: A total with decimals is shown as the server sent it
    When the server answers 201 with body {"id": 7, "customerId": "c1", "lines": [], "total": 12.5, "createdAt": "2026-12-18T07:16:05.000Z"}
    Then the page shows "Invoice 7 created, total 12.5"

  @AC-2
  Scenario: An earlier error is cleared when a later submit succeeds
    Given the page is showing the error "lines[0].qty must be a number greater than 0"
    When the server answers 201 with body {"id": 3, "total": 10}
    Then the page shows "Invoice 3 created, total 10"
    And the page does not show "lines[0].qty must be a number greater than 0"

  @AC-2
  Scenario: An earlier success is cleared when a later submit fails
    Given the page is showing "Invoice 3 created, total 10"
    When the server answers 400 with body {"error": "lines[0].qty must be a number greater than 0"}
    Then the page shows "lines[0].qty must be a number greater than 0"
    And the page does not show "Invoice 3 created, total 10"

  @AC-3
  Scenario: The request sent to the server is unchanged
    Given the clerk enters customer "c1", description "a", quantity 2 and price 5
    When the clerk submits the invoice
    Then the page sends POST "http://localhost:4000/invoices" with header "Content-Type: application/json"
    And the body is {"customerId": "c1", "lines": [{"description": "a", "qty": 2, "price": 5}]}
