export type FormState = { error?: string };

export interface PurchaseOrderRow {
  id: string;
  number: string;
  supplier_id: string;
  supplier_name: string;
  status: string;
  order_date: string;
  expected_date: string | null;
  total: number;
  paid: number;
  balance: number;
  notes: string | null;
}

export interface InvoiceRow {
  id: string;
  number: string;
  order_number: string;
  sales_order_id: string;
  customer_id: string;
  customer_name: string;
  issue_date: string;
  due_date: string;
  total: number;
  paid: number;
  balance: number;
  status: 'paid' | 'unpaid' | 'partial' | 'overdue';
}
