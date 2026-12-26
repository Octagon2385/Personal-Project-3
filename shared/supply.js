// Corvane Coffee Machines: one made-up data set that all three pages share.
// Every company, person and place here is invented.
// Days count from today, so 0 is Monday 11 October 2027 and 11 is Friday 22 October.
(() => {
  'use strict';

  const now = new Date(2027, 9, 11, 8, 15); // Monday 11 October 2027, 08:15 local time
  const table = (keys, rows) => rows.map((row) => Object.fromEntries(row.map((value, i) => [keys[i], value])));

  // ---------- Master data ----------
  // x and y place things on an invented map, 100 wide and 70 high, with y pointing down.

  const plants = table(['id', 'name', 'role', 'x', 'y'], [
    ['1010', 'Aldermoor', 'Factory and main warehouse', 46, 34],
    ['1020', 'Castelmar', 'Southern warehouse', 62, 58],
    ['1030', 'Brindle Quay', 'Northern warehouse', 30, 13],
  ]);

  // type: FERT is made by Corvane, HAWA is bought to sell on, ERSA is a spare part.
  // price is the net sales price, cost the standard price, both in EUR per piece.
  const materials = table(['id', 'name', 'type', 'group', 'price', 'cost', 'kg'], [
    ['CM-300', 'Duetta 3 espresso machine', 'FERT', 'Machines', 8200, 4110, 89],
    ['CM-200', 'Duetta 2 espresso machine', 'FERT', 'Machines', 6450, 3180, 68],
    ['CM-100', 'Solista espresso machine', 'FERT', 'Machines', 3900, 1870, 41],
    ['CM-050', 'Bricco filter brewer', 'FERT', 'Machines', 1480, 690, 22],
    ['GR-064', 'K64 grinder', 'HAWA', 'Grinders', 689, 398, 13],
    ['GR-083', 'K83 grinder', 'HAWA', 'Grinders', 1190, 702, 19],
    ['WF-010', 'Water filter kit', 'HAWA', 'Accessories', 84, 31, 2],
    ['BK-012', 'Barista kit', 'HAWA', 'Accessories', 145, 58, 3],
    ['MP-020', 'Milk pitcher set', 'HAWA', 'Accessories', 38, 14, 1],
    ['CL-005', 'Cleaning powder, box of 12', 'HAWA', 'Accessories', 29, 9, 6],
    ['SP-BLR', 'Boiler, 11 litres', 'ERSA', 'Spare parts', 610, 330, 12],
    ['SP-GRP', 'Group head', 'ERSA', 'Spare parts', 420, 215, 5],
    ['SP-PMP', 'Rotary pump', 'ERSA', 'Spare parts', 160, 88, 4],
    ['SP-GSK', 'Gasket set', 'ERSA', 'Spare parts', 12, 3.1, 0.2],
  ]);

  // limit is the credit limit in EUR.
  const customers = table(['id', 'name', 'city', 'x', 'y', 'limit', 'terms', 'contact'], [
    ['10100001', 'Larkspur Hotels', 'Vennmouth', 88, 24, 600000, '30 days net', 'Imre Sandoval'],
    ['10100002', 'Café Tramonto', 'Castelmar', 66, 63, 40000, '14 days net', 'Lucia Ferro'],
    ['10100003', 'Northgate Bakeries', 'Aldermoor', 41, 39, 90000, '30 days net', 'Tom Askew'],
    ['10100004', 'Ferrant & Sons Catering', 'Quill', 74, 47, 120000, '30 days net', 'Odile Ferrant'],
    ['10100005', 'University of Ostrey', 'Ostrey', 57, 18, 100000, '45 days net', 'Ravi Menon'],
    ['10100006', 'Blue Heron Coffee Bars', 'Brindle Quay', 24, 9, 110000, '30 days net', 'Wren Halloran'],
    ['10100007', 'Saltmarsh Railways', 'Dunholt', 70, 33, 180000, '60 days net', 'Piet Okafor'],
    ['10100008', 'Hask Office Supply', 'Tarn', 34, 52, 80000, '30 days net', 'Greta Hask'],
  ]);

  // How to reach a customer, and what the driver has to know. Addresses and numbers are invented.
  const reach = Object.fromEntries(table(['id', 'street', 'phone', 'mail', 'dock'], [
    ['10100001', 'Harbour Parade 4', '+00 555 0101', 'purchasing@larkspur.example', 'Central store, gate 3. Deliveries from 7:00 to 14:00 only. The machines go to 21 hotels from here, so keep the pallets in the order of the packing list.'],
    ['10100002', 'Via dei Forni 12', '+00 555 0102', 'lucia@tramonto.example', 'Narrow street, no trucks above 7.5 tonnes. Ring the bell at the side door.'],
    ['10100003', 'Millrace Road 88', '+00 555 0103', 'stores@northgate.example', 'Bakery yard. Please come after 10:00, when the bread vans have left.'],
    ['10100004', 'Quill Market 3', '+00 555 0104', 'orders@ferrant.example', 'Unloading bay behind the market hall. A forklift is on site.'],
    ['10100005', 'Faculty Square 1', '+00 555 0105', 'facilities@ostrey.example', 'Report to the porter first. The lift carries 400 kg.'],
    ['10100006', 'Quayside 27', '+00 555 0106', 'wren@blueheron.example', 'Deliver to the roastery, not to the bars.'],
    ['10100007', 'Station Approach 2', '+00 555 0107', 'supply@saltmarsh.example', 'Goods yard, platform 9. A security pass is needed, so call one hour ahead.'],
    ['10100008', 'Tannery Lane 15', '+00 555 0108', 'greta@hask.example', 'Ground floor warehouse. Everything goes on the left-hand racks.'],
  ]).map((entry) => [entry.id, entry]));

  // rating is the share of purchase orders delivered on time in the last year, in percent.
  const suppliers = table(['id', 'name', 'city', 'x', 'y', 'supplies', 'rating'], [
    ['20300001', 'Kessel Mahlwerke', 'Kesselbrunn', 8, 40, 'Grinders', 81],
    ['20300002', 'Sorano Macine', 'Valdoro', 38, 66, 'Grinders', 94],
    ['20300003', 'Dray Catering Supply', 'Quill', 78, 51, 'Dealer, ships from stock', 97],
    ['20300004', 'Oriel Pumps', 'Wexcombe', 12, 22, 'Pumps', 90],
    ['20300005', 'Marrable Seals', 'Ostrey', 61, 14, 'Gaskets and seals', 88],
    ['20300006', 'Clearwell Filters', 'Tarn', 29, 57, 'Water filters', 92],
    ['20300007', 'Hobb Boilerworks', 'Dunholt', 75, 29, 'Boilers and group heads', 86],
    ['20300008', 'Minim Barware', 'Lowmere', 15, 55, 'Barista tools and cleaning', 95],
  ]);

  // material: { plant: [on hand, reorder point] }. On hand is unrestricted stock, in pieces.
  const stock = {
    'CM-300': { 1010: [14, 6], 1020: [5, 2], 1030: [4, 2] },
    'CM-200': { 1010: [96, 30], 1020: [11, 6], 1030: [9, 4] },
    'CM-100': { 1010: [38, 12], 1020: [8, 4], 1030: [7, 4] },
    'CM-050': { 1010: [44, 15], 1020: [21, 8], 1030: [12, 6] },
    'GR-064': { 1010: [42, 40], 1020: [30, 10], 1030: [12, 8] },
    'GR-083': { 1010: [19, 10], 1020: [12, 4], 1030: [8, 4] },
    'WF-010': { 1010: [640, 200], 1020: [180, 60], 1030: [95, 60] },
    'BK-012': { 1010: [88, 30], 1020: [34, 15], 1030: [41, 15] },
    'MP-020': { 1010: [150, 50], 1020: [62, 25], 1030: [70, 25] },
    'CL-005': { 1010: [310, 120], 1020: [90, 40], 1030: [85, 40] },
    'SP-BLR': { 1010: [16, 8], 1020: [3, 2], 1030: [2, 2] },
    'SP-GRP': { 1010: [27, 12], 1020: [6, 4], 1030: [5, 4] },
    'SP-PMP': { 1010: [22, 25], 1020: [9, 5], 1030: [6, 5] },
    'SP-GSK': { 1010: [420, 150], 1020: [110, 40], 1030: [75, 40] },
  };

  // ---------- Sales (SD) ----------

  // Stages in order. Open and Picking still need stock. Paid no longer uses up credit.
  const stages = ['Open', 'Picking', 'Shipped', 'Billed', 'Paid'];

  const lines = (text) => text.split(', ').map((part, i) => {
    const [material, qty, price] = part.split(' ');
    const item = { item: (i + 1) * 10, material, qty: Number(qty) };
    if (price) item.price = Number(price);
    return item;
  });

  // together: the customer accepts one complete delivery only.
  const orders = table(['id', 'customer', 'plant', 'created', 'requested', 'stage', 'reference', 'items', 'together'], [
    ['1000461', '10100003', '1010', -40, -31, 'Paid', 'NB-2207', lines('CM-100 4, GR-064 4'), false],
    ['1000462', '10100006', '1030', -38, -28, 'Paid', 'BH 0091', lines('CM-200 6, GR-083 6, WF-010 12'), false],
    ['1000463', '10100008', '1010', -35, -27, 'Paid', 'HASK-5510', lines('CM-050 12, CL-005 40'), false],
    ['1000464', '10100007', '1010', -33, -20, 'Paid', 'SR/27/118', lines('CM-200 9, WF-010 18'), true],
    ['1000465', '10100002', '1020', -31, -21, 'Billed', 'Tramonto 3', lines('CM-300 2, GR-083 3, BK-012 4'), false],
    ['1000466', '10100004', '1010', -28, -17, 'Billed', 'F-8841', lines('CM-050 20, MP-020 30'), false],
    ['1000467', '10100005', '1010', -26, -13, 'Billed', 'UO-FAC-77', lines('CM-200 5, GR-064 5'), false],
    ['1000468', '10100001', '1010', -24, -10, 'Billed', 'LH-30192', lines('CM-100 10, SP-GSK 40'), false],
    ['1000469', '10100003', '1010', -20, -7, 'Billed', 'NB-2231', lines('WF-010 60, CL-005 48'), false],
    ['1000470', '10100006', '1030', -18, -6, 'Billed', 'BH 0097', lines('CM-100 3, GR-064 3'), false],
    ['1000471', '10100008', '1010', -14, -3, 'Shipped', 'HASK-5562', lines('CM-050 15, WF-010 30'), false],
    ['1000472', '10100007', '1010', -13, 0, 'Shipped', 'SR/27/131', lines('CM-200 4, WF-010 8'), true],
    ['1000473', '10100005', '1010', -12, 1, 'Shipped', 'UO-FAC-81', lines('SP-PMP 6, SP-GRP 4, SP-GSK 24'), false],
    ['1000474', '10100004', '1020', -11, 2, 'Picking', 'F-8902', lines('CM-300 3, GR-083 3'), false],
    ['1000475', '10100006', '1030', -10, 3, 'Picking', 'BH 0102', lines('CM-200 4, GR-064 3, BK-012 4'), false],
    ['1000476', '10100002', '1020', -7, 4, 'Open', 'Tramonto 4', lines('CM-200 3, GR-064 3'), false],
    ['1000477', '10100003', '1010', -7, 4, 'Picking', 'NB-2250', lines('CM-100 6, GR-064 6'), false],
    ['1000478', '10100007', '1010', -6, 8, 'Open', 'SR/27/140', lines('CM-200 12, GR-064 12'), true],
    ['1000479', '10100004', '1020', -5, 9, 'Open', 'F-8917', lines('CM-050 10, GR-064 3, MP-020 12'), false],
    ['1000480', '10100005', '1010', -4, 10, 'Open', 'UO-FAC-88', lines('CM-100 6, GR-064 6'), false],
    ['1000481', '10100008', '1010', -4, 11, 'Open', 'HASK-5590', lines('CL-005 60, WF-010 40'), false],
    ['1000482', '10100001', '1010', -3, 11, 'Open', 'LH-30247', lines('CM-200 60, GR-064 60, WF-010 120'), true],
    ['1000483', '10100006', '1030', -3, 14, 'Open', 'BH 0108', lines('BK-012 12, MP-020 24, CL-005 20'), false],
    ['1000484', '10100003', '1010', 0, 15, 'Open', 'NB-2266', lines('WF-010 80, SP-GSK 30'), false],
  ]);

  // Pieces already taken from the shelf for deliveries that are being picked, by order item.
  const picks = { 1000474: { 10: 3, 20: 1 }, 1000477: { 10: 6 } };

  const find = (list) => (id) => list.find((entry) => entry.id === String(id));
  const plant = find(plants);
  const material = find(materials);
  const customer = find(customers);
  const supplier = find(suppliers);
  const order = find(orders);

  orders.forEach((entry, i) => {
    entry.items.forEach((item) => { item.price = material(item.material).price; });
    entry.net = entry.items.reduce((sum, item) => sum + item.qty * item.price, 0);
    const step = stages.indexOf(entry.stage);
    entry.delivery = step >= 1 ? String(80002061 + i) : null;
    entry.invoice = step >= 3 ? String(90001480 + i) : null;
  });

  // ---------- Purchasing (MM) ----------

  const APPROVAL = 25000; // EUR. A purchase order above this needs a manager's approval.

  // due is the date Corvane asked for, confirmed the date the supplier promised.
  // received is the share that has arrived, per line, in pieces.
  const purchases = table(['id', 'supplier', 'plant', 'created', 'due', 'confirmed', 'status', 'items', 'received'], [
    ['4500017688', '20300008', '1010', -34, -20, -20, 'Received', lines('BK-012 60 58, CL-005 200 9'), [60, 200]],
    ['4500017690', '20300004', '1010', -32, -18, -17, 'Received', lines('SP-PMP 40 88'), [40]],
    ['4500017693', '20300005', '1010', -27, -13, -13, 'Received', lines('SP-GSK 300 3.1'), [300]],
    ['4500017695', '20300006', '1010', -25, -11, -11, 'Partly received', lines('WF-010 400 31'), [360]],
    ['4500017698', '20300007', '1010', -21, -5, -4, 'Received', lines('SP-BLR 10 330, SP-GRP 20 215'), [10, 20]],
    ['4500017699', '20300001', '1020', -20, -6, -4, 'Received', lines('GR-064 20 398, GR-083 6 702'), [20, 6]],
    ['4500017702', '20300001', '1010', -18, 3, 22, 'Confirmed', lines('GR-064 45 398'), [0]],
    ['4500017705', '20300008', '1030', -12, 2, 2, 'Confirmed', lines('MP-020 60 14, BK-012 20 58'), [0, 0]],
    ['4500017706', '20300006', '1030', -11, 4, 4, 'Confirmed', lines('WF-010 100 31'), [0]],
    ['4500017709', '20300004', '1010', -5, 9, 10, 'Confirmed', lines('SP-PMP 50 88'), [0]],
    ['4500017711', '20300005', '1020', -4, 10, null, 'Sent', lines('SP-GSK 150 3.1'), [0]],
    ['4500017712', '20300007', '1010', -3, 18, null, 'Awaiting approval', lines('SP-BLR 60 330, SP-GRP 40 215'), [0, 0]],
  ]);
  const purchase = find(purchases);
  purchases.forEach((entry) => {
    entry.net = entry.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  });

  // Purchase requisitions that no one has turned into a purchase order yet.
  const requisitions = table(['id', 'material', 'plant', 'qty', 'needed', 'reason', 'requester'], [
    ['10004418', 'GR-064', '1010', 42, 7, 'Shortage on sales order 1000482', 'Planning run'],
    ['10004419', 'GR-083', '1010', 12, 21, 'Forecast', 'Maud Ellery'],
    ['10004420', 'WF-010', '1010', 200, 25, 'Forecast', 'Planning run'],
    ['10004421', 'CL-005', '1020', 80, 18, 'Forecast', 'Planning run'],
  ]);

  // What suppliers have billed. A line is [quantity, price], in the order of the purchase order.
  const bills = table(['id', 'purchase', 'date', 'due', 'lines'], [
    ['5105600921', '4500017688', -18, 12, [[60, 58], [200, 9]]],
    ['5105600924', '4500017690', -14, 16, [[40, 92.5]]],
    ['5105600926', '4500017693', -11, 19, [[300, 3.1]]],
    ['5105600929', '4500017695', -7, 23, [[400, 31]]],
    ['5105600931', '4500017698', -3, 27, [[10, 330], [20, 215]]],
    ['5105600932', '4500017699', -3, 27, [[20, 398], [6, 702]]],
  ]);
  bills.forEach((entry) => { entry.net = entry.lines.reduce((sum, [qty, price]) => sum + qty * price, 0); });

  // Three-way match: what was ordered, what arrived and what was billed.
  function match(id) {
    const bill = find(bills)(id);
    const po = purchase(bill.purchase);
    const rows = po.items.map((item, i) => {
      const [billed, price] = bill.lines[i];
      return {
        material: item.material, ordered: item.qty, received: po.received[i], billed,
        orderPrice: item.price, billPrice: price,
        qtyOver: Math.max(0, billed - po.received[i]),
        priceOver: Math.max(0, price - item.price),
      };
    });
    const over = rows.reduce((sum, row) => sum + row.billed * row.billPrice - Math.min(row.billed, row.received) * Math.min(row.billPrice, row.orderPrice), 0);
    return { rows, over, ok: over === 0 };
  }

  // ---------- Stock and dates ----------

  const at = (day) => new Date(2027, 9, 11 + day);
  const isWorkday = (day) => ((day % 7) + 7) % 7 < 5;
  function addWorkdays(day, count) {
    let result = day;
    for (let left = count; left > 0;) {
      result += 1;
      if (isWorkday(result)) left -= 1;
    }
    return result;
  }
  function workdaysBetween(from, to) {
    let count = 0;
    for (let day = from + 1; day <= to; day += 1) if (isWorkday(day)) count += 1;
    return count;
  }

  const needsStock = (entry) => entry.stage === 'Open' || entry.stage === 'Picking';
  const onHand = (materialId, plantId) => stock[materialId][plantId][0];
  const reorderPoint = (materialId, plantId) => stock[materialId][plantId][1];

  // Stock is promised first come, first served, so an order only competes with older ones.
  // Without an order id this is what all open orders together have taken.
  function promised(materialId, plantId, beforeOrder = '9999999') {
    return orders
      .filter((entry) => entry.plant === plantId && needsStock(entry) && entry.id < beforeOrder)
      .flatMap((entry) => entry.items)
      .filter((item) => item.material === materialId)
      .reduce((sum, item) => sum + item.qty, 0);
  }

  // What each line of an order can have from stock today.
  function availability(orderId) {
    const entry = order(orderId);
    return entry.items.map((item) => {
      if (!needsStock(entry)) return { ...item, free: null, confirmed: item.qty, short: 0 };
      const free = Math.max(0, onHand(item.material, entry.plant) - promised(item.material, entry.plant, entry.id));
      const confirmed = Math.min(item.qty, free);
      return { ...item, free, confirmed, short: item.qty - confirmed };
    });
  }

  // Credit used is every order that has not been paid.
  function credit(customerId) {
    const { limit } = customer(customerId);
    const used = orders
      .filter((entry) => entry.customer === customerId && entry.stage !== 'Paid')
      .reduce((sum, entry) => sum + entry.net, 0);
    return { limit, used, over: Math.max(0, used - limit) };
  }

  // ---------- The story: the shortage on sales order 1000482 ----------

  const RECEIVE = 1; // working days to check goods in
  const PACK = 1; // working days to pick and pack
  const TRANSIT = 2; // working days from Aldermoor to Vennmouth
  const LATE_FEE = 2500; // EUR per working day, from Larkspur's contract

  // Ways to get K64 grinders to Aldermoor. arrives is the day they reach the dock.
  // extra is the cost per piece on top of the standard price, in EUR.
  const sources = [
    { id: 'wait', kind: 'purchase', name: 'Wait for purchase order 4500017702', from: '20300001', max: 45, min: 0, arrives: 22, extra: 0 },
    { id: '1020', kind: 'transfer', name: 'Transfer from Castelmar', from: '1020', max: onHand('GR-064', '1020') - promised('GR-064', '1020'), min: 0, arrives: addWorkdays(0, 3), extra: 18 },
    { id: '1030', kind: 'transfer', name: 'Transfer from Brindle Quay', from: '1030', max: onHand('GR-064', '1030') - promised('GR-064', '1030'), min: 0, arrives: addWorkdays(0, 2), extra: 14 },
    { id: 'kessel', kind: 'purchase', name: 'Kessel Mahlwerke, by air', from: '20300001', max: 60, min: 0, arrives: addWorkdays(0, 5), extra: 64 },
    { id: 'sorano', kind: 'purchase', name: 'Sorano Macine', from: '20300002', max: 80, min: 10, arrives: addWorkdays(0, 6), extra: 38 },
    { id: 'dray', kind: 'purchase', name: 'Dray Catering Supply', from: '20300003', max: 15, min: 0, arrives: addWorkdays(0, 2), extra: 91 },
  ];

  const story = {
    order: '1000482', material: 'GR-064', plant: '1010', purchase: '4500017702', requisition: '10004418',
    short: availability('1000482')[1].short,
  };

  // The result of covering the shortage with picks such as { 1020: 24, kessel: 18 }.
  // delivery is the day the whole order reaches the customer, or null while grinders are missing.
  function plan(picks = {}) {
    const used = sources.filter((source) => picks[source.id] > 0).map((source) => ({ ...source, qty: picks[source.id] }));
    const covered = used.reduce((sum, source) => sum + source.qty, 0);
    const missing = Math.max(0, story.short - covered);
    const problems = [];
    used.forEach((source) => {
      if (source.qty > source.max) problems.push({ source: source.id, text: `${source.name}: only ${source.max} available` });
      if (source.qty < source.min) problems.push({ source: source.id, text: `${source.name}: the minimum order is ${source.min}` });
    });
    const complete = missing === 0 && problems.length === 0;
    const lastArrival = used.length ? Math.max(...used.map((source) => source.arrives)) : null;
    const delivery = complete ? addWorkdays(lastArrival, RECEIVE + PACK + TRANSIT) : null;
    const { requested } = order(story.order);
    const daysLate = complete ? workdaysBetween(requested, delivery) : null;
    const extraCost = used.reduce((sum, source) => sum + source.qty * source.extra, 0);
    const lateFee = complete ? daysLate * LATE_FEE : 0;
    return {
      used, covered, missing, spare: Math.max(0, covered - story.short), problems, complete, lastArrival,
      delivery, daysLate, onTime: complete && daysLate === 0, extraCost, lateFee, total: extraCost + lateFee,
    };
  }

  // Everything that needs a person today.
  function issues() {
    const found = [];
    orders.filter(needsStock).forEach((entry) => {
      availability(entry.id).filter((item) => item.short).forEach((item) => {
        found.push({ type: 'short', area: 'SD', doc: entry.id, material: item.material, qty: item.short, text: `${item.short} of ${item.qty} ${material(item.material).name}s missing` });
      });
      const { over } = credit(entry.customer);
      if (entry.stage === 'Open' && over) found.push({ type: 'credit', area: 'SD', doc: entry.id, amount: over, text: `${customer(entry.customer).name} is ${money(over)} over its credit limit` });
    });
    purchases.forEach((entry) => {
      const late = entry.confirmed === null ? 0 : workdaysBetween(entry.due, entry.confirmed);
      if (entry.status === 'Confirmed' && late > 1) found.push({ type: 'late', area: 'MM', doc: entry.id, days: late, text: `${supplier(entry.supplier).name} will deliver ${late} working days late` });
      if (entry.status === 'Awaiting approval') found.push({ type: 'approval', area: 'MM', doc: entry.id, amount: entry.net, text: `${money(entry.net)} needs approval` });
    });
    bills.forEach((entry) => {
      const { over } = match(entry.id);
      if (over) found.push({ type: 'match', area: 'MM', doc: entry.id, amount: over, text: `${supplier(purchase(entry.purchase).supplier).name} billed ${money(over)} too much` });
    });
    return found;
  }

  // The documents behind a sales order, oldest first. done is false for steps still to come.
  function flow(orderId) {
    const entry = order(orderId);
    const step = stages.indexOf(entry.stage);
    const steps = [
      { type: 'Sales order', id: entry.id, area: 'SD', done: true },
      { type: 'Outbound delivery', id: entry.delivery, area: 'SD', done: step >= 1 },
      { type: 'Goods issue', id: step >= 2 ? String(4900031200 + Number(entry.id) % 1000) : null, area: 'MM', done: step >= 2 },
      { type: 'Invoice', id: entry.invoice, area: 'SD', done: step >= 3 },
      { type: 'Payment', id: step >= 4 ? String(1400002300 + Number(entry.id) % 1000) : null, area: 'FI', done: step >= 4 },
    ];
    if (entry.id === story.order) {
      steps.splice(1, 0,
        { type: 'Purchase requisition', id: story.requisition, area: 'MM', done: true },
        { type: 'Purchase order', id: story.purchase, area: 'MM', done: true },
        { type: 'Goods receipt', id: null, area: 'MM', done: false });
    }
    return steps;
  }

  // ---------- Formatting ----------

  const money = (value) => `€${value.toLocaleString('en-GB', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const number = (value) => value.toLocaleString('en-GB');
  // date(11) is "Fri 22 Oct", date(11, true) is "Friday 22 October 2027".
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function date(day, long = false) {
    const value = at(day);
    const week = WEEK[value.getDay()];
    const month = MONTHS[value.getMonth()];
    return long ? `${week} ${value.getDate()} ${month} ${value.getFullYear()}` : `${week.slice(0, 3)} ${value.getDate()} ${month.slice(0, 3)}`;
  }

  const SUPPLY = {
    name: 'Corvane Coffee Machines', now, plants, materials, customers, suppliers, reach, stock, stages, orders, picks,
    purchases, requisitions, bills, sources, story, APPROVAL, LATE_FEE, RECEIVE, PACK, TRANSIT,
    plant, material, customer, supplier, order, purchase, bill: find(bills),
    onHand, reorderPoint, promised, availability, credit, match, plan, issues, flow,
    at, isWorkday, addWorkdays, workdaysBetween, money, number, date,
  };
  if (typeof window !== 'undefined') window.SUPPLY = SUPPLY;
  if (typeof module !== 'undefined') module.exports = SUPPLY;
})();
