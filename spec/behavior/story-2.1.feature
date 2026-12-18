Feature: Story 2.1 - Frontend shows the backend validation error (REQ-F-02)

  Background:
    Given the invoice page is open and its backend address is "http://localhost:4000"

  @AC-1
  Scenario: The server's reason is shown near the form
    When the server answers 400 with body {"error": "lines[0].qty must be a number greater than 0"}
    Then the page shows the text "lines[0].qty must be a number greater than 0" near the form

  @AC-1 @AC-4
  Scenario: The reason is shown exactly as the server wrote it
    When the server answers 400 with body {"error": "lines[0].price must be a number of 0 or more"}
    Then the page shows exactly "lines[0].price must be a number of 0 or more"

  @AC-1 @AC-4
  Scenario: An existing server message is shown as written
    When the server answers 400 with body {"error": "customerId and at least one line are required"}
    Then the page shows exactly "customerId and at least one line are required"

  @AC-1
  Scenario: A reason that looks like markup is shown as plain text
    When the server answers 400 with body {"error": "<b>bad</b>"}
    Then the page shows the text "<b>bad</b>" literally
    And no bold text appears on the page

  @AC-2
  Scenario: The raw JSON and the status code are not shown
    When the server answers 400 with body {"error": "lines[0].qty must be a number greater than 0"}
    Then the page does not show "{"
    And the page does not show "400"
    And the page does not show "\"error\""

  @AC-3
  Scenario: A rejection without a reason gets a generic message
    When the server answers 400 with body {"detail": "x"}
    Then the page shows "The server rejected the invoice"

  @AC-3
  Scenario: A rejection with an empty reason gets a generic message
    When the server answers 400 with body {"error": ""}
    Then the page shows "The server rejected the invoice"
