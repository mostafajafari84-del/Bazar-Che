const express = require('express');
const { customerAuth } = require('../middleware/customerAuth');
const { getOrderbook } = require('../services/orderbook');

const router = express.Router();

// Anonymous order book - never includes owner identity.
router.get('/orderbook', customerAuth, async (req, res, next) => {
  try {
    const book = await getOrderbook();
    res.json(book);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
