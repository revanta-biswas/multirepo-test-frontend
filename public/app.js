'use strict';
// Calls POST /invoices on the backend and shows the created invoice.
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    customerId: document.getElementById('customer').value,
    lines: [{
      description: document.getElementById('desc').value,
      qty: Number(document.getElementById('qty').value),
      price: Number(document.getElementById('price').value),
    }],
  };
  const res = await fetch(window.API_URL + '/invoices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  document.getElementById('out').textContent = res.status + '\n' + JSON.stringify(await res.json(), null, 2);
});
