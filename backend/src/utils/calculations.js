/**
 * Calculates dynamic wage earned by a worker for a single attendance record.
 * - present: 100% of dailyWage
 * - half_day: 50% of dailyWage
 * - absent: 0
 * - overtimeHours: paid at hourly rate (dailyWage / 8) * 1.5
 */
export function calculateAttendanceWage({ dailyWage, status, overtimeHours = 0 }) {
  const wage = Math.max(0, Number(dailyWage) || 0);
  const otHours = Math.max(0, Number(overtimeHours) || 0);

  let base = 0;
  if (status === 'present') {
    base = wage;
  } else if (status === 'half_day') {
    base = wage * 0.5;
  }

  const hourlyRate = wage / 8;
  const overtimePay = status === 'absent' ? 0 : otHours * hourlyRate * 1.5;

  return Math.round((base + overtimePay) * 100) / 100;
}

/**
 * Computes bill financial metrics (revenue, COGS, gross profit, or loss).
 */
export function calculateBillTotals(lineItems, discount = 0) {
  let subtotal = 0;
  let totalCost = 0;

  for (const item of lineItems) {
    const qty = Math.max(1, Number(item.quantity) || 0);
    const sell = Math.max(0, Number(item.unitSellingPrice) || 0);
    const buy = Math.max(0, Number(item.unitBuyingPrice) || 0);
    subtotal += qty * sell;
    totalCost += qty * buy;
  }

  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = Math.round((subtotal - safeDiscount) * 100) / 100;
  const roundedCost = Math.round(totalCost * 100) / 100;
  const net = Math.round((totalAmount - roundedCost) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(safeDiscount * 100) / 100,
    totalAmount,
    totalCost: roundedCost,
    profit: net > 0 ? net : 0,
    loss: net < 0 ? Math.abs(net) : 0,
  };
}

/**
 * Determines stock status label for inventory dashboard metrics.
 */
export function getStockStatus(quantity, lowStockThreshold = 5) {
  const qty = Number(quantity) || 0;
  const limit = Number(lowStockThreshold) || 0;
  if (qty <= 0) return 'out_of_stock';
  if (qty <= limit) return 'low_stock';
  return 'in_stock';
}

/**
 * Filters product object fields for Manager view based on User's configured field visibility.
 */
export function projectProductForManager(productDoc, shopDoc) {
  const vis = shopDoc?.managerVisibleFields || {};
  const result = {
    _id: productDoc._id,
    shopId: productDoc.shopId,
    barcode: productDoc.barcode,
    qrData: productDoc.qrData,
    quantity: productDoc.quantity,
    lowStockThreshold: productDoc.lowStockThreshold,
    stockStatus: getStockStatus(productDoc.quantity, productDoc.lowStockThreshold),
  };

  if (vis.productName !== false) result.productName = productDoc.productName;
  if (vis.sellingPrice !== false) result.sellingPrice = productDoc.sellingPrice;
  if (vis.buyingPrice === true) result.buyingPrice = productDoc.buyingPrice;
  if (vis.expiryDate === true && productDoc.expiryDate) result.expiryDate = productDoc.expiryDate;
  if (vis.manufacturingDate === true && productDoc.manufacturingDate) result.manufacturingDate = productDoc.manufacturingDate;
  if (vis.size === true && productDoc.size) result.size = productDoc.size;
  if (vis.color === true && productDoc.color) result.color = productDoc.color;
  if (vis.brandName === true && productDoc.brandName) result.brandName = productDoc.brandName;

  if (Array.isArray(shopDoc?.customFields) && productDoc.customAttributes) {
    const allowedCustom = {};
    const attrs = productDoc.customAttributes instanceof Map
      ? Object.fromEntries(productDoc.customAttributes.entries())
      : productDoc.customAttributes;
    for (const cf of shopDoc.customFields) {
      if (cf.visibleToManager !== false && attrs[cf.key] !== undefined) {
        allowedCustom[cf.key] = attrs[cf.key];
      }
    }
    result.customAttributes = allowedCustom;
  }

  return result;
}
