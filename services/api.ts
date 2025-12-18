

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Message,User,Chat,NearbyUser } from '@/types';

const API_BASE_URL = 'http://10.171.56.123:5000/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Interceptor pour le token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error getting token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interfaces
export interface ApiResponse<T=any> {
  user?:User;
  success: boolean;
  message?: string;
  data?: T;
  token?: string;
}

export interface ChatsResponse {
  success: boolean;
  data: Chat[];
  message?: string;
}

export interface MessagesResponse {
  success: boolean;
  data: Message[];
  message?: string;
}

export interface SingleMessageResponse {
  success: boolean;
  data: Message;
  message?: string;
}

export interface NearbyUsersResponse {
  success: boolean;
  data: {
    users: NearbyUser[];
    currentSessionId: string;
  };
  message?: string;
}
export interface SignalResponse {
  success: boolean;
  data: {
    signalId: string;
    chatId?: string;
    notificationSent: boolean;
  };
  message?: string;
}

export const authAPI = {
  register: (data: {
    username: string;
    email: string;
    password: string;
    interests?: string[];
    latitude?: number;    
    longitude?: number;   
  }) => api.post<ApiResponse<{ user: User; token: string }>>('/auth/register', data),

  login: (data: {
    email: string;
    password: string;
    latitude?: number;
    longitude?: number;
  }) => api.post<ApiResponse<{ user: User; token: string }>>('/auth/login', data),

  logout: () => api.post<ApiResponse<void>>('/auth/logout'),
};
// User Api 
export const userAPI = {
  getAllUser :()=>
    api.get<ApiResponse<User>>("/users/"),
  getProfile: () => 
    api.get<ApiResponse<User>>('/users/profile'),
// 
//   updateProfile: (userData: Partial<User>) => 
//     api.put<ApiResponse<User>>('/users/profile', userData),
//   
   updateProfile: (userData: {
    username?: string;
    interests?: string[];
    bio?: string;
    profilePicture?: string;
    privacySettings?: {
      isVisible: boolean;
      showCommonInterestsOnly: boolean;
    };
  }) => api.put<ApiResponse<User>>('/users/profile', userData),

  getUserById: (id: string) => 
    api.get<ApiResponse<User>>(`/users/${id}`),
  
  searchUsers: (query: string, page: number = 1, limit: number = 10) => 
    api.get<ApiResponse<{ data: User[]; pagination: any }>>(
      `/users/search?q=${query}&page=${page}&limit=${limit}`
    ),
};
// Radar API
export const radarAPI = {
  getNearbyUsers: (latitude: number, longitude: number, distance: number = 5000) => 
    api.get<NearbyUsersResponse>('/users/nearby-users', { 
      params: { latitude, longitude, distance } 
    }),

  updateLocation: (latitude: number, longitude: number) => 
    api.put<ApiResponse<any>>('/users/location', { latitude, longitude }),
};



export const signalAPI = {
  send: (toSessionId: string) => 
    api.post<SignalResponse>('/signals/send', { toSessionId }),
    
  respond: (signalId: string, response: string) => 
    api.post<SignalResponse>('/signals/respond', { signalId, response }),
 getReceivedSignals: () => 
  api.get<ApiResponse<any>>('/signals/received'),
 delete:(signalId:string) =>  api.delete<ApiResponse>(`/signals/delete/${signalId}`),

};

export const chatAPI = {
  getChats: () => 
    api.get<ChatsResponse>('/chats'),
  getMessages: (chatId: string) => 
    api.get<MessagesResponse>(`/chats/${chatId}/messages`),
  sendMessage: (chatId: string, content: string) => 
    api.post<SingleMessageResponse>(`/chats/${chatId}/messages`, { content }),
};

const USER_DATA_KEY = 'user_data';
const TOKEN_KEY = 'auth_token';

export const saveUserData = async (user: User, token: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(user));
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    console.error('Error saving user data:', error);
    throw error;
  }
};

export const getUserData = async (): Promise<{ user: User | null; token: string | null }> => {
  try {
    const [userData, token] = await Promise.all([
      AsyncStorage.getItem(USER_DATA_KEY),
      AsyncStorage.getItem(TOKEN_KEY)
    ]);
    
    return {
      user: userData ? JSON.parse(userData) : null,
      token
    };
  } catch (error) {
    console.error('Error getting user data:', error);
    return { user: null, token: null };
  }
};

export const removeUserData = async (): Promise<void> => {
//   try {
//     await Promise.all([
//       AsyncStorage.removeItem(USER_DATA_KEY),
//       AsyncStorage.removeItem(TOKEN_KEY)
//     ]);
//   } catch (error) {
//     console.error('Error removing user data:', error);
//     throw error;
//   }
};