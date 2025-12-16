const express = require('express');
const app = express();

app.use(express.json());

// ============================================
// CONFIG
// ============================================
const APIFY_TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = 'OCh80FvChxkCOZyjC'; // Email Validator Pro

// ============================================
// POST /validate - Singola email
// ============================================
app.post('/validate', async (req, res) => {
  try {
    const { email, checkSMTP = true, rejectDisposable = false } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email is required' 
      });
    }

    const apifyUrl = `https://api.apify.com/v2/acts/${ACTOR_ID}/run-sync-get-dataset-items?token=${APIFY_TOKEN}&timeout=60`;
    
    const response = await fetch(apifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emails: [email],
        checkSMTP,
        rejectDisposable,
        batchSize: 1,
        delayBetweenChecks: 100,
        maxRetries: 2,
        timeout: 10
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Apify error: ${response.status} - ${errorText}`);
    }

    const results = await response.json();
    const result = results[0];
    
    if (!result) {
      return res.status(500).json({ success: false, error: 'No result from validator' });
    }

    res.json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// ============================================
// POST /validate/batch - Multiple emails (max 100)
// ============================================
app.post('/validate/batch', async (req, res) => {
  try {
    const { 
      emails, 
      checkSMTP = true, 
      rejectDisposable = false,
      batchSize = 50 
    } = req.body;
    
    if (!emails || !Array.isArray(emails)) {
      return res.status(400).json({ 
        success: false, 
        error: 'emails array is required' 
      });
    }

    if (emails.length > 100) {
      return res.status(400).json({ 
        success: false, 
        error: 'Maximum 100 emails per request' 
      });
    }

    const apifyUrl = `https://api.apify.com/v2/acts/${ACTOR_ID}/run-sync-get-dataset-items?token=${APIFY_TOKEN}&timeout=300`;
    
    const response = await fetch(apifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emails,
        checkSMTP,
        rejectDisposable,
        batchSize: Math.min(batchSize, 50),
        delayBetweenChecks: 100,
        maxRetries: 2,
        timeout: 10
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Apify error: ${response.status} - ${errorText}`);
    }

    const results = await response.json();
    
    res.json({
      success: true,
      total: results.length,
      valid: results.filter(r => r.isValid).length,
      invalid: results.filter(r => !r.isValid).length,
      results
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// ============================================
// GET /health - Health Check
// ============================================
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Email Validator API',
    timestamp: new Date().toISOString() 
  });
});

// ============================================
// GET / - API Info
// ============================================
app.get('/', (req, res) => {
  res.json({
    name: 'Email Validator API',
    version: '1.0.0',
    endpoints: [
      {
        method: 'POST',
        path: '/validate',
        description: 'Validate a single email',
        body: { email: 'string', checkSMTP: 'boolean (optional)', rejectDisposable: 'boolean (optional)' }
      },
      {
        method: 'POST',
        path: '/validate/batch',
        description: 'Validate multiple emails (max 100)',
        body: { emails: 'string[]', checkSMTP: 'boolean (optional)', rejectDisposable: 'boolean (optional)' }
      },
      {
        method: 'GET',
        path: '/health',
        description: 'Health check endpoint'
      }
    ]
  });
});

// ============================================
// Start Server
// ============================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Email Validator API running on port ${PORT}`);
});
