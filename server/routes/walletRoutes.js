const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getWalletSummary,
  depositUc,
  withdrawUc,
  transferUc,
  getCryptoLedger,
} = require('../services/walletService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const data = await getWalletSummary(req.user.sub, req.query.type);
    return res.status(200).json(data);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get wallet summary error:', error);
    return res.status(500).json({ message: 'Không thể tải thông tin ví xu UC.' });
  }
});

router.post('/deposit', requireAuth, async (req, res) => {
  try {
    const { amountUc, note } = req.body || {};
    const result = await depositUc(req.user.sub, { amountUc, note });
    return res.status(201).json({
      message: 'Nạp xu UC thành công và đã ghi block vào sổ cái Crypto Ledger.',
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Deposit UC error:', error);
    return res.status(500).json({ message: 'Không thể nạp xu UC.' });
  }
});

router.post('/withdraw', requireAuth, async (req, res) => {
  try {
    const { amountUc, bankInfo } = req.body || {};
    const result = await withdrawUc(req.user.sub, { amountUc, bankInfo });
    return res.status(201).json({
      message: 'Rút xu UC thành công và đã ghi block vào sổ cái Crypto Ledger.',
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Withdraw UC error:', error);
    return res.status(500).json({ message: 'Không thể rút xu UC.' });
  }
});

router.post('/transfer', requireAuth, async (req, res) => {
  try {
    const { recipientIdentifier, amountUc, note } = req.body || {};
    const result = await transferUc(req.user.sub, {
      recipientIdentifier,
      amountUc,
      note,
    });
    return res.status(201).json({
      message: `Đã chuyển xu UC cho ${result.recipientName} và ghi block vào sổ cái.`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Transfer UC error:', error);
    return res.status(500).json({ message: 'Không thể chuyển xu UC.' });
  }
});

router.get('/ledger', requireAuth, async (req, res) => {
  try {
    const data = await getCryptoLedger();
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get crypto ledger error:', error);
    return res.status(500).json({ message: 'Không thể tải sổ cái Crypto Ledger.' });
  }
});

module.exports = router;
