const router = require('express').Router();
const { protect } = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { validate } = require('../middleware/validate');
const c = require('../controllers/companyController');
const { updateCompanySchema } = require('../validators/userValidator');

router.use(protect);
router.get('/', c.getCompany);
router.patch('/', requireRole('admin'), validate(updateCompanySchema), c.updateCompany);

module.exports = router;
