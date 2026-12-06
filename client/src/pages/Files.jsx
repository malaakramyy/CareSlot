// The medical files of one appointment: list them, and upload a new one
import { useState } from 'react';
import { api, useData } from '../api.js';

// The file types we accept
const MIMES = ['application/pdf', 'image/png', 'image/jpeg'];

// Read a file and convert it to base64 (text that can travel inside JSON)
const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]); // Remove the "data:...;base64," start
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export function Files({ appointment, canUpload, onDone }) {
  const files = useData(`/appointments/${appointment.id}/files`);
  const [message, setMessage] = useState('');

  async function upload(e) {
    const file = e.target.files[0]; // The file chosen by the user
    if (!file) return;
    // Check the type and the size (2 MB) before sending
    if (!MIMES.includes(file.type) || file.size > 2_000_000) return setMessage('Only PDF, PNG or JPG up to 2 MB');
    try {
      setMessage('Uploading…');
      await api(`/appointments/${appointment.id}/files`, 'POST', {
        name: file.name, mime: file.type, data: await readFile(file),
      });
      setMessage('Uploaded');
      files.reload(); // Show the new file in the list
      onDone();
    } catch (err) { setMessage(err.message); }
  }

  return (
    <div>
      {files.data?.map((f) => <p key={f.id}><a href={`/api/v1/files/${f.id}`}>📎 {f.name}</a></p>)}
      {canUpload && (
        <label>Add report (PDF/image)<input type="file" accept={MIMES.join(',')} onChange={upload} /></label>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
