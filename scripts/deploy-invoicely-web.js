const fs = require('fs');
const path = require('path');

const srcPath = path.join(__dirname, '..', 'invoice-generator-2.html');
const destPath = path.join(__dirname, '..', 'public', 'apps', 'invoicely', 'index.html');

let content = fs.readFileSync(srcPath, 'utf8');

// Add Back to Store button in sidebar
content = content.replace(
  '<aside class="sidebar" id="sidebar">\n  <div class="brand"><span class="brand-mark">◆</span><span class="brand-name">Invoicely</span></div>',
  '<aside class="sidebar" id="sidebar">\n  <div class="brand"><a href="../../#/store/invoicely" style="text-decoration:none; display:flex; align-items:center; gap:8px; color:inherit;"><span class="brand-mark">◆</span><span class="brand-name">Invoicely</span></a></div>\n  <a href="../../#/store/invoicely" class="nav-item" style="text-decoration:none; margin-bottom:8px; color:var(--primary); background:var(--primary-light);"><i data-lucide="arrow-left"></i><span class="tab-label">← Back to Store</span></a>'
);

// Add Back to Store button in mobile topbar
content = content.replace(
  '<header class="mobile-topbar">\n  <button class="hamburger" id="hamburgerBtn" aria-label="Open menu"><i data-lucide="menu"></i></button>\n  <div class="brand" style="padding:0"><span class="brand-mark">◆</span><span class="brand-name">Invoicely</span></div>\n</header>',
  '<header class="mobile-topbar">\n  <button class="hamburger" id="hamburgerBtn" aria-label="Open menu"><i data-lucide="menu"></i></button>\n  <div class="brand" style="padding:0"><span class="brand-mark">◆</span><span class="brand-name">Invoicely</span></div>\n  <a href="../../#/store/invoicely" style="margin-left:auto; font-size:12.5px; font-weight:700; text-decoration:none; color:var(--primary); display:flex; align-items:center; gap:4px;"><i data-lucide="arrow-left" style="width:14px; height:14px;"></i><span>Store</span></a>\n</header>'
);

// Add WebSocket presence hook right before </body>
const wsHook = `
<script>
(function(){
  try {
    var wsUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";
    var ws = new WebSocket(wsUrl);
    ws.onopen = function() { console.log("[Invoicely] Connected to Vyoma WebSocket"); };
  } catch(e){}
})();
</script>
`;

content = content.replace('</body>', wsHook + '</body>');

fs.writeFileSync(destPath, content, 'utf8');
console.log('✅ Successfully copied and deployed invoice-generator-2.html to public/apps/invoicely/index.html!');
console.log('File size:', fs.statSync(destPath).size, 'bytes');
