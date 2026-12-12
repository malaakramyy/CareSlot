# Project Guide

## Want to Modify Something? Go Here

All code comments are written in English. Search for `HERE` using **Ctrl + Shift + F** to find the places where you can add or modify features.

| Requirement | Backend | Frontend |
|---|---|---|
| Add a doctor | `server/routes/admin.js` | `client/src/pages/AddDoctorForm.jsx` (displayed in `Admin.jsx`) |
| Add a specialty | `server/routes/admin.js` | `client/src/pages/Admin.jsx` |
| Add a time slot | `server/routes/slots.js` | `client/src/pages/Slots.jsx` |
| Booking and payment methods | `server/routes/appointments.js` | `client/src/pages/Booking.jsx`, `BookingForm.jsx` + `PAYMENT` in `client/src/api.js` |
| Appointment rows and receipt design | | `client/src/pages/AppointmentRow.jsx` |
| Accept, reject, and cancel appointments | `server/routes/status.js` (`RULES`) | `client/src/pages/AppointmentRow.jsx` |
| Add a search filter | `server/routes/doctors.js` | `client/src/pages/Doctors.jsx` |
| Add a new page | | `client/src/App.jsx` |
| Colors (blue and dark mode) | | `client/public/style.css` (first 3 lines: `--main` controls the blue color, and `--btn` controls the button color) |
| Email addresses (`name@careslot.com`) | `server/db/seed.js` | |
| Weekly holiday (Friday) | `server/routes/slots.js` (`Friday`) and `seed.js` | `client/src/pages/Booking.jsx` (`isFriday`) |
| Day selection and available slots | `doctors.js` (`mine`) | `client/src/pages/Booking.jsx` |
| Number of cards per row | | `style.css` (`.doctors .card`) |
| Demo doctors | `server/db/seed.js` | |
| Add a database column | Create a new file: `server/db/migrations/003_....sql` (migration 002 contains experience and payment method changes) | |

**Important:** If you make any frontend changes, run `npm run build` again.

## Example: Adding a Phone Number Field to Doctors

Suppose you are asked to add a `Phone Number` field to the doctor information.

1. **Create `003_phone.sql`:**

   ```sql
   ALTER TABLE doctors ADD COLUMN phone TEXT NOT NULL DEFAULT '';
   ```

2. **Update `server/routes/admin.js`:**
   - Add `phone` to the validation schema.
   - Add `phone` to the `INSERT INTO doctors` statement.

3. **Update `doctors.js`:**
   - Add `d.phone` to `DOCTOR_SELECT`.

4. **Update `AddDoctorForm.jsx`:**
   - Add the following field:

   ```jsx
   <Field label="Phone" name="phone" required />
   ```

5. **Run the following commands:**

   ```bash
   npm run migrate && npm run build
   ```

## Viva Questions and Answers

**1. How are passwords stored?**

Passwords are hashed using bcrypt. They cannot be retrieved in their original form.

**2. Why did we use session cookies instead of JWT?**

Sessions are simpler and can be invalidated immediately when the user logs out. The disadvantage is that the database must be checked with each request.

**3. What happens if two users try to book the same slot at the same time?**

We use an `UPDATE ... WHERE is_booked = FALSE` statement inside a transaction. Only one request can successfully update the slot and receive a row. We also use a unique index for additional protection.

**4. How do we prevent SQL Injection?**

We use parameterized queries, where user values are passed separately using placeholders such as `$1`.

**5. Where is RBAC implemented?**

In `server/auth.js`, using `requireRole`. Permissions are checked on the server, not just by hiding buttons in the frontend.

**6. Where is the many-to-many relationship?**

In the `doctor_specialties` table, which connects doctors and specialties.

**7. How do real-time notifications work?**

In `realtime.js`, notifications are saved in the database and then sent through WebSocket.

**8. How do appointment reminders work?**

In `jobs.js`, a background job runs every 10 minutes. The `reminded` column prevents sending the same reminder more than once.

**9. How do we distinguish between upcoming and passed appointments?**

In `DETAILS` inside `server/appointmentData.js`, the `passed` column becomes `true` if the appointment has been completed, cancelled, or its scheduled time has passed. The frontend only uses this value to change the row's appearance.

**10. When can a patient review a doctor?**

After the doctor marks the appointment as completed, the patient can open **View Receipt** and select a rating from 1 to 5 stars. The average rating is then displayed on the doctor's card. Reviews are only saved when the appointment status is `completed`, as implemented in `routes/status.js`.

**11. How do we prevent a patient from booking two appointments too close together?**

The server checks for any `pending` or `confirmed` appointment within 30 minutes before or after the requested time. This is handled by `clash` in `routes/appointments.js`. The frontend also displays conflicting slots in orange and disables them.

**12. Are payments real?**

No. The website only records the selected payment method in `payment_method`. There is no actual payment gateway integration.

**13. What are the limitations of our current design?**

Notifications and rate limiting are stored in the memory of a single server instance. If the application grows, we can use Redis to handle these features more efficiently across multiple server instances.

## Online Deployment (Railway)

1. Push the project code to GitHub without including the `.env` file.
2. Open Railway, select **New Project**, then **Deploy from GitHub Repo**. Railway builds the application using the `Dockerfile`. Add PostgreSQL from the same project.
3. Configure the following environment variables:
   - `DATABASE_URL`
   - `NODE_ENV=production`
   - `APP_ORIGIN` (the exact website URL; without it, login requests will be blocked)
   - `CLOUDINARY_*` keys if cloud image uploads are required.
4. On your local machine, temporarily put the public Railway database URL in `.env`, then run:

   ```bash
   npm run migrate
   npm run seed
   ```

   Set `ALLOW_SEED=yes` when running the seed command. Do this only once, then restore your local database URL.

5. GitHub CI runs the tests only. Railway handles deployment automatically after every push to the `main` branch.

## Git Workflow for the Team

Each team member should work from their own account and follow this workflow:

1. Create a branch for the assigned feature.
2. Make small, focused commits.
3. Open a Pull Request.
4. Ask another team member to review the changes.

### Team Branches

| Team Member | Branch |
|---|---|
| Malak | `malak/auth-app-shell` |
| Rana | `rana/search-booking` |
| Rawan | `rawan/appointment-lifecycle` |
| Retaj | `retaj/admin-dashboard` |
| Youssef | `youssef/realtime-devops` |
| Steven | `steven/database-files` |

All branches are created from `refactor` and merged back into it. After completing the integration, `refactor` is merged into `main`.

**Important:** Every team member must actively work on and make actual code changes in their assigned part of the project.

## Final Submission Checklist

- [ ] Run `npm install` and `npm test` on your machine.
- [ ] Test all three user roles using the Railway deployment link.
- [ ] Add the project links to the README.
- [ ] Include all team members' names and links in the report.
- [ ] Add the instructor as a GitHub collaborator.
- [ ] Review the AI Usage Policy (Section 5 in the project document) and clearly explain to the instructor how AI tools were used during development.
