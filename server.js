const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const port = process.env.PORT || 3000;

const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

function parseBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); }
    });
  });
}

function delay(ms){ return new Promise(r => setTimeout(r, ms)); }

function ensureLogDir(){
  try{ fs.mkdirSync(path.join(__dirname,'logs'), { recursive: true }); }catch(e){}
}

async function forwardToTally(tallyPath, fields, retries = 3) {
  ensureLogDir();
  const postData = new URLSearchParams(fields).toString();
  const optionsBase = {
    method: 'POST',
    hostname: 'tally.so',
    path: tallyPath,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(postData),
      'Origin': 'https://tally.so',
      'Referer': `https://tally.so${tallyPath}`,
      'User-Agent': 'IgiehonSite/1.0 (+https://igiehonfoundation.org)'
    }
  };

  let attempt = 0;
  let lastErr = null;
  while(attempt < retries){
    attempt++;
    try {
      const out = await new Promise((resolve, reject) => {
        const options = Object.assign({}, optionsBase);
        const req = https.request(options, (res) => {
          let body = '';
          res.on('data', (d) => { body += d; });
          res.on('end', () => resolve({ status: res.statusCode, body }));
        });
        req.on('error', reject);
        req.write(postData);
        req.end();
      });

      // log success
      const logEntry = { time: new Date().toISOString(), path: tallyPath, attempt, status: out.status };
      fs.appendFile(path.join(__dirname,'logs','forward.log'), JSON.stringify(logEntry) + '\n', ()=>{});

      // consider 2xx-3xx success
      if (out.status >= 200 && out.status < 400) return out;
      lastErr = new Error('Bad status: ' + out.status);
    } catch (err) {
      lastErr = err;
      const logEntry = { time: new Date().toISOString(), path: tallyPath, attempt, error: String(err) };
      fs.appendFile(path.join(__dirname,'logs','forward.log'), JSON.stringify(logEntry) + '\n', ()=>{});
    }
    // exponential backoff
    await delay(500 * Math.pow(2, attempt-1));
  }
  throw lastErr || new Error('Failed to forward to Tally');
}

const server = http.createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);

  // API routes
  if (req.method === 'POST' && url === '/api/register') {
    const payload = await parseBody(req);
    // Validate required fields
    const errors = {};
    function isEmail(v){ return typeof v === 'string' && /\S+@\S+\.\S+/.test(v); }
    if (!payload['Full Name'] || !String(payload['Full Name']).trim()) errors['Full Name'] = 'Full Name is required';
    if (!payload['Email'] || !isEmail(payload['Email'])) errors['Email'] = 'A valid Email is required';
    if (!payload['Student 1 Name'] || !String(payload['Student 1 Name']).trim()) errors['Student 1 Name'] = 'Student 1 Name is required';
    if (!payload['Student 1 Email'] || !isEmail(payload['Student 1 Email'])) errors['Student 1 Email'] = 'A valid Student 1 Email is required';
    if (Object.keys(errors).length){
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, errors }));
      return;
    }

    // Map our form labels to Tally field IDs so Tally stores data in the correct columns
    const mapping = {
      'Full Name': '61210e82-33e6-4d56-ba7e-2a2c806fe1af',
      'Email': 'e89525ad-3b50-40ee-9fda-d836fe42d534',
      'Phone': '6c30c89b-9b6f-43ec-b096-2e90fd2f9fdb',
      'School / Organization': '76aed346-bd63-4147-93e2-ce42b81d53b4',
      'Student 1 Name': '66e2f7bc-9aa2-47e4-a397-ea6bf6ca6b9f',
      'Student 1 Email': 'c945e1ad-dcd9-4c48-b790-58eae1347289',
      'Student 2 Name': 'd16fdd76-9d34-4bcb-bebd-7bb841b999fd',
      'Student 2 Email': '2b240481-f574-4fe6-88b3-a76411821331',
      'Notes': 'f134be86-c7cb-4aef-a42f-62e50e4da6c9',
      'Consent': 'consent'
    };

    const fields = {};
    Object.keys(payload || {}).forEach(k => {
      let v = payload[k];
      if (v === true || v === 'on') v = 'Yes';
      if (v === false) v = 'No';
      if (v === null || typeof v === 'undefined') v = '';
      const key = mapping[k] || k;
      fields[key] = String(v);
    });
    // Ensure consent present
    if (!Object.keys(fields).some(k => k === mapping['Consent'] || k.toLowerCase() === 'consent')) fields[mapping['Consent']] = 'No';
    // Log payload for troubleshooting (temporary)
    try{ ensureLogDir(); fs.appendFileSync(path.join(__dirname,'logs','forward.log'), JSON.stringify({time:new Date().toISOString(), type:'register', fields}) + '\n'); }catch(e){}
    try {
      const out = await forwardToTally('/r/3lQ8DB', fields);
      res.writeHead(out.status || 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: String(e) }));
    }
    return;
  }

  if (req.method === 'POST' && url === '/api/contact') {
    const payload = await parseBody(req);
    const errors = {};
    function isEmail(v){ return typeof v === 'string' && /\S+@\S+\.\S+/.test(v); }
    if (!payload['Full Name'] || !String(payload['Full Name']).trim()) errors['Full Name'] = 'Full Name is required';
    if (!payload['Email'] || !isEmail(payload['Email'])) errors['Email'] = 'A valid Email is required';
    if (!payload['Message'] || !String(payload['Message']).trim()) errors['Message'] = 'Message is required';
    if (Object.keys(errors).length){ res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, errors })); return; }

    const mapping = {
      'Full Name': '32292a68-40b9-4d11-bf1c-489b5a9acaca',
      'Email': '3edc1df1-c3af-4ad8-a19b-5a3cdce77f33',
      'Phone': '9067cc7e-ae58-4672-a5fc-27e8e0e560bd',
      'Message': 'a9c2f5f3-854b-4cb6-b243-e880eb94bf21',
      'Notes': 'a9c2f5f3-854b-4cb6-b243-e880eb94bf21'
    };
    const fields = {};
    Object.keys(payload || {}).forEach(k => {
      let v = payload[k];
      if (v === true || v === 'on') v = 'Yes';
      if (v === false) v = 'No';
      if (v === null || typeof v === 'undefined') v = '';
      const key = mapping[k] || k;
      fields[key] = String(v);
    });
    try{ ensureLogDir(); fs.appendFileSync(path.join(__dirname,'logs','forward.log'), JSON.stringify({time:new Date().toISOString(), type:'contact', fields}) + '\n'); }catch(e){}
    try {
      const out = await forwardToTally('/r/wg2X6N', fields);
      res.writeHead(out.status || 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: String(e) }));
    }
    return;
  }

  // Static files
  let reqPath = url === '/' ? '/index.html' : url;
  const filePath = path.join(__dirname, reqPath);
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = mime[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, () => console.log(`Server running on http://localhost:${port}`));
