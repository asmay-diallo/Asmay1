import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Signal, SignalStats, SignalFilters } from '../../types/signalTypes';

interface SignalState {
  // Signaux reçus
  receivedSignals: Signal[];
  // Signaux envoyés
  sentSignals: Signal[];
  // Signaux en temps réel (via Socket)
  realTimeSignals: Signal[];
  // Statistiques
  stats: SignalStats;
  // États de chargement
  receivedLoading: boolean;
  sentLoading: boolean;
  sendingSignal: boolean;
  processingSignal: boolean;
  // Erreurs
  receivedError: string | null;
  sentError: string | null;
  sendError: string | null;
  processError: string | null;
  // Filtres et pagination
  filters: SignalFilters;
  pagination: {
    page: number;
    limit: number;
    hasMore: boolean;
    totalCount: number;
  };
}

const initialState: SignalState = {
  receivedSignals: [],
  sentSignals: [],
  realTimeSignals: [],
  stats: {
    totalSent: 0,
    totalReceived: 0,
    pendingSignals: 0,
    acceptedSignals: 0,
    successRate: 0,
  },
  receivedLoading: false,
  sentLoading: false,
  sendingSignal: false,
  processingSignal: false,
  receivedError: null,
  sentError: null,
  sendError: null,
  processError: null,
  filters: {
    status: 'all',
    sortBy: 'newest',
    timeRange: 'all',
  },
  pagination: {
    page: 1,
    limit: 20,
    hasMore: true,
    totalCount: 0,
  },
};

