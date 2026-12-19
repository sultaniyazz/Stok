// Client-safe row shapes for the shop's screens, not generated Cloud types.
type ProductRow = {
  category: string;
  cost: number;
  created_at: string;
  id: string;
  name: string;
  price: number;
  sku: string;
  stock: number;
};
type CustomerRow = { address: string; created_at: string; id: string; name: string; phone: string };
type LoanRow = {
  cancelled_at: string | null;
  created_at: string;
  customer_id: string;
  due_date: string;
  id: string;
  initial_paid: number;
  list_price: number | null;
  months: number;
  paid: number;
  payment_plan: string;
  product_id: string;
  product_name: string;
  quantity: number;
  refunded: number;
  remaining: number | null;
  sale_type: string;
  sold_by_name: string;
  total: number;
  unit_price: number | null;
};
type InstallmentRow = {
  amount: number;
  due_date: string;
  id: string;
  loan_id: string;
  paid: number;
  sequence: number;
  sms_sent_at: string | null;
  sms_status: string;
};
type SettingsRow = {
  address: string;
  autoDark: boolean;
  currency: "UZS";
  dark: boolean;
  name: string;
  phone: string;
};
export type ShopRows = {
  products: { Row: ProductRow };
  customers: { Row: CustomerRow };
  loans: { Row: LoanRow };
  sale_installments: { Row: InstallmentRow };
  shop_settings: { Row: SettingsRow };
};
