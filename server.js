const express = require('express');
const app = express();
const cors = require('cors');
const StellarSdk = require('stellar-sdk');

app.use(cors());
app.use(express.json());

// 🌐 Dùng mạng mainnet
const server = new StellarSdk.Horizon.Server('https://horizon.stellar.org');
const NETWORK = StellarSdk.Networks.PUBLIC;

// 🪪 Tạo ví mới
app.post('/create-wallet', (req, res) => {
  const pair = StellarSdk.Keypair.random();

  res.json({
    publicKey: pair.publicKey(),
    secretKey: pair.secret(),
  });
});

// 💰 Lấy số dư từ mainnet
app.post('/balance', async (req, res) => {
  const { publicKey } = req.body;
  console.log('📥 Kiểm tra số dư cho:', publicKey);

  try {
    const account = await server.loadAccount(publicKey);
    const balance = account.balances.find(b => b.asset_type === 'native')?.balance || '0';
    console.log('✅ Số dư:', balance);
    res.json({ balance });
  } catch (error) {
    console.error('❌ Lỗi khi lấy số dư:', error.toString());
    res.status(500).json({ error: error.toString() });
  }
});

// 💸 Gửi XLM trên mainnet (có hỗ trợ memo)
app.post('/send', async (req, res) => {
  const { fromSecret, toPublic, amount, memo } = req.body;

  try {
    const sourceKeypair = StellarSdk.Keypair.fromSecret(fromSecret);
    const account = await server.loadAccount(sourceKeypair.publicKey());
    const fee = await server.fetchBaseFee();

    let txBuilder = new StellarSdk.TransactionBuilder(account, {
      fee,
      networkPassphrase: NETWORK,
    })
      .addOperation(StellarSdk.Operation.payment({
        destination: toPublic,
        asset: StellarSdk.Asset.native(),
        amount: amount,
      }))
      .setTimeout(30);

    // 🏷️ Nếu có memo → thêm vào giao dịch
    if (memo) {
      txBuilder = txBuilder.addMemo(StellarSdk.Memo.text(memo));
    }

    const transaction = txBuilder.build();
    transaction.sign(sourceKeypair);

    const result = await server.submitTransaction(transaction);

    console.log('✅ Giao dịch thành công:', result.hash);
    res.json({ success: true, hash: result.hash });
  } catch (err) {
    console.error('❌ Lỗi khi gửi XLM:', err.toString());
    res.status(500).json({ error: err.toString() });
  }
});

app.listen(3000, '0.0.0.0', () => {
  console.log('🚀 Server đang chạy trên mạng Stellar mainnet tại cổng 3000');
});