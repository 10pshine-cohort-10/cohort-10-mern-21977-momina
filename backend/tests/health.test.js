const crypto = require('crypto');
const { pool } = require('../config/db');
const authService = require('../services/authService');

describe('Auth Service Unit Tests', function () {
  let originalExecute;

  beforeEach(function () {
    originalExecute = pool.execute;
  });

  afterEach(function () {
    pool.execute = originalExecute;
  });

  it('should sign and verify a valid token, and reject expired or tampered tokens', async function () {
    const { expect } = await import('chai');
    const exp = Date.now() + 60 * 1000;
    const payload = { userId: 7, email: 'momina@example.com', exp };

    // Use a valid token via registerUser flow with mocked pool
    pool.execute = async (sql) => {
      if (sql.includes('SELECT id FROM users')) return [[]];
      if (sql.includes('INSERT INTO users')) return [{ insertId: 7 }];
      return [[]];
    };

    const { token, user } = await authService.registerUser({
      name: 'Momina',
      email: 'MOMINA@EXAMPLE.COM',
      password: 'myStrongPassword123',
    });

    expect(user.email).to.equal('momina@example.com');
    const verified = authService.verifyToken(token);
    expect(verified).to.be.an('object');
    expect(verified.userId).to.equal(7);

    const tampered = `${token}tampered`;
    expect(authService.verifyToken(tampered)).to.equal(null);

    const expiredPayload = Buffer.from(
      JSON.stringify({ userId: 7, email: 'momina@example.com', exp: Date.now() - 1000 })
    ).toString('base64url');
    const expiredSig = crypto
      .createHmac('sha256', process.env.AUTH_SECRET || 'dev-notes-secret-change-in-env')
      .update(expiredPayload)
      .digest('base64url');
    expect(authService.verifyToken(`${expiredPayload}.${expiredSig}`)).to.equal(null);
  });

  it('should throw 409 when registering an already existing email', async function () {
    const { expect } = await import('chai');
    pool.execute = async () => [[{ id: 1 }]];

    let caughtError = null;
    try {
      await authService.registerUser({
        name: 'Momina',
        email: 'momina@example.com',
        password: 'password123',
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).to.not.equal(null);
    expect(caughtError.statusCode).to.equal(409);
    expect(caughtError.message).to.equal('Email already registered');
  });

  it('should login user with valid password and throw 401 on wrong password', async function () {
    const { expect } = await import('chai');

    // First register to generate a real scrypt hash
    let savedHash = '';
    pool.execute = async (sql, params) => {
      if (sql.includes('SELECT id FROM users')) return [[]];
      if (sql.includes('INSERT INTO users')) {
        savedHash = params[2];
        return [{ insertId: 2 }];
      }
      return [[]];
    };

    await authService.registerUser({
      name: 'Test User',
      email: 'user@example.com',
      password: 'correctPassword',
    });

    pool.execute = async () => [[
      {
        id: 2,
        name: 'Test User',
        email: 'user@example.com',
        password_hash: savedHash,
      },
    ]];

    const loginOk = await authService.loginUser({
      email: 'user@example.com',
      password: 'correctPassword',
    });
    expect(loginOk.user.id).to.equal(2);
    expect(loginOk.token).to.be.a('string');

    let authErr = null;
    try {
      await authService.loginUser({
        email: 'user@example.com',
        password: 'wrongPassword',
      });
    } catch (err) {
      authErr = err;
    }
    expect(authErr).to.not.equal(null);
    expect(authErr.statusCode).to.equal(401);
  });
});