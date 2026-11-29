'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

function billedOrder(overrides) {
  return Object.assign({
    id: 42,
    date: '2026-11-29',
    status: 'completed',
    customer: 'Test Customer',
    paymentMode: 'cash',
    coupon: '',
    items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 10 }]
  }, overrides || {});
}

test('invoice figures match checkout HSN GST and capped coupon discount', function () {
  const order = billedOrder({
    coupon: 'SAVE10',
    items: [{ id: 2, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 20 }]
  });
  const billed = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 92.5);
  assert.equal(billed.total, 1942.5);
  assert.equal(figures.subtotal, billed.subtotal);
  assert.equal(figures.discount, billed.discount);
  assert.equal(figures.tax, billed.tax);
  assert.equal(figures.cgst, billed.cgst);
  assert.equal(figures.sgst, billed.sgst);
  assert.equal(figures.total, billed.total);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, billed.lines[0].tax);
});

test('invoice renders the same CGST and SGST amounts as checkout', function () {
  const order = billedOrder({
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    total: 105
  });
  const html = invoice.render(order);

  assert.match(html, /<td>CGST<\/td><td class="r">₹2\.50<\/td>/);
  assert.match(html, /<td>SGST<\/td><td class="r">₹2\.50<\/td>/);
  assert.doesNotMatch(html, /differs from Order Ledger recorded total/);
});

test('invoice honors an explicit zero GST rate in the same way as checkout', function () {
  const order = billedOrder({
    items: [{ id: 3, name: 'Exempt item', price: 100, qty: 1, gstRate: 0 }]
  });
  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.rows[0].gstPercent, 0);
  assert.equal(figures.tax, 0);
  assert.equal(figures.total, 100);
});
