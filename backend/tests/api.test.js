const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_for_taskflow_with_sufficient_length';

const { connectDB, disconnectDB } = require('../config/db');
const { createApp } = require('../server');
const User = require('../models/User');
const RegistrationOtp = require('../models/RegistrationOtp');
const emailService = require('../services/emailService');
const { addDaysToDateKey, formatUTCToDateKey } = require('../utils/streakCalculator');

let server;
let baseUrl;
let lastSentOtp;
let previousSmtpDiagnosticSecret;

emailService.sendVerificationEmail = async (email, otp) => {
  lastSentOtp = otp;
};

function request(method, path, body = null, token = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = data ? JSON.parse(data) : null;
          } catch {
            parsed = data;
          }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function registerThroughOtp(username, email, password) {
  const start = await request('POST', '/api/auth/register', { username, email });
  assert.equal(start.status, 202);
  const verify = await request('POST', '/api/auth/register/verify', {
    challengeId: start.body.challengeId,
    otp: lastSentOtp,
    password,
  });
  return verify;
}

test.before(async () => {
  await connectDB();
  const previousClientUrl = process.env.CLIENT_URL;
  const previousNodeEnv = process.env.NODE_ENV;
  previousSmtpDiagnosticSecret = process.env.SMTP_DIAGNOSTIC_SECRET;
  process.env.CLIENT_URL = 'https://taskflow-test.netlify.app';
  process.env.NODE_ENV = 'test';
  process.env.SMTP_DIAGNOSTIC_SECRET = 'test_smtp_diagnostic_secret_32_bytes_minimum';
  let app;
  try {
    app = createApp();
  } finally {
    if (previousClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = previousClientUrl;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (previousSmtpDiagnosticSecret === undefined) {
    delete process.env.SMTP_DIAGNOSTIC_SECRET;
  } else {
    process.env.SMTP_DIAGNOSTIC_SECRET = previousSmtpDiagnosticSecret;
  }
  await disconnectDB();
});

test('SMTP diagnostic endpoint rejects missing and invalid bearer secrets', async () => {
  const missingSecret = await request('GET', '/api/diagnostics/smtp-connectivity');
  assert.equal(missingSecret.status, 401);

  const invalidSecret = await request(
    'GET',
    '/api/diagnostics/smtp-connectivity',
    null,
    null,
    { Authorization: 'Bearer invalid-diagnostic-token' }
  );
  assert.equal(invalidSecret.status, 401);
});

test('CORS allows the configured Netlify origin and local development origins', async () => {
  for (const origin of [
    'https://taskflow-test.netlify.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]) {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
    assert.match(response.headers.get('access-control-allow-headers') || '', /authorization/i);
  }
});

test('Registration requires a valid, unexpired OTP and limits incorrect attempts', async () => {
  const invalidEmail = await request('POST', '/api/auth/register', {
    username: 'otp_user',
    email: 'not-an-email',
  });
  assert.equal(invalidEmail.status, 400);

  const typoEmail = await request('POST', '/api/auth/register', {
    username: 'otp_user',
    email: 'person@gmail.comm',
  });
  assert.equal(typoEmail.status, 400);
  assert.match(typoEmail.body.message, /gmail\.com/);

  const started = await request('POST', '/api/auth/register', {
    username: 'otp_user',
    email: 'otp_user@taskflow.dev',
  });
  assert.equal(started.status, 202);
  assert.equal(await User.findOne({ email: 'otp_user@taskflow.dev' }), null);

  const challenge = await RegistrationOtp.findOne({ email: 'otp_user@taskflow.dev' });
  assert.ok(challenge);
  assert.notEqual(challenge.otpHash, lastSentOtp);
  assert.ok(challenge.expiresAt.getTime() > Date.now());
  assert.ok(challenge.expiresAt.getTime() <= Date.now() + 5 * 60 * 1000);

  const earlyResend = await request('POST', '/api/auth/register/resend', {
    challengeId: started.body.challengeId,
  });
  assert.equal(earlyResend.status, 429);

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const incorrect = await request('POST', '/api/auth/register/verify', {
      challengeId: started.body.challengeId,
      otp: '000000',
      password: 'password123',
    });
    assert.equal(incorrect.status, attempt === 5 ? 429 : 400);
  }
  assert.equal(await User.findOne({ email: 'otp_user@taskflow.dev' }), null);

  const resendStart = await request('POST', '/api/auth/register', {
    username: 'resend_user',
    email: 'resend_user@taskflow.dev',
  });
  assert.equal(resendStart.status, 202);
  const originalOtp = lastSentOtp;
  await RegistrationOtp.updateOne(
    { email: 'resend_user@taskflow.dev' },
    { $set: { lastSentAt: new Date(Date.now() - 61 * 1000) } }
  );
  const resent = await request('POST', '/api/auth/register/resend', {
    challengeId: resendStart.body.challengeId,
  });
  assert.equal(resent.status, 200);
  assert.notEqual(lastSentOtp, originalOtp);
  const oldOtp = await request('POST', '/api/auth/register/verify', {
    challengeId: resendStart.body.challengeId,
    otp: originalOtp,
    password: 'password123',
  });
  assert.equal(oldOtp.status, 400);
  const resentOtp = await request('POST', '/api/auth/register/verify', {
    challengeId: resendStart.body.challengeId,
    otp: lastSentOtp,
    password: 'password123',
  });
  assert.equal(resentOtp.status, 201);
  await User.deleteOne({ email: 'resend_user@taskflow.dev' });

  const expiredStart = await request('POST', '/api/auth/register', {
    username: 'expired_user',
    email: 'expired_user@taskflow.dev',
  });
  assert.equal(expiredStart.status, 202);
  await RegistrationOtp.updateOne(
    { email: 'expired_user@taskflow.dev' },
    { $set: { expiresAt: new Date(Date.now() - 1000) } }
  );
  const expired = await request('POST', '/api/auth/register/verify', {
    challengeId: expiredStart.body.challengeId,
    otp: lastSentOtp,
    password: 'password123',
  });
  assert.equal(expired.status, 410);
});

test('Changing a password revokes previous JWTs but allows login with the new password', async () => {
  const registration = await registerThroughOtp(
    'password_change_user',
    'password_change@taskflow.dev',
    'oldpassword123'
  );
  assert.equal(registration.status, 201);

  const changedPassword = await request(
    'PUT',
    '/api/users/password',
    { currentPassword: 'oldpassword123', newPassword: 'newpassword123' },
    registration.body.token
  );
  assert.equal(changedPassword.status, 200);

  const oldTokenAccess = await request('GET', '/api/auth/me', null, registration.body.token);
  assert.equal(oldTokenAccess.status, 401);

  const oldPasswordLogin = await request('POST', '/api/auth/login', {
    email: 'password_change@taskflow.dev',
    password: 'oldpassword123',
  });
  assert.equal(oldPasswordLogin.status, 401);

  const newPasswordLogin = await request('POST', '/api/auth/login', {
    email: 'password_change@taskflow.dev',
    password: 'newpassword123',
  });
  assert.equal(newPasswordLogin.status, 200);

  const newTokenAccess = await request('GET', '/api/auth/me', null, newPasswordLogin.body.token);
  assert.equal(newTokenAccess.status, 200);
  await User.deleteOne({ email: 'password_change@taskflow.dev' });
});

test('Full TaskFlow MERN Workflow: Auth, CRUD, Gamification, Streaks, Challenges, Privacy & Stats', async () => {
  const todayKey = formatUTCToDateKey(new Date());
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  // 1. Register User A
  const regA = await registerThroughOtp('bushra_dev', 'bushra@taskflow.dev', 'password123');
  assert.equal(regA.status, 201);
  assert.ok(regA.body.token);
  assert.equal(regA.body.user.level, 1);
  assert.equal(regA.body.user.xp, 0);
  const tokenA = regA.body.token;

  const challengesRes = await request('GET', '/api/challenges', null, tokenA);
  assert.equal(challengesRes.status, 200);
  assert.ok(Array.isArray(challengesRes.body.daily));
  assert.ok(Array.isArray(challengesRes.body.weekly));

  // Duplicate email fails with 409
  const dupEmail = await request('POST', '/api/auth/register', {
    username: 'another_name',
    email: 'bushra@taskflow.dev',
  });
  assert.equal(dupEmail.status, 409);

  // 2. Login User A
  const loginA = await request('POST', '/api/auth/login', {
    email: 'bushra@taskflow.dev',
    password: 'password123',
  });
  assert.equal(loginA.status, 200);
  assert.ok(loginA.body.token);

  // 3. Migrate legacy LocalStorage tasks
  const migrateRes = await request(
    'POST',
    '/api/tasks/migrate',
    {
      tasks: [
        {
          title: 'Legacy College Assignment',
          description: 'Migrated from LocalStorage',
          category: 'College',
          priority: 'Medium',
          status: 'To Do',
          dueDate: tomorrowKey,
          progress: 25,
        },
      ],
    },
    tokenA
  );
  assert.equal(migrateRes.status, 201);
  assert.equal(migrateRes.body.importedCount, 1);
  assert.equal(migrateRes.body.tasks[0].category, 'Study');

  // 4. Create a High-priority task with subtasks and weekly recurrence
  const createRes = await request(
    'POST',
    '/api/tasks',
    {
      title: 'Deploy TaskFlow API',
      description: 'Verify MongoDB models and endpoints',
      category: 'Projects',
      priority: 'High',
      status: 'In Progress',
      startDate: todayKey,
      dueDate: tomorrowKey,
      progress: 50,
      subtasks: [
        { title: 'Configure Mongoose', completed: true },
        { title: 'Run tests', completed: false },
      ],
      recurrence: { frequency: 'weekly', interval: 1 },
    },
    tokenA
  );
  assert.equal(createRes.status, 201);
  const taskId = createRes.body.task._id;
  assert.equal(createRes.body.task.subtasks.length, 2);

  // 5. Edit the task
  const editRes = await request(
    'PUT',
    `/api/tasks/${taskId}`,
    {
      title: 'Deploy TaskFlow API v2',
      priority: 'Urgent',
    },
    tokenA
  );
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.task.title, 'Deploy TaskFlow API v2');
  assert.equal(editRes.body.task.priority, 'Urgent');

  // 6 & 7. Complete the task -> Urgent (40 XP) + First Task ach (20 XP) + Early Bird ach (30 XP) + Daily High Priority challenge (35 XP)
  const completeRes = await request(
    'PATCH',
    `/api/tasks/${taskId}/toggle`,
    {},
    tokenA,
    { 'x-client-date': todayKey }
  );
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.task.status, 'Completed');
  assert.equal(completeRes.body.task.xpAwarded, true);
  assert.ok(completeRes.body.gamification.xpGained >= 40);
  assert.ok(completeRes.body.nextRecurringTask); // Next weekly occurrence auto-created!
  const xpAfterFirstComplete = completeRes.body.user.xp;
  assert.ok(completeRes.body.user.level >= 2); // >= 100 XP -> Level 2 Focused!

  // Toggle back to To Do and complete AGAIN -> MUST NOT award duplicate XP!
  const uncompleteRes = await request('PATCH', `/api/tasks/${taskId}/toggle`, {}, tokenA);
  assert.equal(uncompleteRes.status, 200);
  assert.equal(uncompleteRes.body.task.status, 'To Do');

  const recompleteRes = await request('PATCH', `/api/tasks/${taskId}/toggle`, {}, tokenA);
  assert.equal(recompleteRes.status, 200);
  assert.equal(recompleteRes.body.gamification.alreadyRewarded, true);
  assert.equal(recompleteRes.body.gamification.xpGained, 0);
  assert.equal(recompleteRes.body.user.xp, xpAfterFirstComplete);

  // 8. Verify Streak & Achievements
  assert.equal(recompleteRes.body.user.currentStreak, 1);
  const achRes = await request('GET', '/api/gamification/achievements', null, tokenA);
  assert.equal(achRes.status, 200);
  const firstTaskAch = achRes.body.achievements.find((a) => a.key === 'first_task');
  assert.equal(firstTaskAch.unlocked, true);

  // Simulate consecutive day streak (yesterday -> today) directly on DB to verify 2-day streak increment
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  await User.updateOne(
    { _id: regA.body.user.id },
    { $set: { lastCompletedDate: yesterdayKey, currentStreak: 2, longestStreak: 2 } }
  );

  // Complete a 2nd task today -> streak becomes 3 and triggers 3-day milestone + Consistent achievement
  const task2Res = await request(
    'POST',
    '/api/tasks',
    {
      title: 'Write Documentation',
      category: 'Work',
      priority: 'Low',
      status: 'Completed',
      dueDate: todayKey,
    },
    tokenA,
    { 'x-client-date': todayKey }
  );
  assert.equal(task2Res.status, 201);
  assert.equal(task2Res.body.user.currentStreak, 3);

  // 9. Verify Virtual Rewards purchase with coins
  const rewardsRes = await request('GET', '/api/gamification/rewards', null, tokenA);
  assert.equal(rewardsRes.status, 200);
  const unlockRes = await request(
    'POST',
    '/api/gamification/rewards/theme-emerald/unlock',
    {},
    tokenA
  );
  assert.equal(unlockRes.status, 200);
  assert.ok(unlockRes.body.user.unlockedRewards.includes('theme-emerald'));

  // 10. Delete a task
  const deleteRes = await request(
    'DELETE',
    `/api/tasks/${completeRes.body.nextRecurringTask._id}`,
    null,
    tokenA
  );
  assert.equal(deleteRes.status, 200);

  // 11. Dashboard real-time statistics
  const dashRes = await request('GET', '/api/gamification/dashboard', null, tokenA);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.stats.totalTasks, 3); // migrated + taskId + task2
  assert.equal(dashRes.body.stats.completedTasks, 2);
  assert.equal(dashRes.body.weeklyProductivity.length, 7);

  // 12. Register User B and verify task privacy & leaderboard isolation
  const regB = await registerThroughOtp('alex_user', 'alex@taskflow.dev', 'password123');
  assert.equal(regB.status, 201);
  const tokenB = regB.body.token;

  const tasksB = await request('GET', '/api/tasks', null, tokenB);
  assert.equal(tasksB.status, 200);
  assert.equal(tasksB.body.tasks.length, 0);

  // User B tries to edit or delete User A's task -> 403 Forbidden
  const forbiddenEdit = await request(
    'PUT',
    `/api/tasks/${taskId}`,
    { title: 'Hacked' },
    tokenB
  );
  assert.equal(forbiddenEdit.status, 403);

  // Leaderboard exposes only public gamification stats, never email
  const lbRes = await request('GET', '/api/gamification/leaderboard', null, tokenB);
  assert.equal(lbRes.status, 200);
  assert.equal(lbRes.body.leaderboard.length, 2);
  assert.equal(lbRes.body.leaderboard[0].username, 'bushra_dev');
  assert.equal(lbRes.body.leaderboard[0].email, undefined);
});
