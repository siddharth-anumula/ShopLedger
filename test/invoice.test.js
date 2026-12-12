'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const tax = require('../lib/tax');
const config = require('../config');
const reports = require('../lib/reports');

// Reconstructed from the checked-in sample orders, data/db.json:214-451.
// Test fixtures are in memory; these tests never read or write the JSON store.
const samples = [
  {
    id: 1001,
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
      { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
    ], coupon: '', subtotal: 610, discount: 0, tax: 66.9, total: 676.9,
    expectedInvoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9 }
  },
  {
    id: 1002,
    items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
    ], coupon: 'SAVE10', subtotal: 1020, discount: 102, tax: 45.9, total: 963.9,
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  },
  {
    id: 1004,
    items: [
      { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
    ], coupon: 'SAVE10', subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5,
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    id: 1007,
    items: [
      { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 2 },
      { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
    ], coupon: '', subtotal: 1280, discount: 0, tax: 127, total: 1407,
    expectedInvoice: { subtotal: 1280, discount: 0, tax: 127, cgst: 63.5, sgst: 63.5, total: 1407 }
  },
  {
    id: 1008,
    items: [
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
    ], coupon: '', subtotal: 500, discount: 0, tax: 90, total: 590,
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  }
];

// Remaining checked-in active orders reconstructed in memory for full report coverage.
const otherSamples = [
  {
    id: 1003,
    items: [
      { id: 7, sku: 'DRY-002', name: 'Pasteurized Table Butter 500g', hsn: '0405', price: 260, qty: 1 },
      { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 }
    ], coupon: 'FLAT50', subtotal: 400, discount: 50, tax: 49.35, total: 399.35, status: 'completed'
  },
  {
    id: 1005,
    items: [
      { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
      { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
    ], coupon: 'FLAT50', subtotal: 1000, discount: 50, tax: 91.96, total: 1041.96, status: 'completed'
  },
  {
    id: 1006,
    items: [
      { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 2 },
      { id: 9, sku: 'BEV-002', name: 'Filter Coffee Decoction Blend 500g', hsn: '0901', price: 310, qty: 1 }
    ], coupon: 'WELCOME', subtotal: 1210, discount: 60.5, tax: 155.61, total: 1305.11, status: 'completed'
  }
];

function figures(order) {
  const result = invoice.computeInvoiceFigures(order);
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

test('invoice uses the HSN slab used by checkout', () => {
  const order = { items: [{ hsn: '0713', price: 100, qty: 1 }], coupon: '' };
  assert.equal(tax.getRateForItem(order.items[0]), 0.05);
  const result = invoice.computeInvoiceFigures(order);
  assert.equal(result.rows[0].gstPercent, 5);
  assert.equal(result.rows[0].lineTax, pricing.computeTotals(order.items, '').lines[0].tax);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 0, tax: 5, cgst: 2.5, sgst: 2.5, total: 105 });
});

test('invoice percentage coupon is calculated from subtotal, then GST uses discounted taxable value', () => {
  const order = { items: [{ hsn: '0902', price: 100, qty: 1 }], coupon: 'WELCOME' };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const result = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.discount, 5);
  assert.equal(checkout.lines[0].taxable, 95);
  assert.equal(checkout.tax, 17.1);
  assert.equal(result.rows[0].lineTax, 17.1);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 5, tax: 17.1, cgst: 8.55, sgst: 8.55, total: 112.1 });
});

test('invoice percentage coupon honors maximum discount cap', () => {
  const order = { items: [{ hsn: '0902', price: 3000, qty: 1 }], coupon: 'SAVE10' };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  assert.equal(checkout.discount, 150);
  assert.deepEqual(figures(order), { subtotal: 3000, discount: 150, tax: 513, cgst: 256.5, sgst: 256.5, total: 3363 });
});

test('invoice does not apply coupon below its configured minimum subtotal', () => {
  const order = { items: [{ hsn: '0902', price: 100, qty: 1 }], coupon: 'SAVE10' };
  assert.equal(pricing.computeTotals(order.items, order.coupon).discount, 0);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 0, tax: 18, cgst: 9, sgst: 9, total: 118 });
});

test('invoice preserves mixed GST rates and splits checkout GST consistently', () => {
  const order = {
    items: [
      { hsn: '1006', price: 1000, qty: 1 },
      { hsn: '0405', price: 1000, qty: 1 }
    ], coupon: ''
  };
  const checkout = pricing.computeTotals(order.items, '');
  assert.deepEqual(checkout.lines.map((line) => line.gstPercent), [5, 12]);
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(result.rows.map((line) => line.gstPercent), [5, 12]);
  assert.deepEqual(result.rows.map((line) => line.lineTax), checkout.lines.map((line) => line.tax));
  assert.deepEqual(figures(order), { subtotal: 2000, discount: 0, tax: 170, cgst: 85, sgst: 85, total: 2170 });
});

test('invoice rounds aggregate GST, then splits CGST and SGST with rounding remainder', () => {
  const order = { items: [{ hsn: '0902', price: 0.05, qty: 1 }], coupon: '' };
  const checkout = pricing.computeTotals(order.items, '');
  assert.deepEqual(figures(order), {
    subtotal: checkout.subtotal, discount: 0, tax: checkout.tax,
    cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total
  });
});

test('invoice GST rounding agrees with checkout line rounding, while each line display remains rounded to cents', () => {
  const order = {
    items: [{ hsn: '0902', price: 0.03, qty: 1 }, { hsn: '0902', price: 0.03, qty: 1 }],
    coupon: ''
  };
  const result = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, '');
  assert.equal(checkout.tax, 0.02);
  assert.equal(result.tax, checkout.tax);
  assert.deepEqual(result.rows.map((row) => row.lineTax), [0.01, 0.01]);
  assert.equal(result.cgst + result.sgst, checkout.tax);
});

