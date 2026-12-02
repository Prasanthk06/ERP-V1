import { z } from 'zod';

export const contactEnquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(100),
  email: z.string().trim().email('Please enter a valid corporate email address.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid contact phone number.')
    .max(24, 'Phone number is too long.'),
  companyName: z.string().trim().min(2, 'Please enter your company or organization name.').max(120),
  interestedServiceId: z.string().min(1, 'Please select a service area of interest.'),
  message: z
    .string()
    .trim()
    .min(15, 'Please provide at least 15 characters describing your inquiry.')
    .max(2000, 'Message cannot exceed 2000 characters.'),
});

export type ContactEnquiryFormValues = z.infer<typeof contactEnquirySchema>;

export const checkoutCustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Enter a valid billing email address.'),
  phone: z.string().trim().min(7, 'Enter a valid phone number.').max(24),
  companyName: z.string().trim().min(2, 'Company or business name is required.').max(120),
  taxId: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
  paymentProvider: z.enum(['stripe', 'paypal', 'razorpay', 'unconfirmed']),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the provisional terms and policies to proceed.' }),
  }),
});

export type CheckoutCustomerFormValues = z.infer<typeof checkoutCustomerSchema>;

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid corporate admin email.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  rememberSession: z.boolean().default(false),
});

export type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export const serviceManagementSchema = z.object({
  name: z.string().trim().min(3, 'Service name must be at least 3 characters.').max(120),
  category: z.string().trim().min(2, 'Category is required.').max(60),
  shortDescription: z.string().trim().min(15, 'Provide a concise summary (at least 15 chars).').max(280),
  detailedDescription: z.string().trim().min(25, 'Provide detailed service scope.').max(2000),
  amount: z.coerce.number().min(0, 'Amount must be 0 or greater.'),
  currency: z.string().trim().min(3).max(3).default('USD'),
  billingLabel: z.string().trim().min(2, 'Billing label is required.').max(60),
  estimatedTimeline: z.string().trim().min(2, 'Estimated timeline is required.').max(80),
  keyFeaturesText: z.string().trim().min(5, 'List at least one key feature (one per line).'),
  inclusionsText: z.string().trim().min(5, 'List at least one inclusion (one per line).'),
  isActive: z.boolean().default(true),
});

export type ServiceManagementFormValues = z.infer<typeof serviceManagementSchema>;
