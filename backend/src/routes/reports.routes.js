const router = require('express').Router();
const reportsController = require('../controllers/reports.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/dashboard', reportsController.dashboard);
router.get('/revenue', reportsController.revenue);
router.get('/disconnections', reportsController.disconnections);
router.get('/client', authorize('admin'), reportsController.clientReport);

module.exports = router;
