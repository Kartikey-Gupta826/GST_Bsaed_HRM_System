const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { clientUrl } = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: clientUrl, credentials: true }));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/company', require('./routes/companyRoutes'));
app.use('/api/gst', require('./routes/gstRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/invites', require('./routes/inviteRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.use('/api/delegation-requests', require('./routes/delegationRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
