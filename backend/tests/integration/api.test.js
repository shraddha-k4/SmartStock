import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../../src/app.js';
import { Account } from '../../src/models/Account.js';
import { generateTotpCode, signWebhookPayload } from '../../src/utils/crypto.js';

let mongod;
let app;

function extractCookies(res) {
  const raw = res.headers['set-cookie'] || [];
  const map = {};
  for (const item of raw) {
    const [pair] = item.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      map[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
    }
  }
  return map;
}

function cookieHeader(cookieMap) {
  return Object.entries(cookieMap)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();

  const adminPass = await bcrypt.hash('AdminPass!2026', 10);
  await Account.create({
    role: 'admin',
    name: 'Platform Admin',
    email: 'admin@smartstock.local',
    passwordHash: adminPass,
    isActive: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('SmartStock API Integration & Security Tests', () => {
  let userCookies = {};
  let user2Cookies = {};
  let adminCookies = {};
  let managerCookies = {};

  let user1Id;
  let shop1Id;
  let shop2Id;
  let product1Id;
  let product1Barcode;
  let worker1Id;

  it('enforces CSRF protection on state-changing routes and issues CSRF cookie', async () => {
    const blocked = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Test', email: 'csrf@test.com', password: 'Password123' });
    expect(blocked.status).toBe(403);

    const csrfRes = await request(app).get('/api/auth/csrf');
    expect(csrfRes.status).toBe(200);
    userCookies = extractCookies(csrfRes);
    expect(userCookies.csrf_token).toBeTruthy();
  });

  it('signs up User 1 with HttpOnly cookies and completes multi-shop onboarding', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({
        name: 'Rajesh Shoes Owner',
        email: 'rajesh@shoes.com',
        phone: '+919800011111',
        password: 'OwnerPassword123',
      });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.subscription.status).toBe('pending');
    expect(res.body.token).toBeUndefined(); // No token exposed in JSON body

    userCookies = { ...userCookies, ...extractCookies(res) };
    user1Id = res.body.user.id;

    // Onboard 2 different shops with manager credentials and field configs
    const onboardRes = await request(app)
      .post('/api/shops/onboarding')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({
        shopCount: 2,
        shopStructure: 'different',
        shops: [
          {
            name: 'Rajesh Main Shoes',
            shopType: 'Shoes Shop',
            fieldConfig: {
              productName: true,
              sellingPrice: true,
              buyingPrice: true,
              size: true,
              color: true,
              brandName: true,
              expiryDate: false,
              manufacturingDate: true,
            },
            managerVisibleFields: {
              productName: true,
              sellingPrice: true,
              buyingPrice: false,
              size: true,
              color: true,
              brandName: true,
              expiryDate: false,
              manufacturingDate: false,
            },
            customFields: [{ key: 'soleMaterial', label: 'Sole Material', type: 'text', visibleToManager: true }],
            manager: {
              name: 'Suresh Manager',
              loginId: 'mgr_shoes_1',
              password: 'ManagerPass123',
              monthlyFee: 15000,
            },
          },
          {
            name: 'Rajesh Campus Store',
            shopType: 'General Store',
            fieldConfig: {
              productName: true,
              sellingPrice: true,
              buyingPrice: true,
              expiryDate: true,
              manufacturingDate: true,
              brandName: true,
            },
            managerVisibleFields: {
              productName: true,
              sellingPrice: true,
              buyingPrice: false,
              expiryDate: true,
            },
            manager: {
              name: 'Mahesh Manager',
              loginId: 'mgr_store_2',
              password: 'ManagerPass123',
              monthlyFee: 12000,
            },
          },
        ],
      });

    expect(onboardRes.status).toBe(201);
    expect(onboardRes.body.shops).toHaveLength(2);
    expect(onboardRes.body.managers).toHaveLength(2);
    shop1Id = onboardRes.body.shops[0]._id;
    shop2Id = onboardRes.body.shops[1]._id;
  });

  it('prevents non-admin access to admin routes, allows Admin login, subscription & access control', async () => {
    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', cookieHeader(userCookies));
    expect(forbidden.status).toBe(403);

    const csrfRes = await request(app).get('/api/auth/csrf');
    adminCookies = extractCookies(csrfRes);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookieHeader(adminCookies))
      .set('X-CSRF-Token', adminCookies.csrf_token)
      .send({
        role: 'admin',
        identifier: 'admin@smartstock.local',
        password: 'AdminPass!2026',
      });
    expect(loginRes.status).toBe(200);
    adminCookies = { ...adminCookies, ...extractCookies(loginRes) };

    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', cookieHeader(adminCookies));
    expect(overview.status).toBe(200);
    expect(overview.body.stats.totalUsers).toBe(1);
    expect(overview.body.stats.pendingUsers).toBe(1);

    // Admin marks user subscription paid
    const payRes = await request(app)
      .patch(`/api/admin/users/${user1Id}/subscription`)
      .set('Cookie', cookieHeader(adminCookies))
      .set('X-CSRF-Token', adminCookies.csrf_token)
      .send({ status: 'paid', plan: 'growth', amount: 2499 });
    expect(payRes.status).toBe(200);
    expect(payRes.body.user.subscription.status).toBe('paid');

    // Admin suspends user -> user immediately blocked -> then reactivates user
    const suspendRes = await request(app)
      .patch(`/api/admin/users/${user1Id}/access`)
      .set('Cookie', cookieHeader(adminCookies))
      .set('X-CSRF-Token', adminCookies.csrf_token)
      .send({ isSuspended: true, suspensionReason: 'Audit check' });
    expect(suspendRes.status).toBe(200);

    const blockedUserRes = await request(app)
      .get('/api/shops')
      .set('Cookie', cookieHeader(userCookies));
    expect(blockedUserRes.status).toBe(403);

    await request(app)
      .patch(`/api/admin/users/${user1Id}/access`)
      .set('Cookie', cookieHeader(adminCookies))
      .set('X-CSRF-Token', adminCookies.csrf_token)
      .send({ isSuspended: false, suspensionReason: '' });

    // Re-login User 1 since tokenVersion was incremented on suspension
    const reLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({ role: 'user', identifier: 'rajesh@shoes.com', password: 'OwnerPassword123' });
    expect(reLogin.status).toBe(200);
    userCookies = { ...userCookies, ...extractCookies(reLogin) };
  });

  it('adds inventory, scans QR/Barcode, enforces BOLA across users & managers, and hides buyingPrice from manager', async () => {
    const addProd = await request(app)
      .post(`/api/inventory/shop/${shop1Id}`)
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({
        productName: 'Air Runner Pro',
        sellingPrice: 2500,
        buyingPrice: 1500,
        size: '9 UK',
        color: 'Blue',
        brandName: 'Strider',
        quantity: 10,
        lowStockThreshold: 4,
        customAttributes: { soleMaterial: 'EVA Foam' },
      });
    expect(addProd.status).toBe(201);
    product1Id = addProd.body.product._id;
    product1Barcode = addProd.body.product.barcode;
    expect(addProd.body.qrImageDataUrl).toContain('data:image/png;base64');

    // User 2 cannot access User 1's shop (BOLA check)
    const csrf2 = await request(app).get('/api/auth/csrf');
    user2Cookies = extractCookies(csrf2);
    const u2Signup = await request(app)
      .post('/api/auth/signup')
      .set('Cookie', cookieHeader(user2Cookies))
      .set('X-CSRF-Token', user2Cookies.csrf_token)
      .send({ name: 'Other Owner', email: 'other@shop.com', password: 'OtherPassword123' });
    user2Cookies = { ...user2Cookies, ...extractCookies(u2Signup) };

    const bolaRes = await request(app)
      .get(`/api/inventory/shop/${shop1Id}`)
      .set('Cookie', cookieHeader(user2Cookies));
    expect(bolaRes.status).toBe(403);

    // Manager 1 logs in with loginId & password created by User 1
    const csrfM = await request(app).get('/api/auth/csrf');
    managerCookies = extractCookies(csrfM);
    const mLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookieHeader(managerCookies))
      .set('X-CSRF-Token', managerCookies.csrf_token)
      .send({ role: 'manager', identifier: 'mgr_shoes_1', password: 'ManagerPass123' });
    expect(mLogin.status).toBe(200);
    managerCookies = { ...managerCookies, ...extractCookies(mLogin) };

    // Manager 1 can scan barcode in Shop 1, and buyingPrice is hidden
    const scanRes = await request(app)
      .get(`/api/inventory/shop/${shop1Id}/scan/${encodeURIComponent(product1Barcode)}`)
      .set('Cookie', cookieHeader(managerCookies));
    expect(scanRes.status).toBe(200);
    expect(scanRes.body.product.productName).toBe('Air Runner Pro');
    expect(scanRes.body.product.sellingPrice).toBe(2500);
    expect(scanRes.body.product.buyingPrice).toBeUndefined();

    // Manager 1 CANNOT access Shop 2
    const crossShop = await request(app)
      .get(`/api/inventory/shop/${shop2Id}`)
      .set('Cookie', cookieHeader(managerCookies));
    expect(crossShop.status).toBe(403);
  });

  it('handles worker attendance, dynamic salary calculation, POS billing, low stock alerts, and reports', async () => {
    // User adds worker with dailyWage = 600
    const workerRes = await request(app)
      .post(`/api/workforce/shop/${shop1Id}/workers`)
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({ name: 'Kamgar Ramesh', roleTitle: 'Sales Staff', dailyWage: 600 });
    expect(workerRes.status).toBe(201);
    worker1Id = workerRes.body.worker._id;

    // Manager marks worker attendance today (present + 2 hours overtime => 600 + 150*1.5 = 825? Wait: 600/8=75/hr * 2 * 1.5 = 225 => 825)
    const today = new Date().toISOString().slice(0, 10);
    const attRes = await request(app)
      .post(`/api/workforce/shop/${shop1Id}/attendance`)
      .set('Cookie', cookieHeader(managerCookies))
      .set('X-CSRF-Token', managerCookies.csrf_token)
      .send({
        date: today,
        records: [{ workerId: worker1Id, status: 'present', overtimeHours: 2 }],
      });
    expect(attRes.status).toBe(200);
    expect(attRes.body.records[0].earnedWage).toBe(825);

    // Manager generates customer bill for 7 pairs via Online mode (10 - 7 = 3 <= threshold 4 => triggers low stock alert!)
    const billRes = await request(app)
      .post(`/api/pos/shop/${shop1Id}/bills`)
      .set('Cookie', cookieHeader(managerCookies))
      .set('X-CSRF-Token', managerCookies.csrf_token)
      .send({
        customerName: 'Amit Customer',
        paymentMode: 'online',
        paymentReference: 'UPI-998877',
        items: [{ productId: product1Id, quantity: 7 }],
      });
    expect(billRes.status).toBe(201);
    expect(billRes.body.bill.totalAmount).toBe(17500);
    expect(billRes.body.bill.totalCost).toBeUndefined(); // hidden from manager
    expect(billRes.body.lowStockAlerts).toHaveLength(1);
    expect(billRes.body.lowStockAlerts[0].quantity).toBe(3);

    // User fetches Daily Report -> sees sales, COGS, worker wages, profit, and low stock count
    const reportRes = await request(app)
      .get(`/api/reports/shop/${shop1Id}?period=daily`)
      .set('Cookie', cookieHeader(userCookies));
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.financials.onlineSales).toBe(17500);
    expect(reportRes.body.financials.totalCOGS).toBe(10500);
    expect(reportRes.body.financials.grossProfit).toBe(7000);
    expect(reportRes.body.financials.workerWages).toBe(825);
    expect(reportRes.body.inventory.lowStockCount).toBe(1);
  });

  it('enforces MFA enrollment & TOTP login verification and verifies signed payment webhooks', async () => {
    const setupRes = await request(app)
      .post('/api/auth/mfa/setup')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token);
    expect(setupRes.status).toBe(200);
    const totpSecret = setupRes.body.manualSecret;

    const code = generateTotpCode(totpSecret);
    const confirmRes = await request(app)
      .post('/api/auth/mfa/confirm')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({ totpCode: code });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.user.mfaEnabled).toBe(true);

    // Login without TOTP returns mfaRequired challenge
    const loginStep1 = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({ role: 'user', identifier: 'rajesh@shoes.com', password: 'OwnerPassword123' });
    expect(loginStep1.status).toBe(200);
    expect(loginStep1.body.mfaRequired).toBe(true);

    const loginStep2 = await request(app)
      .post('/api/auth/mfa/verify-login')
      .set('Cookie', cookieHeader(userCookies))
      .set('X-CSRF-Token', userCookies.csrf_token)
      .send({ mfaToken: loginStep1.body.mfaToken, totpCode: generateTotpCode(totpSecret) });
    expect(loginStep2.status).toBe(200);

    // Webhook signature verification
    const payload = JSON.stringify({ userId: user1Id, plan: 'enterprise', status: 'paid', referenceId: 'WH-101' });
    const badWebhook = await request(app)
      .post('/api/billing/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Webhook-Signature', 'sha256=' + 'f'.repeat(64))
      .send(payload);
    expect(badWebhook.status).toBe(401);

    const validSig = signWebhookPayload(payload);
    const goodWebhook = await request(app)
      .post('/api/billing/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Webhook-Signature', `sha256=${validSig}`)
      .send(payload);
    expect(goodWebhook.status).toBe(200);
  });
});
