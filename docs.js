// API documentation (Swagger / OpenAPI). ADD NEW ROUTES to this list
// Each line: [method, path, short title, who can use it, example body, query names]
const routes = [
  ['get', '/api/health', 'Health check', 'Public'],
  ['post', '/api/v1/auth/register', 'Register patient', 'Public', { name: 'Test User', email: 'a@b.com', password: 'Password123' }],
  ['post', '/api/v1/auth/login', 'Login', 'Public', { email: 'patient1@careslot.com', password: 'Password123' }],
  ['post', '/api/v1/auth/logout', 'Logout', 'Any'],
  ['get', '/api/v1/auth/me', 'Current user', 'Logged in'],
  ['get', '/api/v1/specialties', 'List specialties', 'Public'],
  ['get', '/api/v1/doctors', 'Search doctors', 'Public', null, ['search', 'specialty', 'city', 'maxFee', 'date', 'page']],
  ['get', '/api/v1/doctors/{id}', 'Doctor profile and free slots', 'Public'],
  ['post', '/api/v1/appointments', 'Book', 'Patient', { slotId: 1, reason: 'Headache', urgency: 'low', payment: 'cash' }],
  ['get', '/api/v1/appointments', 'My appointments', 'Patient, Doctor', null, ['status', 'urgency', 'page']],
  ['patch', '/api/v1/appointments/{id}', 'Change status', 'Patient, Doctor', { status: 'confirmed' }],
  ['post', '/api/v1/appointments/{id}/rating', 'Rate visit', 'Patient', { rating: 5 }],
  ['post', '/api/v1/appointments/{id}/files', 'Upload file (base64)', 'Patient',
    { name: 'a.pdf', mime: 'application/pdf', data: 'JVBERi0x' }],
  ['get', '/api/v1/appointments/{id}/files', 'List files', 'Patient, Doctor'],
  ['get', '/api/v1/files/{id}', 'Download file', 'Patient, Doctor'],
  ['get', '/api/v1/notifications', 'My notifications', 'Logged in'],
  ['post', '/api/v1/notifications/read', 'Mark all read', 'Logged in'],
  ['get', '/api/v1/slots', 'My slots', 'Doctor'],
  ['post', '/api/v1/slots', 'Add slot', 'Doctor', { startsAt: '2027-01-10T10:00:00.000Z' }],
  ['delete', '/api/v1/slots/{id}', 'Delete slot', 'Doctor'],
  ['get', '/api/v1/admin/stats', 'Dashboard numbers', 'Admin', null, ['from', 'to']],
  ['get', '/api/v1/admin/appointments', 'Appointments by status', 'Admin', null, ['status', 'page', 'from', 'to']],
  ['post', '/api/v1/admin/doctors', 'Add doctor', 'Admin',
    { name: 'Dr. New', email: 'new@b.com', password: 'Password123', city: 'Cairo', fee: 300, experience: 8, specialtyIds: [1] }],
  ['delete', '/api/v1/admin/doctors/{id}', 'Delete doctor', 'Admin'],
  ['post', '/api/v1/admin/specialties', 'Add specialty', 'Admin', { name: 'Urology' }],
];

// Turn the list above into the OpenAPI format that Swagger understands
const paths = {};
for (const [method, path, summary, role, body, queries = []] of routes) {
  const parameters = queries.map((name) => ({ name, in: 'query', schema: { type: 'string' } }));
  if (path.includes('{id}')) parameters.push({ name: 'id', in: 'path', required: true, schema: { type: 'integer' } });
  paths[path] ||= {};
  paths[path][method] = {
    summary, description: `Access: ${role}`, parameters,
    ...(body && { requestBody: { content: { 'application/json': { example: body } } } }),
    responses: { 200: { description: 'Success (201 when created)' }, 400: { description: 'Invalid input' },
      401: { description: 'Not logged in' }, 403: { description: 'Not allowed' } },
  };
}

export const openapi = { openapi: '3.0.0', info: { title: 'CareSlot API', version: '1.0.0' }, paths };

export const docsPage = `<!doctype html><meta charset="utf-8"><title>CareSlot API</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui.css">
<div id="ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: '/api/docs/openapi.json', dom_id: '#ui' })</script>`;
