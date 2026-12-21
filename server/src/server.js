const { port } = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const gstPortal = require('./services/gstPortalService');

const start = async () => {
  try {
    await connectDB();
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

['SIGINT', 'SIGTERM'].forEach((sig) =>
  process.on(sig, async () => {
    await gstPortal.closeAll();
    process.exit(0);
  })
);

start();
