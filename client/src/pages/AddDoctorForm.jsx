// The admin form that creates a new doctor account
import { api, formValues } from '../api.js';
import { Form, Field } from '../components.jsx';

// specialties = the list of specialties for the check boxes, onAdded = runs after success
export function AddDoctorForm({ specialties, onAdded }) {
  async function addDoctor(event) {
    // Read the ticked specialty check boxes and turn their values into numbers
    const specialtyIds = new FormData(event.target).getAll('specialtyIds').map(Number);
    if (!specialtyIds.length) throw new Error('Choose at least one specialty');
    const values = formValues(event);
    // The form gives text, but the server wants numbers for the fee and the experience
    await api('/admin/doctors', 'POST', {
      ...values, fee: Number(values.fee), experience: Number(values.experience), specialtyIds,
    });
    event.target.reset(); // Empty the form
    onAdded();
  }

  return (
    <Form button="Add doctor" onSubmit={addDoctor}>
      <Field label="Name" name="name" required minLength="3" />
      <Field label="Email" name="email" type="email" required />
      <Field label="Password" name="password" type="password" required minLength="8" autoComplete="new-password" />
      <Field label="City" name="city" required minLength="2" />
      <Field label="Fee (EGP)" name="fee" type="number" min="0" required />
      <Field label="Experience (years)" name="experience" type="number" min="0" required />
      <fieldset><legend>Specialties</legend>
        {specialties?.map((s) => (
          <label key={s.id}><input type="checkbox" name="specialtyIds" value={s.id} /> {s.name}</label>
        ))}
      </fieldset>
    </Form>
  );
}
