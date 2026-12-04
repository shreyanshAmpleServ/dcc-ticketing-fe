import axiosInstance from 'configs/axios';

export interface AivaChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  reason?: string;
  links?: Array<{ label: string; path: string }>;
}

export interface AivaSessionSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  preview: string;
}

export interface AivaHistoryPayload {
  sessions: AivaSessionSummary[];
  activeSessionId: string | null;
  history: AivaChatMessage[];
}

export const getAivaHistoryFn = async (
  sessionId?: string | null
): Promise<{
  success: boolean;
  data: AivaHistoryPayload;
}> => {
  const response = await axiosInstance.get('/aiva/history', {
    params: sessionId ? { sessionId } : undefined
  });
  return response.data;
};

export const createAivaSessionFn = async (): Promise<{
  success: boolean;
  data: AivaHistoryPayload;
}> => {
  const response = await axiosInstance.post('/aiva/sessions');
  return response.data;
};

export const askAivaFn = async (payload: {
  question: string;
  sessionId?: string | null;
}): Promise<{
  success: boolean;
  data: { reply: AivaChatMessage } & AivaHistoryPayload;
}> => {
  const response = await axiosInstance.post('/aiva/ask', payload);
  return response.data;
};

export const clearAivaHistoryFn = async (
  sessionId?: string | null
): Promise<{
  success: boolean;
  message: string;
  data: AivaHistoryPayload;
}> => {
  const response = await axiosInstance.delete('/aiva/history', {
    params: sessionId ? { sessionId } : undefined
  });
  return response.data;
};
