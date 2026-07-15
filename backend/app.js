const express = require('express');
const appointmentLetterRoutes = require('./routes/appointmentLetterRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const experienceLetterRoutes = require('./routes/experienceLetterRoutes');
const salaryStructureRoutes = require('./routes/salaryStructureRoutes');
const relievingLetterRoutes = require('./routes/relievingLetterRoutes');

const app = express();

app.use(express.json());

// GET /health - health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Mount modular routes
app.use('/api/appointment-letter', appointmentLetterRoutes);
app.use('/api/certificate', certificateRoutes);
app.use('/api/experience-letter', experienceLetterRoutes);
app.use('/api/salary-structure', salaryStructureRoutes);
app.use('/api/relieving-letter', relievingLetterRoutes);
module.exports = app;