const signalSlice = createSlice({
  name: 'signal',
  initialState,
  reducers: {
    // 🔄 Signaux reçus
    setReceivedSignals: (state, action: PayloadAction<Signal[]>) => {
      state.receivedSignals = action.payload;
    },
    addReceivedSignal: (state, action: PayloadAction<Signal>) => {
      const existingSignal = state.receivedSignals.find(
        signal => signal._id === action.payload._id
      );
      if (!existingSignal) {
        state.receivedSignals.unshift(action.payload);
      }
    },
    updateReceivedSignal: (state, action: PayloadAction<{ signalId: string; updates: Partial<Signal> }>) => {
      const signal = state.receivedSignals.find(s => s._id === action.payload.signalId);
      if (signal) {
        Object.assign(signal, action.payload.updates);
      }
    },
    removeReceivedSignal: (state, action: PayloadAction<string>) => {
      state.receivedSignals = state.receivedSignals.filter(
        signal => signal._id !== action.payload
      );
    },
    clearReceivedSignals: (state) => {
      state.receivedSignals = [];
    },

    // 📤 Signaux envoyés
    setSentSignals: (state, action: PayloadAction<Signal[]>) => {
      state.sentSignals = action.payload;
    },
    addSentSignal: (state, action: PayloadAction<Signal>) => {
      const existingSignal = state.sentSignals.find(
        signal => signal._id === action.payload._id
      );
      if (!existingSignal) {
        state.sentSignals.unshift(action.payload);
      }
    },
    updateSentSignal: (state, action: PayloadAction<{ signalId: string; updates: Partial<Signal> }>) => {
      const signal = state.sentSignals.find(s => s._id === action.payload.signalId);
      if (signal) {
        Object.assign(signal, action.payload.updates);
      }
    },
    removeSentSignal: (state, action: PayloadAction<string>) => {
      state.sentSignals = state.sentSignals.filter(
        signal => signal._id !== action.payload
      );
    },
    clearSentSignals: (state) => {
      state.sentSignals = [];
    },

    // ⚡ Signaux temps réel (Socket.io)
    setRealTimeSignals: (state, action: PayloadAction<Signal[]>) => {
      state.realTimeSignals = action.payload;
    },
    addRealTimeSignal: (state, action: PayloadAction<Signal>) => {
      const existingSignal = state.realTimeSignals.find(
        signal => signal._id === action.payload._id
      );
      if (!existingSignal) {
        state.realTimeSignals.unshift(action.payload);
      }
    },
    removeRealTimeSignal: (state, action: PayloadAction<string>) => {
      state.realTimeSignals = state.realTimeSignals.filter(
        signal => signal._id !== action.payload
      );
    },
    clearRealTimeSignals: (state) => {
      state.realTimeSignals = [];
    },

    // 📊 Statistiques
    setSignalStats: (state, action: PayloadAction<SignalStats>) => {
      state.stats = action.payload;
    },
    updateSignalStats: (state, action: PayloadAction<Partial<SignalStats>>) => {
      state.stats = { ...state.stats, ...action.payload };
    },

    // 🎯 Mise à jour du statut des signaux
    markSignalAsAccepted: (state, action: PayloadAction<{ signalId: string; chatId: string }>) => {
      const { signalId, chatId } = action.payload;
      
      // Mettre à jour dans receivedSignals
      state.receivedSignals = state.receivedSignals.map(signal =>
        signal._id === signalId 
          ? { ...signal, status: 'accepted', chatId }
          : signal
      );
      
      // Mettre à jour dans realTimeSignals
      state.realTimeSignals = state.realTimeSignals.map(signal =>
        signal._id === signalId 
          ? { ...signal, status: 'accepted', chatId }
          : signal
      );

      // Mettre à jour les stats
      state.stats.pendingSignals = Math.max(0, state.stats.pendingSignals - 1);
      state.stats.acceptedSignals += 1;
    },

    markSignalAsDeclined: (state, action: PayloadAction<string>) => {
      const signalId = action.payload;
      
      state.receivedSignals = state.receivedSignals.map(signal =>
        signal._id === signalId 
          ? { ...signal, status: 'declined' }
          : signal
      );
      
      state.realTimeSignals = state.realTimeSignals.map(signal =>
        signal._id === signalId 
          ? { ...signal, status: 'declined' }
          : signal
      );

      // Mettre à jour les stats
      state.stats.pendingSignals = Math.max(0, state.stats.pendingSignals - 1);
    },

    // ⚙️ Filtres
    setSignalFilters: (state, action: PayloadAction<Partial<SignalFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    resetSignalFilters: (state) => {
      state.filters = initialState.filters;
    },

    // 📄 Pagination
    setSignalPagination: (state, action: PayloadAction<Partial<SignalState['pagination']>>) => {
      state.pagination = { ...state.pagination, ...action.payload };
    },
    resetSignalPagination: (state) => {
      state.pagination = initialState.pagination;
    },

    // 🔄 États de chargement
    setReceivedLoading: (state, action: PayloadAction<boolean>) => {
      state.receivedLoading = action.payload;
    },
    setSentLoading: (state, action: PayloadAction<boolean>) => {
      state.sentLoading = action.payload;
    },
    setSendingSignal: (state, action: PayloadAction<boolean>) => {
      state.sendingSignal = action.payload;
    },
    setProcessingSignal: (state, action: PayloadAction<boolean>) => {
      state.processingSignal = action.payload;
    },

    // ❌ Gestion des erreurs
    setReceivedError: (state, action: PayloadAction<string | null>) => {
      state.receivedError = action.payload;
    },
    setSentError: (state, action: PayloadAction<string | null>) => {
      state.sentError = action.payload;
    },
    setSendError: (state, action: PayloadAction<string | null>) => {
      state.sendError = action.payload;
    },
    setProcessError: (state, action: PayloadAction<string | null>) => {
      state.processError = action.payload;
    },
    clearSignalErrors: (state) => {
      state.receivedError = null;
      state.sentError = null;
      state.sendError = null;
      state.processError = null;
    },

    // 🗑️ Suppression générale
    removeSignal: (state, action: PayloadAction<string>) => {
      const signalId = action.payload;
      state.receivedSignals = state.receivedSignals.filter(
        signal => signal._id !== signalId
      );
      state.sentSignals = state.sentSignals.filter(
        signal => signal._id !== signalId
      );
      state.realTimeSignals = state.realTimeSignals.filter(
        signal => signal._id !== signalId
      );
    },

    // 🔄 Reset complet
    resetSignalState: (state) => {
      Object.assign(state, initialState);
    },
  },
});

export const {
  // Signaux reçus
  setReceivedSignals,
  addReceivedSignal,
  updateReceivedSignal,
  removeReceivedSignal,
  clearReceivedSignals,
  
  // Signaux envoyés
  setSentSignals,
  addSentSignal,
  updateSentSignal,
  removeSentSignal,
  clearSentSignals,
  
  // Signaux temps réel
  setRealTimeSignals,
  addRealTimeSignal,
  removeRealTimeSignal,
  clearRealTimeSignals,
  
  // Statistiques
  setSignalStats,
  updateSignalStats,
  
  // Mise à jour statuts
  markSignalAsAccepted,
  markSignalAsDeclined,
  
  // Filtres
  setSignalFilters,
  resetSignalFilters,
  
  // Pagination
  setSignalPagination,
  resetSignalPagination,
  
  // États de chargement
  setReceivedLoading,
  setSentLoading,
  setSendingSignal,
  setProcessingSignal,
  
  // Erreurs
  setReceivedError,
  setSentError,
  setSendError,
  setProcessError,
  clearSignalErrors,
  
  // Suppression
  removeSignal,
  
  // Reset
  resetSignalState,
} = signalSlice.actions;

export default signalSlice.reducer;