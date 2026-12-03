export interface Customer {
  id: number;
  company_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_title: string;
  is_active: boolean | string;
  created_at: string;
  updated_at: string;
  support_type: string;
  customer_support_type: any;
  server_hosted_on: string;
  server_details?: string;
  total_ticket_limit?: number | string | null;
  ticket_count?: number;
  year_ticket_count?: number;
  signed_waiver_form: string;
  l1_support_applicable: string | boolean;
  l1_support_hours: string;
  l1_support_used_hours: string;
  companies: {
    id: number;
    company_name: string;
    domain: string;
  };
  support_ticket_responses: [];
  tickets: [];
}
