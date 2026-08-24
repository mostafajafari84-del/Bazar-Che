const express = require('express');
const { customerAuth } = require('../middleware/customerAuth');
const { getOrderbook } = require('../services/orderbook');
const { getSetting } = require('../services/settings');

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

// Public (customer-facing) platform settings needed to interpret prices in
// the order form/book - just the mesghal ratio, not the wallet address.
router.get('/settings', customerAuth, async (req, res, next) => {
  try {
    res.json({ mesghal_to_gram: Number(await getSetting('mesghal_to_gram')) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
