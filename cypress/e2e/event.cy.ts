import eventData from "../fixtures/eventData.json";
import crypto from "crypto";

describe("Events", () => {
  beforeEach(() => {
    cy.visit("/new");
    cy.get("#showNewEventFormButton").click();

    cy.get("#eventName").type(eventData.eventName);
    cy.get("#eventLocation").type(eventData.eventLocation);
    // These are datetime-local inputs
    cy.get("#eventStart").type(eventData.eventStart);
    cy.get("#eventEnd").type(eventData.eventEnd);

    cy.get("select#timezone + span.select2").click();
    cy.get(".select2-results__option")
      .contains(eventData.timezone)
      .click({ force: true });

    cy.get("#eventDescription").type(eventData.eventDescription);
    cy.get("#eventURL").type(eventData.eventURL);

    cy.get("#hostName").type(eventData.hostName);
    cy.get("#creatorEmail").type(eventData.creatorEmail);

    if (eventData.interactionCheckbox) {
      cy.get("#interactionCheckbox").check();
    }

    if (eventData.joinCheckbox) {
      cy.get("#joinCheckbox").check();
    }

    if (eventData.maxAttendeesCheckbox) {
      cy.get("#maxAttendeesCheckbox").check();
      cy.get("#maxAttendees").type(eventData.maxAttendees.toString());
    }

    // Submit the form
    cy.get("#newEventFormSubmit").click();

    // Wait for the new page to load
    cy.url({ timeout: 10000 }).should("not.include", "/new");

    // Get the new event ID from the URL
    cy.url().then((url) => {
      const [eventID, editToken] = url.split("/").pop().split("?");
      cy.wrap(eventID).as("eventID");
      cy.wrap(editToken).as("editToken");
    });
  });
  it("creates a new event", function () {
    // Check that all the data is correct
    cy.get(".p-name").should("have.text", eventData.eventName);
    cy.get(".p-location").should("have.text", eventData.eventLocation);
    cy.get(".p-summary").should("contain.text", eventData.eventDescription);
    cy.get("#hosted-by").should(
      "contain.text",
      `Hosted by ${eventData.hostName}`,
    );
    cy.get("#attendees-alert").should("contain.text", "10 spots remaining");
    cy.get(".dt-duration").should(
      "contain.text",
      "Tuesday 1 January 2030 from 12:00 am to 1:00 am (EST)",
    );
  });

  it("allows you to attend an event - visible in public list", function () {
    cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
    cy.get("#attendeeName").type("Test Attendee");
    cy.get("#attendeeNumber").focus();
    cy.get("#attendeeNumber").clear();
    cy.get("#attendeeNumber").type("2");
    cy.get("form#attendEventForm").submit();
    cy.get("#attendees-alert").should("contain.text", "8 spots remaining");
    cy.get(".attendeesList").should("contain.text", "Test Attendee (2 people)");
  });

  it("allows you to attend an event - hidden from public list", function () {
    cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
    cy.get("#attendeeName").type("Test Attendee");
    cy.get("#attendeeNumber").focus();
    cy.get("#attendeeNumber").clear();
    cy.get("#attendeeNumber").type("2");
    cy.get("#attendeeVisible").uncheck();
    cy.get("form#attendEventForm").submit();

    // Wait for the page to reload
    cy.url().should("include", this.eventID);
    cy.get("#attendees-alert").should("contain.text", "8 spots remaining");

    // Hidden attendees are not visible without the edit token
    // Verify by navigating back with the edit token and checking
    cy.url().then((url) => {
      const eventPath = url.split("?")[0];
      cy.visit(`${eventPath}?${this.editToken}`);
      cy.get(".hidden-attendee").should("exist");
      cy.get(".hidden-attendee").should("contain.text", "Test Attendee");
      cy.get(".hidden-attendee").should("contain.text", "(2 people)");
      cy.get(".hidden-attendee").should(
        "contain.text",
        "(hidden from public list)",
      );
    });
  });

  describe("RSVP with Maybe status", () => {
    it("allows you to RSVP as 'Maybe' and shows in Maybe section", function () {
      // Click the Maybe button
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();

      // Fill in the RSVP form
      cy.get("#attendeeName").type("Maybe Attendee");
      cy.get("#attendeeEmail").type("maybe@example.com");

      // Submit the form
      cy.get("form#attendEventForm").submit();

      // Check that the attendee appears in the Maybe section
      cy.get(".attendee-section")
        .contains("Interested")
        .parent()
        .should("contain.text", "Maybe Attendee");

      // Verify spots remaining hasn't changed (maybe doesn't count toward capacity)
      cy.get("#attendees-alert").should("contain.text", "10 spots remaining");
    });

    it("allows you to RSVP as 'No' (declined)", function () {
      // Click the No button
      cy.get('button.btn-rsvp-no[data-status="declined"]').click();

      // Fill in the RSVP form
      cy.get("#attendeeName").type("Declined Attendee");

      // Submit the form
      cy.get("form#attendEventForm").submit();

      // Verify spots remaining hasn't changed
      cy.get("#attendees-alert").should("contain.text", "10 spots remaining");

      // Declined attendees should not be shown publicly
      cy.get("body").should("not.contain", "Declined Attendee");
    });

    it("shows reminder preferences when email is entered for 'Yes' RSVP", function () {
      // Click the Yes button
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();

      // Initially, reminder section should be hidden
      cy.get("#reminderPreferencesSection").should("not.be.visible");

      // Type an email
      cy.get("#attendeeEmail").type("reminder@example.com");

      // Reminder section should now be visible
      cy.get("#reminderPreferencesSection").should("be.visible");

      // Enable reminders
      cy.get("#enableReminders").check();

      // Reminder timings should be visible
      cy.get("#reminderTimings").should("be.visible");

      // Check some reminder options
      cy.get("#reminder24h").should("be.checked"); // Default
      cy.get("#reminder1h").should("be.checked"); // Default
      cy.get("#reminder12h").check({ force: true });
    });

    it("shows reminder preferences when email is entered for 'Maybe' RSVP", function () {
      // Click the Maybe button
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();

      // Type an email
      cy.get("#attendeeEmail").type("maybe-reminder@example.com");

      // Reminder section should be visible
      cy.get("#reminderPreferencesSection").should("be.visible");

      // Enable reminders
      cy.get("#enableReminders").check();

      // Verify timings are available
      cy.get("#reminder24h").check({ force: true });
      cy.get("#reminder3h").check({ force: true });
    });

    it("displays party number field for 'Maybe' RSVP", function () {
      // Click the Maybe button
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();

      // Party number field should be visible
      cy.get("#attendeeNumber").closest(".form-group").should("be.visible");
    });

    it("hides party number field for 'No' RSVP", function () {
      // Click the No button
      cy.get('button.btn-rsvp-no[data-status="declined"]').click();

      // Party number field should be hidden
      cy.get("#attendeeNumber").closest(".form-group").should("not.be.visible");
    });

    it("displays all three RSVP buttons on the event page", function () {
      // Verify all three buttons are present
      cy.get('button.btn-rsvp-yes[data-status="attending"]')
        .should("be.visible")
        .should("contain.text", "I'm Going");

      cy.get('button.btn-rsvp-maybe[data-status="maybe"]')
        .should("be.visible")
        .should("contain.text", "Maybe");

      cy.get('button.btn-rsvp-no[data-status="declined"]')
        .should("be.visible")
        .should("contain.text", "Can't Go");
    });

    it("shows correct modal title for each RSVP status", function () {
      // Test "Yes" button
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
      cy.get("#attendModal .modal-title")
        .should("be.visible")
        .and("contain", "Going");
      cy.get("#attendModal .close").click();

      // Test "Maybe" button
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();
      cy.get("#attendModal .modal-title")
        .should("be.visible")
        .and("contain", "Maybe");
      cy.get("#attendModal .close").click();

      // Test "No" button
      cy.get('button.btn-rsvp-no[data-status="declined"]').click();
      cy.get("#attendModal .modal-title")
        .should("be.visible")
        .and("contain", "Can't Go");
      cy.get("#attendModal .close").click();
    });

    it("creates multiple attendees with different statuses", function () {
      // Add first attendee as "Yes"
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
      cy.get("#attendeeName").type("Going Person");
      cy.get("form#attendEventForm").submit();

      // Wait for modal to close
      cy.get("#attendModal").should("not.be.visible");

      // Verify in Going section
      cy.get(".attendee-section")
        .contains("Going")
        .parent()
        .should("contain.text", "Going Person");

      // Add second attendee as "Maybe"
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();
      cy.get("#attendeeName").type("Maybe Person");
      cy.get("form#attendEventForm").submit();

      // Wait for modal to close
      cy.get("#attendModal").should("not.be.visible");

      // Verify in Maybe section
      cy.get(".attendee-section")
        .contains("Interested")
        .parent()
        .should("contain.text", "Maybe Person");

      // Verify both sections exist and have correct counts
      cy.get(".attendee-section").contains("Going (1)").should("exist");
      cy.get(".attendee-section").contains("Interested (1)").should("exist");
    });

    it("only counts 'attending' status toward event capacity", function () {
      // Start with 10 spots
      cy.get("#attendees-alert").should("contain.text", "10 spots remaining");

      // Add "Maybe" attendee - should not affect capacity
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();
      cy.get("#attendeeName").type("Maybe Person 1");
      cy.get("form#attendEventForm").submit();
      cy.get("#attendModal").should("not.be.visible");
      cy.get("#attendees-alert").should("contain.text", "10 spots remaining");

      // Add "Attending" with 2 people - should reduce capacity by 2
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
      cy.get("#attendeeName").type("Attending Person");
      cy.get("#attendeeNumber").clear().type("2");
      cy.get("form#attendEventForm").submit();
      cy.get("#attendModal").should("not.be.visible");
      cy.get("#attendees-alert").should("contain.text", "8 spots remaining");

      // Add another "Maybe" - should not affect capacity
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();
      cy.get("#attendeeName").type("Maybe Person 2");
      cy.get("form#attendEventForm").submit();
      cy.get("#attendModal").should("not.be.visible");
      cy.get("#attendees-alert").should("contain.text", "8 spots remaining");
    });

    it("hides reminder timings when reminders are disabled", function () {
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
      cy.get("#attendeeEmail").type("test@example.com");

      // Reminder section should be visible
      cy.get("#reminderPreferencesSection").should("be.visible");

      // Enable reminders
      cy.get("#enableReminders").check();
      cy.get("#reminderTimings").should("be.visible");

      // Disable reminders
      cy.get("#enableReminders").uncheck();
      cy.get("#reminderTimings").should("not.be.visible");
    });
  });

  describe("Update My Status workflow", () => {
    it("allows changing status from attending to maybe", function () {
      // Set up intercepts to debug the flow
      cy.intercept("POST", "/attendee/provision*").as("provision");
      cy.intercept("POST", "/attendevent/*").as("confirmRsvp");
      cy.intercept("PUT", "/event/attendee/*/status").as("updateStatus");

      // First RSVP as attending
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();

      // Wait for provision API to complete
      cy.wait("@provision").then((interception) => {
        cy.log(
          `Provision response password: "${interception.response?.body?.removalPassword}"`,
        );
      });

      // Wait for modal to be visible and password to be populated
      cy.get("#attendModal").should("be.visible");
      cy.get("#removalPassword").should("not.have.value", "");

      // Fill out the form
      cy.get("#attendeeName").type("Status Updater");
      cy.get("#attendeeNumber").clear().type("2");

      // Get the password shown to the user
      cy.get("#removalPassword")
        .invoke("val")
        .then((removalPassword) => {
          const password = String(removalPassword);
          cy.log(`Password from form before submit: "${password}"`);
          cy.get("form#attendEventForm").submit();

          // Wait for confirm RSVP to complete
          cy.wait("@confirmRsvp").then((interception) => {
            cy.log(
              `Confirm RSVP request body: ${JSON.stringify(interception.request?.body)}`,
            );
            cy.log(
              `Confirm RSVP response status: ${interception.response?.statusCode}`,
            );
          });

          // Wait for page to reload after RSVP
          cy.get("#attendModal").should("not.be.visible");
          cy.get("#attendees-alert").should(
            "contain.text",
            "8 spots remaining",
          );
          cy.get(".attendeesList").should(
            "contain.text",
            "Status Updater (2 people)",
          );

          // Open update status modal
          cy.get("#updateMyStatus").click();
          cy.get("#unattendModal").should("be.visible");

          // Select "Maybe" status and enter password
          cy.get("#statusMaybe").check();
          cy.log(`Setting password in update form: "${password}"`);
          // Set value directly and trigger Alpine.js to update
          cy.get("#updateStatusPassword").then(($input) => {
            $input.val(password);
            $input[0].dispatchEvent(new Event("input", { bubbles: true }));
          });
          // Verify the password was set correctly
          cy.get("#updateStatusPassword").should("have.value", password);
          cy.get("#updateStatusForm").submit();

          // Wait for update status API
          cy.wait("@updateStatus").then((interception) => {
            cy.log(
              `Update status request body: ${JSON.stringify(interception.request?.body)}`,
            );
            cy.log(
              `Update status response: ${interception.response?.statusCode} - ${JSON.stringify(interception.response?.body)}`,
            );
          });

          // Should show success and reload
          cy.get("#unattendModal .alert-success").should("be.visible");
          cy.wait(1500);

          // Verify status changed - should now be in "Interested" section
          cy.get(".attendee-section")
            .contains("Interested")
            .parent()
            .should("contain.text", "Status Updater");

          // Spots should be restored since "maybe" doesn't count
          cy.get("#attendees-alert").should(
            "contain.text",
            "10 spots remaining",
          );
        });
    });

    it("allows changing status from maybe to attending", function () {
      // First RSVP as maybe
      cy.get('button.btn-rsvp-maybe[data-status="maybe"]').click();

      // Wait for modal to be visible and password to be populated
      cy.get("#attendModal").should("be.visible");
      cy.get("#removalPassword").should("not.have.value", "");

      // Fill out the form
      cy.get("#attendeeName").type("Maybe to Going");
      cy.get("#attendeeNumber").clear().type("3");

      // Get the password shown to the user
      cy.get("#removalPassword")
        .invoke("val")
        .then((removalPassword) => {
          const password = String(removalPassword);
          cy.get("form#attendEventForm").submit();

          // Wait for page to reload after RSVP
          cy.get("#attendModal").should("not.be.visible");
          cy.get("#attendees-alert").should(
            "contain.text",
            "10 spots remaining",
          );
          cy.get(".attendee-section")
            .contains("Interested")
            .parent()
            .should("contain.text", "Maybe to Going");

          // Open update status modal
          cy.get("#updateMyStatus").click();
          cy.get("#unattendModal").should("be.visible");

          // Select "Going" status
          cy.get("#statusGoing").check();
          // Set value directly and trigger Alpine.js to update
          cy.get("#updateStatusPassword").then(($input) => {
            $input.val(password);
            $input[0].dispatchEvent(new Event("input", { bubbles: true }));
          });
          cy.get("#updateStatusPassword").should("have.value", password);
          cy.get("#updateStatusForm").submit();

          // Should show success and reload
          cy.get("#unattendModal .alert-success").should("be.visible");
          cy.wait(1500);

          // Verify status changed - should now be in "Going" section
          cy.get(".attendeesList").should("contain.text", "Maybe to Going");

          // Spots should now be reduced (3 people)
          cy.get("#attendees-alert").should(
            "contain.text",
            "7 spots remaining",
          );
        });
    });

    it("allows changing status to declined", function () {
      // First RSVP as attending
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();

      // Wait for modal to be visible and password to be populated
      cy.get("#attendModal").should("be.visible");
      cy.get("#removalPassword").should("not.have.value", "");

      // Fill out the form
      cy.get("#attendeeName").type("Going to Declined");

      // Get the password shown to the user
      cy.get("#removalPassword")
        .invoke("val")
        .then((removalPassword) => {
          const password = String(removalPassword);
          cy.get("form#attendEventForm").submit();

          // Wait for page to reload after RSVP
          cy.get("#attendModal").should("not.be.visible");
          cy.get("#attendees-alert").should(
            "contain.text",
            "9 spots remaining",
          );
          cy.get(".attendeesList").should("contain.text", "Going to Declined");

          // Open update status modal
          cy.get("#updateMyStatus").click();
          cy.get("#unattendModal").should("be.visible");

          // Select "Declined" status
          cy.get("#statusDeclined").check();
          // Set value directly and trigger Alpine.js to update
          cy.get("#updateStatusPassword").then(($input) => {
            $input.val(password);
            $input[0].dispatchEvent(new Event("input", { bubbles: true }));
          });
          cy.get("#updateStatusPassword").should("have.value", password);
          cy.get("#updateStatusForm").submit();

          // Should show success and reload
          cy.get("#unattendModal .alert-success").should("be.visible");
          cy.wait(1500);

          // Spots should be restored
          cy.get("#attendees-alert").should(
            "contain.text",
            "10 spots remaining",
          );

          // Declined attendees are not shown
          cy.get("body").should("not.contain", "Going to Declined");
        });
    });

    it("allows removing yourself from the event", function () {
      // First RSVP as attending
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();

      // Wait for modal to be visible and password to be populated
      cy.get("#attendModal").should("be.visible");
      cy.get("#removalPassword").should("not.have.value", "");

      // Fill out the form
      cy.get("#attendeeName").type("To Be Removed");
      cy.get("#attendeeNumber").clear().type("2");

      // Get the password shown to the user
      cy.get("#removalPassword")
        .invoke("val")
        .then((removalPassword) => {
          const password = String(removalPassword);
          cy.get("form#attendEventForm").submit();

          // Wait for page to reload after RSVP
          cy.get("#attendModal").should("not.be.visible");
          cy.get("#attendees-alert").should(
            "contain.text",
            "8 spots remaining",
          );
          cy.get(".attendeesList").should("contain.text", "To Be Removed");

          // Open update status modal
          cy.get("#updateMyStatus").click();
          cy.get("#unattendModal").should("be.visible");

          // Select "Remove" option
          cy.get("#statusRemove").check();
          // Set value directly and trigger Alpine.js to update
          cy.get("#updateStatusPassword").then(($input) => {
            $input.val(password);
            $input[0].dispatchEvent(new Event("input", { bubbles: true }));
          });
          cy.get("#updateStatusPassword").should("have.value", password);
          cy.get("#updateStatusForm").submit();

          // Should show success and reload
          cy.get("#unattendModal .alert-success").should("be.visible");
          cy.wait(1500);

          // Verify removed
          cy.get("#attendees-alert").should(
            "contain.text",
            "10 spots remaining",
          );
          cy.get("#eventAttendees").should("contain.text", "No attendees yet!");
        });
    });

    it("shows error with invalid password", function () {
      // First RSVP as attending
      cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
      cy.get("#attendeeName").type("Test Invalid Password");
      cy.get("form#attendEventForm").submit();

      // Verify initial state
      cy.get(".attendeesList").should("contain.text", "Test Invalid Password");

      // Open update status modal
      cy.get("#updateMyStatus").click();
      cy.get("#unattendModal").should("be.visible");

      // Select "Maybe" status with wrong password
      cy.get("#statusMaybe").check();
      cy.get("#updateStatusPassword").type("wrong-password-123");
      cy.get("#updateStatusForm").submit();

      // Should show error
      cy.get("#unattendModal .alert-danger").should("be.visible");

      // Attendee should still be in the list (no reload)
      cy.get("#unattendModal").should("be.visible");
    });

    it("displays the Update My Status button on event page", function () {
      // The button should be visible on the event page
      cy.get("#updateMyStatus")
        .should("be.visible")
        .should("contain.text", "Update My Status");
    });

    it("shows all status options in the modal", function () {
      // Open the modal
      cy.get("#updateMyStatus").click();
      cy.get("#unattendModal").should("be.visible");

      // Verify all options are present
      cy.get("#statusGoing").should("exist");
      cy.get('label[for="statusGoing"]').should("contain.text", "Going");

      cy.get("#statusMaybe").should("exist");
      cy.get('label[for="statusMaybe"]').should("contain.text", "Maybe");

      cy.get("#statusDeclined").should("exist");
      cy.get('label[for="statusDeclined"]').should("contain.text", "Can't Go");

      cy.get("#statusRemove").should("exist");
      cy.get('label[for="statusRemove"]').should("contain.text", "Remove");
    });

    it("requires a status selection before submitting", function () {
      // Open the modal
      cy.get("#updateMyStatus").click();
      cy.get("#unattendModal").should("be.visible");

      // Type a password but don't select a status
      cy.get("#updateStatusPassword").type("some-password");

      // Submit button should be disabled when no status is selected
      cy.get("#updateStatusForm button[type='submit']").should("be.disabled");

      // Select a status
      cy.get("#statusMaybe").check();

      // Submit button should now be enabled
      cy.get("#updateStatusForm button[type='submit']").should(
        "not.be.disabled",
      );
    });
  });

  it("allows you to comment on an event", function () {
    cy.get("#commentAuthor").type("Test Author");
    cy.get("#commentContent").type("Test Comment");
    cy.get("#postComment").click();
    cy.get(".comment").should("contain.text", "Test Author");
    cy.get(".comment").should("contain.text", "Test Comment");
  });

  it("displays the ActivityPub featured post", function () {
    cy.log(this.eventID);

    cy.request({
      url: `/${this.eventID}/featured`,
      headers: {
        Accept:
          'application/ld+json; profile="https://www.w3.org/ns/activitystreams"',
      },
    }).then((response) => {
      expect(response.body).to.have.property("@context");
      expect(response.body).to.have.property("id");
      expect(response.body).to.have.property("type");
      expect(response.body).to.have.property("orderedItems");
      expect(response.body.orderedItems)
        .to.be.an("array")
        .and.to.have.lengthOf(1);
      const featuredPost = response.body.orderedItems[0];
      expect(featuredPost).to.have.property("@context");
      expect(featuredPost).to.have.property("id");
      expect(featuredPost).to.have.property("type");
      expect(featuredPost).to.have.property("name");
      expect(featuredPost).to.have.property("content");
      expect(featuredPost).to.have.property("attributedTo");
    });
  });

  it("responds correctly to ActivityPub webfinger requests", function () {
    cy.request({
      url: `/.well-known/webfinger?resource=acct:${
        this.eventID
      }@${Cypress.env("CYPRESS_DOMAIN")}`,
      headers: {
        Accept:
          'application/ld+json; profile="https://www.w3.org/ns/activitystreams"',
      },
    }).then((response) => {
      expect(response.body).to.have.property("subject");
      expect(response.body).to.have.property("links");
      expect(response.body.links).to.be.an("array").and.to.have.lengthOf(1);
      const link = response.body.links[0];
      expect(link).to.have.property("rel");
      expect(link).to.have.property("type");
      expect(link).to.have.property("href");
    });
  });

  it("edits an event", function () {
    cy.get("#editEvent").click();

    // The edit form is the same as the new form, so we can just re-use the same selectors
    // but we need to clear the fields first
    cy.get("#editEventForm #eventName").focus();
    cy.get("#editEventForm #eventName").clear();
    cy.get("#editEventForm #eventLocation").focus();
    cy.get("#editEventForm #eventLocation").clear();
    cy.get("#editEventForm #eventStart").focus();
    cy.get("#editEventForm #eventStart").clear();
    cy.get("#editEventForm #eventEnd").focus();
    cy.get("#editEventForm #eventEnd").clear();
    cy.get("#editEventForm #eventDescription").focus();
    cy.get("#editEventForm #eventDescription").clear();
    cy.get("#editEventForm #eventURL").focus();
    cy.get("#editEventForm #eventURL").clear();
    cy.get("#editEventForm #hostName").focus();
    cy.get("#editEventForm #hostName").clear();
    cy.get("#editEventForm #creatorEmail").focus();
    cy.get("#editEventForm #creatorEmail").clear();
    cy.get("#editEventForm #maxAttendees").focus();
    cy.get("#editEventForm #maxAttendees").clear();

    cy.get("#editEventForm #eventName").type("Edited Event Name");
    cy.get("#editEventForm #eventLocation").type("Edited Event Location");
    // These are datetime-local inputs
    cy.get("#editEventForm #eventStart").type("2030-12-01T00:00");
    cy.get("#editEventForm #eventEnd").type("2030-12-01T01:00");

    cy.get("#editEventForm select#timezone + span.select2").click();
    cy.get(".select2-results__option")
      .contains("Australia/Sydney")
      .click({ force: true });

    cy.get("#editEventForm #eventDescription").type("Edited Event Description");
    cy.get("#editEventForm #eventURL").type("https://edited.example.com");
    cy.get("#editEventForm #hostName").type("Edited Name");
    cy.get("#editEventForm #creatorEmail").type("edited@example.com");

    cy.get("#editEventForm #maxAttendeesCheckbox").uncheck();

    cy.get("#editEventForm #interactionCheckbox").uncheck();

    cy.get("#editEventForm #joinCheckbox").uncheck();

    // Submit the form
    cy.get("#editEventForm").submit();

    // Wait for the modal to not be visible
    cy.get("#editModal").should("not.be.visible");

    // Check that all the data is correct
    cy.get(".p-name").should("have.text", "Edited Event Name");
    cy.get(".p-location").should("have.text", "Edited Event Location");
    cy.get(".p-summary").should("contain.text", "Edited Event Description");
    cy.get("#hosted-by").should("contain.text", "Hosted by Edited Name");
    cy.get(".dt-duration").should(
      "contain.text",
      "Sunday 1 December 2030 from 12:00 am to 1:00 am",
    );
    cy.get(".dt-duration")
      .invoke("text")
      .should("match", /AE(D|S)T/);
    // Check that the comment form is not visible
    cy.get("#postComment").should("not.exist");
    // Check that the attendee buttons are not visible
    cy.get(".btn-rsvp").should("not.exist");
  });

  it("sets a group for an event", function () {
    // For this we need to create a group first. This will load the group edit token
    // into our localStorage, and will then appear in the group select dropdown.
    // We then go back to the event page, edit the event, and set the group.
    cy.createGroup({
      eventGroupName: "Test Group",
      eventGroupDescription: "Test Group Description",
      eventGroupURL: "https://example.com",
      hostName: "Test Host",
      creatorEmail: "test@example.com",
    });

    cy.visit(`/${this.eventID}`);
    cy.url().should("include", this.editToken);

    cy.get("#editEvent").click();
    cy.get("#editEventForm #eventGroupCheckbox").check();
    cy.get("select#eventGroupSelect + span.select2").click();
    cy.get(".select2-results__option")
      .contains("Test Group")
      .click({ force: true });
    cy.get("#editEventForm").submit();

    cy.get("#editModal").should("not.be.visible");

    cy.get("#event-group").should("contain.text", "Test Group");
  });

  it("removes you from the event with a one-click unattend link", function () {
    cy.get('button.btn-rsvp-yes[data-status="attending"]').click();
    cy.get("#attendeeName").type("Test Attendee");
    cy.get("#attendeeNumber").focus();
    cy.get("#attendeeNumber").clear();
    cy.get("#attendeeNumber").type("2");
    cy.get("#removalPassword")
      .invoke("val")
      .then((removalPassword) => {
        cy.wrap(removalPassword).as("removalPassword");
        cy.log(this.removalPassword);
        cy.get("form#attendEventForm").submit();
        cy.get("#attendees-alert").should("contain.text", "8 spots remaining");
        cy.get(".attendeesList").should(
          "contain.text",
          "Test Attendee (2 people)",
        );
        const removalPasswordHash = crypto
          .createHash("sha256")
          .update(String(removalPassword))
          .digest("hex");
        cy.visit(`/event/${this.eventID}/unattend/${removalPasswordHash}`);
        cy.get("#event__message").should(
          "contain.text",
          "You have been removed from this event.",
        );
        cy.get("#attendees-alert").should("contain.text", "10 spots remaining");
        cy.get("#eventAttendees").should("contain.text", "No attendees yet!");
      });
  });
  describe("Query string editing tokens", function () {
    it("given a valid editing token is in the URL, should add it to localStorage", function () {
      cy.visit(`/${this.eventID}?${this.editToken}`).then(() => {
        expect(localStorage.getItem("editTokens")).to.include(
          this.editToken.split("=")[1],
        );
      });
    });

    it("given an invalid editing token is in the URL, should delete it from the URL", function () {
      cy.visit(`/${this.eventID}?e=invalid`).then(() => {
        expect(localStorage.getItem("editTokens")).to.not.include("invalid");
      });
    });

    it("given a valid editing token in localStorage, should add it to the URL", function () {
      cy.visit(`/${this.eventID}`).then(() => {
        cy.url().should("include", this.editToken);
      });
    });

    it("given an invalid editing token in localStorage, should remove it from localStorage", function () {
      cy.clearAllLocalStorage();
      localStorage.setItem("editTokens", "invalid");
      cy.visit(`/${this.eventID}`).then(() => {
        const editTokens = localStorage.getItem("editTokens");
        if (editTokens !== null) {
          expect(editTokens).to.not.include("invalid");
        } else {
          // If it's null, the invalid token was successfully removed
          expect(editTokens).to.be.null;
        }
      });
    });
  });
});
