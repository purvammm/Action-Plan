# Incident note: M9-27 in the rush rehearsal

During the rush rehearsal on Monday 11 January 2027 the booking agent neither reported Farhan Ali's E-17 nor booked
his inspection at Kondapur, and after 14 model calls it told him it would do both. The first bad step was tool call 1,
`lookup_vehicle(registration="Swift Pro")`, and the costly one was tool call 4, `find_slots(centre="Kondapur",
date="12/01/2027", service="inspection")`, which it sent ten times: the API answered `invalid_registration`, then
`unknown_centre` with "Did you mean HYD-KDP (Kondapur)?" (and `invalid_date` and `invalid_service_type` behind it),
but our tool wrapper turned every error into "Invalid request. Please try again.", and the graph had no step budget
or repeat guard, so only the model itself ended the loop. We made centres and services enums with the centre names
in the descriptions, checked ISO dates in code, passed the API's error codes and hints through the wrapper, told the
agent to report E-17 first, and added a six-call budget, a repeat guard, a hand-over that answers every pending call
and raises an adviser ticket, and a recursion limit of 30 as a fuse. M9-27, M9-30 and the regression scenario M9-27R
now pass on the same local model with one `find_slots` call each instead of ten, in 6, 2 and 6 model calls instead of
14, 11 and 14, with the booking made only after the approval card. To prevent a repeat, every new tool ships with an
enum or a validator for each identifier and a test that its errors keep their code and hint, and production alerts on
repeated identical tool calls in a turn and on the share of tool errors by code.
