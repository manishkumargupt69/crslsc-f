const fs = require('fs');

async function testChangeLanguage() {
  const loginRes = await fetch('http://dev.loginetra.com/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'satyam6395@gmail.com', password: '12345' })
  });

  const loginData = await loginRes.json();
  const token = loginData?.data?.token;
  console.log('Login successful. Token present:', !!token);

  if (!token) {
    console.log('Login failed:', loginData);
    return;
  }

  // Call auth/change-language with 'hi'
  const langRes = await fetch('http://dev.loginetra.com/api/auth/change-language', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    },
    body: JSON.stringify({ langCode: 'hi' })
  });

  console.log('Change language status:', langRes.status);
  const langData = await langRes.json();
  console.log('Change language response keys:', Object.keys(langData));
  if (langData?.data) {
    console.log('Data keys:', Object.keys(langData.data));
    if (langData.data.uiLabels) {
      console.log('uiLabels keys count:', Object.keys(langData.data.uiLabels).length);
      console.log('uiLabels sample:', JSON.stringify(langData.data.uiLabels).substring(0, 300));
    }
    if (langData.data.roleComponent) {
      console.log('roleComponent length:', langData.data.roleComponent.length);
      console.log('roleComponent sample:', JSON.stringify(langData.data.roleComponent[0]));
    }
  }
}

testChangeLanguage();
