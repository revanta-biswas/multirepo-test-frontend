Feature: Invoice form - outcomes across stories (EPIC-1, frontend)

  Background:
    Given the invoice page is open and its backend address is "http://localhost:4000"

  @REQ-F-02 @REQ-F-04
  Scenario: A clerk is told why an invoice was refused, corrects it and sees it created
    When the clerk submits an invoice and the server answers 400 with error "lines[0].qty must be a number greater than 0"
    Then the page shows "lines[0].qty must be a number greater than 0"
    And the page shows no "Invoice" created message
    When the clerk submits again and the server answers 201 with id 1 and total 10
    Then the page shows "Invoice 1 created, total 10"
    And the page no longer shows "lines[0].qty must be a number greater than 0"

  @REQ-F-03 @REQ-F-04
  Scenario: A clerk whose request could not be sent can retry successfully
    When the clerk submits an invoice and the server cannot be reached
    Then the page shows "Could not reach the server"
    When the clerk submits again and the server answers 201 with id 2 and total 25
    Then the page shows "Invoice 2 created, total 25"
    And the page no longer shows "Could not reach the server"

  @REQ-F-02 @REQ-F-03
  Scenario: A rejection followed by an unreadable reply replaces the earlier message
    When the clerk submits an invoice and the server answers 400 with error "invalid json"
    Then the page shows "invalid json"
    When the clerk submits again and the server sends a reply that is not valid JSON
    Then the page shows "The server sent an unreadable reply"
    And the page no longer shows "invalid json"