for (const sample of samples) {
  test(`sample order #${sample.id}: checkout stored totals vs existing invoice calculation`, () => {
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    const actualInvoice = figures(sample);
    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      { subtotal: sample.subtotal, discount: sample.discount, tax: sample.tax, total: sample.total },
      'reconstructed checkout calculation should agree with stored sample order figures'
    );
    assert.deepEqual(actualInvoice, sample.expectedInvoice);
    if (sample.id === 1008) {
      assert.match(invoice.render(sample), /Invoice Total<\/td><td class="r">₹590\.00/);
    }
  });
}

test('reconciliation detects deliberately inconsistent stored GST and total', () => {
  const corrupted = Object.assign({}, samples.find((sample) => sample.id === 1008), {
    tax: 91,
    total: 591
  });
  const result = reports.getGstReconciliation({ orders: [corrupted] });
  assert.equal(result.rows[0].matched, false);
  assert.equal(result.mismatchCount, 1);
});

test('historical billed totals are preserved and reconstructed line GST is disclosed after HSN changes', { concurrency: false }, () => {
  const order = {
    items: [{ name: 'Historical dal', hsn: '0713', price: 100, qty: 1 }],
    coupon: '', subtotal: 100, discount: 0, tax: 5, total: 105
  };
  const originalRate = config.tax.hsnSlabs['0713'];
  try {
    config.tax.hsnSlabs['0713'] = 18;
    const html = invoice.render(order);
    assert.ok(html.includes('₹5.00'), 'historical aggregate GST remains as billed');
    assert.ok(html.includes('₹105.00'), 'historical invoice total remains as billed');
    assert.ok(html.includes('18%'), 'line rate reflects the current HSN rule');
    assert.match(html, /historical per-line tax.*unavailable/i);
    assert.match(html, /reconstructed using current/i);
  } finally {
    config.tax.hsnSlabs['0713'] = originalRate;
  }
});

test('incomplete financial snapshot keeps invoice arithmetic internally consistent', () => {
  const order = {
    items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }],
    coupon: 'WELCOME', subtotal: 100, discount: 5, total: 115
  };
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 5, tax: 17.1, cgst: 8.55, sgst: 8.55, total: 112.1 });
  assert.equal(result.snapshotValid, false);
  assert.match(invoice.render(order), /stored financial snapshot.*incomplete or inconsistent.*recomputed/i);
});

test('missing stored financial values trigger one coherent calculation', () => {
  const order = {
    items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }],
    coupon: 'WELCOME', subtotal: 100, discount: 5, tax: 17.1
  };
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 5, tax: 17.1, cgst: 8.55, sgst: 8.55, total: 112.1 });
  assert.equal(result.snapshotValid, false);
  assert.match(invoice.render(order), /stored financial snapshot.*incomplete or inconsistent.*recomputed/i);
});

test('non-numeric stored GST does not combine recomputed tax with stale total', () => {
  const order = {
    items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }],
    coupon: '', subtotal: 100, discount: 0, tax: 'unknown', total: 105
  };
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 0, tax: 18, cgst: 9, sgst: 9, total: 118 });
  assert.equal(result.snapshotValid, false);
  assert.match(invoice.render(order), /stored financial snapshot.*incomplete or inconsistent.*recomputed/i);
});

test('inconsistent stored financial values are surfaced instead of printed as a coherent invoice', () => {
  const order = {
    items: [{ name: 'Dal', hsn: '0713', price: 100, qty: 1 }],
    coupon: '', subtotal: 100, discount: 0, tax: 5, total: 120
  };
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(order), { subtotal: 100, discount: 0, tax: 5, cgst: 2.5, sgst: 2.5, total: 105 });
  assert.equal(result.snapshotValid, false);
  assert.match(invoice.render(order), /stored financial snapshot.*incomplete or inconsistent.*recomputed/i);
});

test('displayed line GST amounts sum to the invoice GST aggregate', () => {
  const order = {
    items: [{ name: 'Historical dal', hsn: '0713', price: 100, qty: 1 }],
    coupon: '', subtotal: 100, discount: 0, tax: 5, total: 105
  };
  const result = invoice.computeInvoiceFigures(order);
  const lineTaxTotal = result.rows.reduce((sum, row) => sum + row.lineTax, 0);
  assert.equal(lineTaxTotal, result.tax);
});

test('rendered invoices show stored billed totals for mismatching historical samples', () => {
  const allSamples = samples.concat(otherSamples);
  for (const sample of allSamples.filter((order) => [1001, 1002, 1004, 1007].includes(order.id))) {
    const html = invoice.render(sample);
    assert.ok(html.includes('₹' + sample.tax.toFixed(2)), `order #${sample.id} should render billed GST`);
    assert.ok(html.includes('₹' + sample.total.toFixed(2)), `order #${sample.id} should render billed total`);
    assert.ok(html.includes('CGST + SGST (Total GST)'), `order #${sample.id} should render the GST row`);
    assert.ok(html.includes('Invoice Total'), `order #${sample.id} should render the invoice total row`);
    assert.match(html, /historical per-line tax.*unavailable/i);
  }
});

test('all eight valid in-memory sample orders reconcile without mismatches', () => {
  const result = reports.getGstReconciliation({ orders: samples.concat(otherSamples) });
  assert.equal(result.totalChecked, 8);
  assert.equal(result.mismatchCount, 0);
  assert.ok(result.rows.every((row) => row.matched));
});
