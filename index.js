// Application entry point: "npm start" runs this file
import app from './app.js';
import { startRealtime } from './realtime.js';
import { startJobs } from './jobs.js';

// The hosting platform gives us the port number (3000 on your own computer)
const port = process.env.PORT || 3000;
const server = app.listen(port, () => console.log(`CareSlot running on port ${port}`));
startRealtime(server); // WebSocket notifications
startJobs(); // Reminder job
