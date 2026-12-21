#!/usr/bin/env node
/**
 * Standalone test for OTP email delivery via Resend
 * Tests C-003: OTP Email Verification
 */

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = 'auth@coreopsinsights.space';

if (!RESEND_API_KEY) {
  console.error('RESEND_API_KEY environment variable is required');
  process.exit(1);
}

// Test email - change this to your actual email
const TEST_EMAIL = process.argv[2] || 'test@example.com';

console.log('🧪 Testing OTP Email Delivery');
console.log('================================\n');
console.log(`From: ${EMAIL_FROM}`);
console.log(`To: ${TEST_EMAIL}`);
console.log(`Provider: Resend (https://resend.com)\n`);

// Generate test OTP code
const testCode = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
console.log(`Test OTP Code: ${testCode}`);
console.log(`Expires in: 10 minutes\n`);

const emailBody = `Use ${testCode} to verify your email. It expires in 10 minutes.

If you did not request this, you can ignore this email. EXTROLY staff will never ask for this code.`;

console.log('📧 Sending email via Resend API...\n');

try {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [TEST_EMAIL],
      subject: 'Your EXTROLY verification code',
      text: emailBody
    })
  });

  const responseBody = await response.text();
  let data;
  
  try {
    data = JSON.parse(responseBody);
  } catch (e) {
    console.error('❌ Failed to parse response:', responseBody);
    process.exit(1);
  }

  console.log('Response Status:', response.status);
  console.log('Response Body:', JSON.stringify(data, null, 2));
  console.log();

  if (response.ok && data.id) {
    console.log('✅ EMAIL SENT SUCCESSFULLY!');
    console.log(`Resend Email ID: ${data.id}`);
    console.log();
    console.log('Next Steps:');
    console.log('1. Check your inbox (and spam folder)');
    console.log('2. Verify you received the email');
    console.log(`3. Confirm the OTP code is: ${testCode}`);
    console.log('4. If email not received within 2 minutes, check Resend dashboard');
    console.log();
    console.log('Resend Dashboard: https://resend.com/emails');
    process.exit(0);
  } else {
    console.log('❌ EMAIL SEND FAILED');
    console.log();
    
    if (data.message) {
      console.log('Error Message:', data.message);
    }
    
    if (response.status === 401) {
      console.log('\n⚠️  API Key Issue:');
      console.log('- API key may be invalid or revoked');
      console.log('- Check Resend dashboard: https://resend.com/api-keys');
    } else if (response.status === 403) {
      console.log('\n⚠️  Domain Issue:');
      console.log('- Domain "coreopsinsights.space" may not be verified in Resend');
      console.log('- Check Resend dashboard: https://resend.com/domains');
    } else if (response.status === 422) {
      console.log('\n⚠️  Validation Issue:');
      console.log('- Email address format may be invalid');
      console.log(`- Provided: ${TEST_EMAIL}`);
    }
    
    process.exit(1);
  }
} catch (error) {
  console.error('❌ NETWORK ERROR:', error.message);
  console.log('\nPossible causes:');
  console.log('- No internet connection');
  console.log('- Resend API is down');
  console.log('- Firewall blocking requests');
  process.exit(1);
}
