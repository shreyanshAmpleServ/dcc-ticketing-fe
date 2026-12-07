// import axiosInstance from 'configs/axios';
// import { DashboardStats } from '../../types/DashboardStats';

// import axiosInstance from 'configs/axios';
// export interface DashboardStats {
//   totalTickets: number;
//   openTickets: number;
//   resolvedToday: number;
//   sla_breached: number;
//   avg_resolution_time: number;
//   customer_satisfaction: number;
// }

// export interface Ticket {
//   id: number;
//   ticket_number: string;
//   subject: string;
//   customer_name: string;
//   customer_company: string;
//   created_at: string;
//   priority: 'high' | 'medium' | 'low';
//   status: 'open' | 'in-progress' | 'resolved' | 'closed';
//   sla_status: string;
// }

// export const dashboardFn = async (): Promise<{
//   stats: DashboardStats;
//   tickets: Ticket[];
// }> => {
//   try {
//     const response = await axiosInstance.get('/getTicketStatus');
//     return response.data;
//   } catch (error) {
//     throw error;
//   }
// };

import axiosInstance from 'configs/axios';

export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  resolvedToday: number;
  sla_breached: number;
  avg_resolution_time: number;
  customer_satisfaction: number;
  breachedTickets: number;
  progressTickets: number;
  totalReOpenTicket?: number;
  totalResolved?: number;
}

export interface Ticket {
  id: number;
  ticket_number: string;
  subject: string;
  customer_name: string;
  customer_company: string;
  created_at: string;
  priority: 'high' | 'medium' | 'low';
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  sla_status: string;
}
export interface TrendsParams {
  metric: string;
  interval?: 'day' | 'week' | 'month';
  from: string; // ISO
  to: string; // ISO
}
export const dashboardFn = async (params?: { user_id?: number }): Promise<{
  stats: DashboardStats;
  tickets: Ticket[];
}> => {
  try {
    const response = await axiosInstance.get('/getTicketStatus', { params });

    const data = response.data.data;

    return {
      stats: {
        totalTickets: data.totalTickets ?? 0,
        openTickets: data.openTickets ?? 0,
        resolvedToday: data.resolvedToday ?? 0,
        sla_breached: data.sla_breached ?? 0,
        avg_resolution_time: data.avg_resolution_time ?? 0,
        customer_satisfaction: data.customer_satisfaction ?? 0,
        breachedTickets: data.breachedTickets ?? 0,
        progressTickets: data.progressTickets ?? 0,
        totalReOpenTicket: data.totalReOpenTicket ?? 0,
        totalResolved: data.totalResolved ?? 0
      },
      tickets: data.tickets ?? [] // API currently doesn’t send tickets array
    };
  } catch (error) {
    throw error;
  }
};

export const analiticsDataFn = async (params: any): Promise<any> => {
  try {
    const response = await axiosInstance.get('/analitics-data', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const priorityDataFn = async (params: any): Promise<any> => {
  try {
    const response = await axiosInstance.get('/priority-distribution', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const trendsDataFn = async (params: TrendsParams): Promise<any> => {
  try {
    const response = await axiosInstance.get('/trends-data', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const hourlyDataFn = async (params: any): Promise<any> => {
  try {
    const response = await axiosInstance.get('/hourly-ticket', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const agentsPerformanceFn = async (params: any): Promise<any> => {
  try {
    const response = await axiosInstance.get('/agents-performance', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
