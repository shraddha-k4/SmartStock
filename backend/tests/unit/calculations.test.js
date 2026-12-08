import { describe, it, expect } from 'vitest';
import {
  calculateAttendanceWage,
  calculateBillTotals,
  getStockStatus,
  projectProductForManager,
} from '../../src/utils/calculations.js';

describe('Business Calculations Unit Tests', () => {
  it('calculates dynamic worker wage based on attendance status and overtime', () => {
    expect(calculateAttendanceWage({ dailyWage: 800, status: 'present', overtimeHours: 0 })).toBe(800);
    expect(calculateAttendanceWage({ dailyWage: 800, status: 'half_day', overtimeHours: 0 })).toBe(400);
    expect(calculateAttendanceWage({ dailyWage: 800, status: 'absent', overtimeHours: 2 })).toBe(0);
    // 800/day => 100/hr, 2 hrs overtime * 1.5 = 300 => 1100
    expect(calculateAttendanceWage({ dailyWage: 800, status: 'present', overtimeHours: 2 })).toBe(1100);
  });

  it('calculates bill subtotal, COGS, profit, and loss accurately', () => {
    const profitable = calculateBillTotals(
      [
        { quantity: 2, unitSellingPrice: 1500, unitBuyingPrice: 1000 },
        { quantity: 1, unitSellingPrice: 500, unitBuyingPrice: 300 },
      ],
      100
    );
    expect(profitable.subtotal).toBe(3500);
    expect(profitable.totalAmount).toBe(3400);
    expect(profitable.totalCost).toBe(2300);
    expect(profitable.profit).toBe(1100);
    expect(profitable.loss).toBe(0);

    const lossSale = calculateBillTotals(
      [{ quantity: 1, unitSellingPrice: 600, unitBuyingPrice: 900 }],
      0
    );
    expect(lossSale.profit).toBe(0);
    expect(lossSale.loss).toBe(300);
  });

  it('determines stock status accurately', () => {
    expect(getStockStatus(0, 5)).toBe('out_of_stock');
    expect(getStockStatus(4, 5)).toBe('low_stock');
    expect(getStockStatus(5, 5)).toBe('low_stock');
    expect(getStockStatus(6, 5)).toBe('in_stock');
  });

  it('projects only allowed fields to Manager view (hiding buyingPrice by default)', () => {
    const product = {
      _id: 'p1',
      shopId: 's1',
      productName: 'Running Shoes',
      barcode: 'SHOE-001',
      qrData: 'SMARTSTOCK:s1:SHOE-001',
      sellingPrice: 2499,
      buyingPrice: 1400,
      size: '9 UK',
      color: 'Black',
      brandName: 'Strider',
      quantity: 12,
      lowStockThreshold: 3,
      customAttributes: new Map([
        ['material', 'Mesh'],
        ['supplierSecret', 'Confidential'],
      ]),
    };

    const shop = {
      managerVisibleFields: {
        productName: true,
        sellingPrice: true,
        buyingPrice: false,
        size: true,
        color: false,
        brandName: true,
        expiryDate: false,
        manufacturingDate: false,
      },
      customFields: [
        { key: 'material', label: 'Material', visibleToManager: true },
        { key: 'supplierSecret', label: 'Supplier Secret', visibleToManager: false },
      ],
    };

    const view = projectProductForManager(product, shop);
    expect(view.productName).toBe('Running Shoes');
    expect(view.sellingPrice).toBe(2499);
    expect(view.buyingPrice).toBeUndefined();
    expect(view.size).toBe('9 UK');
    expect(view.color).toBeUndefined();
    expect(view.customAttributes).toEqual({ material: 'Mesh' });
  });
});
