import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {REHYDRATE} from 'redux-persist';
import type {UserData} from '@/types/api';
import {normalizeUserData} from '@/utils/apiResponse';

export interface AuthState {
  token: string | null;
  user: UserData | null;
  domainUrl: string;
  cultureCode: string;
  profileImage: string;
  isAdmin: boolean;
  hasSeenIntro: boolean;
}

const initialState: AuthState = {
  token: null,
  user: null,
  domainUrl: '',
  cultureCode: 'en-US',
  profileImage: '',
  isAdmin: false,
  hasSeenIntro: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{user: unknown; domainUrl?: string}>,
    ) => {
      const user = normalizeUserData(action.payload.user);
      if (!user) return;

      state.token = user.Token;
      state.user = user;
      state.isAdmin = user.IsAdmin;
      if (action.payload.domainUrl) {
        state.domainUrl = action.payload.domainUrl;
      }
    },
    setDomainUrl: (state, action: PayloadAction<string>) => {
      state.domainUrl = action.payload;
    },
    setCultureCode: (state, action: PayloadAction<string>) => {
      state.cultureCode = action.payload;
    },
    setProfileImage: (state, action: PayloadAction<string>) => {
      state.profileImage = action.payload;
    },
    setHasSeenIntro: (state, action: PayloadAction<boolean>) => {
      state.hasSeenIntro = action.payload;
    },
    logout: () => initialState,
  },
  extraReducers: builder => {
    builder.addCase(REHYDRATE, (state, action) => {
      const payload = (
        action as {payload?: {auth?: AuthState}}
      ).payload?.auth;
      if (!payload) return;

      if (payload.user) {
        const normalized = normalizeUserData(payload.user);
        if (normalized) {
          state.user = normalized;
          state.token = normalized.Token;
          state.isAdmin = normalized.IsAdmin;
        }
      } else if (payload.token) {
        state.token = payload.token;
      }

      state.domainUrl = payload.domainUrl ?? state.domainUrl;
      state.cultureCode = payload.cultureCode ?? state.cultureCode;
      state.profileImage = payload.profileImage ?? state.profileImage;
      state.hasSeenIntro = payload.hasSeenIntro ?? state.hasSeenIntro;
    });
  },
});

export const {
  setCredentials,
  setDomainUrl,
  setCultureCode,
  setProfileImage,
  setHasSeenIntro,
  logout,
} = authSlice.actions;

export default authSlice.reducer;
