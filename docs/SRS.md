# CareSlot - Software Requirements Specification

## 1. Purpose
CareSlot lets patients find a doctor, book a free time with a short triage note, and receive an instant reply.

## 2. Users
| Role | Can do |
|---|---|
| Visitor | Browse specialties, search doctors, view free times, register |
| Patient | Book (choosing a payment method), cancel, upload reports, rate completed visits, view receipts |
| Doctor | Add and delete times, accept, reject and complete appointments, read reports |
| Admin | View dashboard, add and delete doctors, add specialties |

## 3. Functional requirements
- FR1 Register and log in with email and password.
- FR2 Search doctors by name, specialty, city, maximum fee and date, with server-side pagination.
- FR3 Book a free slot with a reason, urgency (low, medium, high) and a required payment method (cash at the clinic, credit/debit card online, or e-wallet).
- FR4 One slot can have only one active booking.
- FR5 Status flow: pending to confirmed or rejected; confirmed to completed; pending or confirmed to cancelled.
- FR6 Rejected or cancelled appointments free the slot.
- FR7 Real-time notifications over WebSocket.
- FR8 A background job sends one reminder within 24 hours of a confirmed visit.
- FR9 Patients upload up to 3 PDF, PNG or JPG files (2 MB each) per appointment.
- FR10 Admin dashboard with charts, visit date filter, and a paginated list behind each status bar.
- FR11 Forms show validation messages while the user types.
- FR13 The clinic is closed on Fridays: doctors cannot add times on a Friday and the doctor page shows a day-off message.
- FR14 Doctor page: choose a day in a date box to see that day's times. Booked times are crossed out; a time that clashes with the patient's own visit (within 30 minutes) is shown dashed orange with the reason and cannot be chosen.
- FR12 Appointments are listed as upcoming (soonest first) and passed (grey, no actions); each booking has a receipt with its own number.

## 4. Non-functional requirements
- Security: bcrypt, HTTP-only cookie sessions, role checks on the server, parameterized SQL, CSP, rate limiting, origin check.
- Usability: responsive at 375, 768 and 1440 px; keyboard focus visible; labelled form fields.
- Reliability: health check at /api/health; transactions for multi-step writes.
- Maintainability: versioned API, one error handler, migrations, automated tests.

## 5. Out of scope
A real payment gateway (the chosen method is only recorded), video calls, medical diagnosis.
