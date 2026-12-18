Feature: Story 2.2 - Frontend shows a message when the request fails (REQ-F-03)

  Background:
    Given the invoice page is open and its backend address is "http://localhost:4000"

  @AC-1
  Scenario: The server cannot be reached
    When the clerk submits an invoice and the network request fails
    Then the page shows "Could not reach the server"

  @AC-2
  Scenario: The reply is not valid JSON
    When the server answers 201 with body "<html>oops</html>"
    Then the page shows "The server sent an unreadable reply"

  @AC-2
  Scenario: A rejection whose body is not valid JSON
    When the server answers 400 with body "not json"
    Then the page shows "The server sent an unreadable reply"

  @AC-3
  Scenario: A status other than 201 or 400
    When the server answers 500 with body {"error": "boom"}
    Then the page shows "Unexpected server response (500)"

  @AC-3
  Scenario: A wrong path answers 404
    When the server answers 404 with body {"error": "not found"}
    Then the page shows "Unexpected server response (404)"

  @AC-4
  Scenario: No exception escapes when the network fails
    When the clerk submits an invoice and the network request fails
    Then submitting does not raise an error in the page

  @AC-4
  Scenario: No exception escapes when the reply is unreadable
    When the server answers 201 with body "<html>oops</html>"
    Then submitting does not raise an error in the page

  @AC-4
  Scenario: No exception escapes on an unexpected status
    When the server answers 503 with body ""
    Then submitting does not raise an error in the page
    And the page shows "Unexpected server response (503)"
