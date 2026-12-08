import { z } from 'zod';

const fieldToggleZ = z.object({
  productName: z.boolean().optional(),
  sellingPrice: z.boolean().optional(),
  buyingPrice: z.boolean().optional(),
  expiryDate: z.boolean().optional(),
  manufacturingDate: z.boolean().optional(),
  size: z.boolean().optional(),
  color: z.boolean().optional(),
  brandName: z.boolean().optional(),
});

const customFieldZ = z.object({
  key: z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().trim().min(1).max(60),
  type: z.enum(['text', 'number', 'date']).default('text'),
  visibleToManager: z.boolean().default(true),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().min(7).max(25).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const loginSchema = z.object({
  role: z.enum(['admin', 'user', 'manager']),
  identifier: z.string().trim().min(2).max(120), // email for admin/user, loginId for manager
  password: z.string().min(1).max(128),
  totpCode: z.string().trim().regex(/^\d{6}$/).optional(),
});

export const mfaVerifySchema = z.object({
  mfaToken: z.string().min(10),
  totpCode: z.string().trim().regex(/^\d{6}$/),
});

export const onboardingShopEntryZ = z.object({
  name: z.string().trim().min(1).max(100),
  shopType: z.string().trim().min(1).max(60),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(25).optional(),
  fieldConfig: fieldToggleZ.optional(),
  managerVisibleFields: fieldToggleZ.optional(),
  customFields: z.array(customFieldZ).max(20).optional(),
  manager: z
    .object({
      name: z.string().trim().min(2).max(100),
      loginId: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/),
      password: z.string().min(8).max(128),
      monthlyFee: z.number().min(0).max(10_000_000).default(0),
    })
    .optional(),
});

export const onboardingSchema = z.object({
  shopCount: z.number().int().min(1).max(100),
  shopStructure: z.enum(['same', 'different']),
  shops: z.array(onboardingShopEntryZ).min(1).max(100),
});

export const createShopSchema = onboardingShopEntryZ;

export const updateShopConfigSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  shopType: z.string().trim().min(1).max(60).optional(),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(25).optional(),
  fieldConfig: fieldToggleZ.optional(),
  managerVisibleFields: fieldToggleZ.optional(),
  customFields: z.array(customFieldZ).max(20).optional(),
});

export const createManagerSchema = z.object({
  shopId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  loginId: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(8).max(128),
  monthlyFee: z.number().min(0).max(10_000_000).default(0),
});

export const updateManagerSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  password: z.string().min(8).max(128).optional(),
  monthlyFee: z.number().min(0).max(10_000_000).optional(),
  isActive: z.boolean().optional(),
});

export const productSchema = z.object({
  shopId: z.string().min(1),
  productName: z.string().trim().min(1).max(140),
  sku: z.string().trim().max(60).optional(),
  barcode: z.string().trim().min(2).max(80).optional(),
  sellingPrice: z.number().min(0),
  buyingPrice: z.number().min(0).default(0),
  expiryDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  manufacturingDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().nullable(),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(40).optional(),
  brandName: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  quantity: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  customAttributes: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const stockAdjustSchema = z.object({
  action: z.enum(['add', 'issue', 'return', 'damaged', 'adjust']),
  quantity: z.number().int().min(1).max(100000),
  reason: z.string().trim().max(200).optional(),
});

export const createWorkerSchema = z.object({
  shopId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(25).optional(),
  roleTitle: z.string().trim().max(60).optional(),
  dailyWage: z.number().min(0).max(1_000_000),
});

export const markAttendanceSchema = z.object({
  shopId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z
    .array(
      z.object({
        workerId: z.string().min(1),
        status: z.enum(['present', 'half_day', 'absent']),
        overtimeHours: z.number().min(0).max(16).default(0),
        notes: z.string().trim().max(200).optional(),
      })
    )
    .min(1),
});

export const createBillSchema = z.object({
  shopId: z.string().min(1),
  customerName: z.string().trim().max(100).optional(),
  customerPhone: z.string().trim().max(25).optional(),
  discount: z.number().min(0).default(0),
  paymentMode: z.enum(['cash', 'online']),
  paymentReference: z.string().trim().max(100).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(10000),
      })
    )
    .min(1),
});
