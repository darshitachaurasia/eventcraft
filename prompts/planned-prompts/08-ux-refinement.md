# Stage 8 development prompt

Work only on EventCraft stage 8. Read AGENTS.md, the design system and existing journey tests. Use the running product as a Guest, a customer and an Admin. Begin with observations from actual tasks. Prioritize defects by their impact on task completion.

As a customer, find a suitable event using combined filters, book two tickets, identify what was charged and cancel the booking. Try again with a sold-out event, with the final seat taken by another session and with an expired login. Check whether I can understand what happened, what action is available and whether my purchase actually went through.

As an admin, create an event, correct an invalid field, edit a price, add seats and attempt to delete an event with booking history. Make inventory changes clear. Destructive confirmations should identify the event or booking involved. Keep useful context such as active filters when returning to a list.

Exercise loading, empty catalogue, no filter matches, validation errors, server errors, successful actions and lost connectivity. Distinguish “no events exist” from “no matches”; the latter should offer a useful reset. Place feedback near the affected control and preserve valid input after errors.

Check representative pages at approximately 375, 768 and 1440 px, plus keyboard-only operation. Verify logical tab order, visible focus, labels, error associations, dialog focus trapping/restoration, status announcements, contrast, reduced motion and navigation/table behavior on narrow screens. Use automation where useful and manually verify the interactions it cannot judge.

Acceptance: Report observed problem → change → verification for each material fix. Add a focused regression test for defects that can recur. Show representative before/after evidence and any remaining accessibility limitations. Keep changes within the assessment journeys. Stop for review.
