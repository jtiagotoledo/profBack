import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import { google } from 'googleapis';
import User from './models/UserModel.js';

dotenv.config();

const EMAIL_TESTADOR = 'jtiagotoledo@gmail.com';
// Se já tiver apagado do MongoDB, cole o token abaixo entre aspas; caso contrário, deixe vazio
const TOKEN_MANUAL = '';

async function executarReset() {
  await mongoose.connect(process.env.MONGO_URI_LOCAL);
  const user = await User.findOne({ email: EMAIL_TESTADOR });

  const tokenParaConsumir = TOKEN_MANUAL || user?.purchaseToken;
  const productId = user?.productId || 'ilimitado';

  if (!tokenParaConsumir) {
    console.log('Nenhum purchaseToken encontrado no banco. Cole o token em TOKEN_MANUAL.');
    process.exit(1);
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: path.join(process.cwd(), 'google-service-account.json'),
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });

  const androidPublisher = google.androidpublisher({ version: 'v3', auth });

  await androidPublisher.purchases.products.consume({
    packageName: 'com.apolotecnologia.assistenteprofessor',
    productId: productId,
    token: tokenParaConsumir,
  });

  if (user) {
    await User.updateOne(
      { _id: user._id },
      {
        $set: { isPremium: false },
        $unset: { purchaseToken: '', productId: '', dataPagamento: '' },
      }
    );
  }

  console.log('Compra consumida no Google Play e usuário resetado no MongoDB!');
  process.exit(0);
}

executarReset().catch((err) => {
  console.error('Erro ao consumir no Google:', err);
  process.exit(1);
});