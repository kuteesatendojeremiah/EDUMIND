import axios from 'axios';

const API = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  timeout: 60000,
});

// Attach JWT token to every request
API.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('edumind_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const register = (data: { name: string; email: string; password: string }) =>
  API.post('/api/auth/register', data).then(r => r.data);

export const login = (data: { email: string; password: string }) =>
  API.post('/api/auth/login', data).then(r => r.data);

// Upload
export const uploadDocument = (formData: FormData) =>
  API.post('/api/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (e.total) console.log(`Upload: ${Math.round((e.loaded / e.total) * 100)}%`);
    }
  }).then(r => r.data);

// Lessons
export const getLessons = (documentId: string) =>
  API.get(`/api/lessons/${documentId}`).then(r => r.data);

export const saveProgress = (lessonId: string, data: { watchedSeconds: number; completed: boolean; documentId: string }) =>
  API.post(`/api/lessons/${lessonId}/progress`, data).then(r => r.data);

// Q&A
export const askQuestion = (data: {
  question: string;
  lessonId: string;
  lessonTitle: string;
  subject: string;
  conversationHistory?: { role: string; content: string }[];
}) => API.post('/api/qa/ask', data).then(r => r.data);

export const getQAHistory = (lessonId: string) =>
  API.get(`/api/qa/history/${lessonId}`).then(r => r.data);

// Tests
export const generateTest = (data: {
  lessonId: string;
  lessonTitle: string;
  lessonContent: string;
  keyPoints: string[];
  studentLevel: string;
}) => API.post('/api/tests/generate', data).then(r => r.data);

export const submitTest = (data: {
  lessonId: string;
  questions: any[];
  studentAnswers: Record<number, any>;
}) => API.post('/api/tests/submit', data).then(r => r.data);

export const getTestHistory = () =>
  API.get('/api/tests/history').then(r => r.data);

// Schedule
export const generateSchedule = (data: {
  documentId: string;
  studyDays: string[];
  preferredTime: string;
  sessionMinutes: number;
}) => API.post('/api/schedule/generate', data).then(r => r.data);

export const getSchedule = (documentId: string) =>
  API.get(`/api/schedule/${documentId}`).then(r => r.data);

// Progress
export const getProgress = () =>
  API.get('/api/progress').then(r => r.data);

export default API;
