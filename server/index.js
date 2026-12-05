// Application entry point
import app from './app.js';
import { startRealtime } from './realtime.js';
import { startJobs } from './jobs.js';

const port = process.env.PORT || 3000;
const server = app.listen(port, () => console.log(`CareSlot running on port ${port}`));
startRealtime(server);
startJobs();
