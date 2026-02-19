# DebtMate - Self-Hosted Google OAuth Setup

## Overview

This application uses standard Google OAuth 2.0 Authorization Code Flow for authentication. It is fully self-hosted and does not depend on any third-party authentication services.

## Prerequisites

1. Google Cloud Console account
2. MongoDB database (local or MongoDB Atlas)
3. Backend hosting (Railway, Render, Heroku, etc.)
4. Frontend hosting (Vercel, Netlify, etc.)

---

## Step 1: Create Google OAuth Credentials

### 1.1 Go to Google Cloud Console
- Visit: https://console.cloud.google.com/
- Create a new project or select an existing one

### 1.2 Enable Google+ API
- Go to "APIs & Services" > "Library"
- Search for "Google+ API" and enable it

### 1.3 Configure OAuth Consent Screen
- Go to "APIs & Services" > "OAuth consent screen"
- Choose "External" user type
- Fill in the required fields:
  - App name: "DebtMate"
  - User support email: your email
  - Developer contact: your email
- Add scopes: `email`, `profile`, `openid`
- Add test users if in testing mode

### 1.4 Create OAuth 2.0 Credentials
- Go to "APIs & Services" > "Credentials"
- Click "Create Credentials" > "OAuth client ID"
- Application type: "Web application"
- Name: "DebtMate Web Client"
- Authorized JavaScript origins:
  - `http://localhost:3000` (development)
  - `https://your-frontend-domain.com` (production)
- Authorized redirect URIs:
  - `http://localhost:3000/auth/callback` (development)
  - `https://your-frontend-domain.com/auth/callback` (production)
- Click "Create" and save the Client ID and Client Secret

---

## Step 2: Environment Variables

### Backend (.env)

```env
# MongoDB
MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/?retryWrites=true&w=majority
DB_NAME=debtmate

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=https://your-frontend-domain.com/auth/callback

# CORS (comma-separated list of allowed origins)
CORS_ORIGINS=https://your-frontend-domain.com,http://localhost:3000
```

### Frontend (.env)

```env
REACT_APP_BACKEND_URL=https://your-backend-domain.com
REACT_APP_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

---

## Step 3: MongoDB Collections

The application automatically creates these collections:

### users
```json
{
  "user_id": "user_abc123",
  "email": "user@example.com",
  "name": "John Doe",
  "picture": "https://...",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### user_sessions
```json
{
  "session_id": "sess_xyz789",
  "user_id": "user_abc123",
  "session_token": "secure_random_token",
  "expires_at": "2024-01-08T00:00:00Z",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### oauth_states (temporary, for CSRF protection)
```json
{
  "state": "random_state_token",
  "redirect_uri": "https://...",
  "created_at": "2024-01-01T00:00:00Z",
  "expires_at": "2024-01-01T00:10:00Z"
}
```

---

## Step 4: Deploy Backend (Railway Example)

1. Push code to GitHub
2. Create new Railway project
3. Connect GitHub repository
4. Add environment variables in Railway dashboard
5. Deploy

### Railway Environment Variables:
- `MONGO_URL`
- `DB_NAME`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `CORS_ORIGINS`

---

## Step 5: Deploy Frontend (Vercel Example)

1. Push code to GitHub
2. Import project in Vercel
3. Set root directory to `frontend`
4. Add environment variables:
   - `REACT_APP_BACKEND_URL`
   - `REACT_APP_GOOGLE_CLIENT_ID`
5. Deploy

---

## Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        Authentication Flow                       │
└─────────────────────────────────────────────────────────────────┘

1. User clicks "Login with Google"
   │
   ▼
2. Frontend calls GET /api/auth/google/url
   │
   ▼
3. Backend generates state token (CSRF protection)
   Stores in MongoDB oauth_states collection
   Returns Google OAuth URL
   │
   ▼
4. Frontend redirects user to Google consent screen
   │
   ▼
5. User authenticates with Google
   │
   ▼
6. Google redirects to /auth/callback?code=xxx&state=xxx
   │
   ▼
7. Frontend extracts code and state from URL
   Validates state matches stored value
   │
   ▼
8. Frontend calls POST /api/auth/google/exchange
   with { code, state }
   │
   ▼
9. Backend:
   - Validates state
   - Exchanges code for tokens with Google
   - Fetches user profile from Google
   - Creates/updates user in MongoDB
   - Creates session in MongoDB
   - Sets HTTP-only cookie
   - Returns user data
   │
   ▼
10. Frontend redirects to /dashboard
```

---

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/auth/google/url` | Get Google OAuth URL |
| POST | `/api/auth/google/exchange` | Exchange code for session |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/logout` | Logout user |

### Groups

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/groups` | List user's groups |
| POST | `/api/groups` | Create group |
| GET | `/api/groups/:id` | Get group |
| DELETE | `/api/groups/:id` | Delete group |
| POST | `/api/groups/join/:code` | Join group |

### Entities

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/entities` | List entities |
| POST | `/api/entities` | Create entity |
| PUT | `/api/entities/:id` | Update entity |
| DELETE | `/api/entities/:id` | Delete entity |

### Debts

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/debts` | List debts |
| POST | `/api/debts` | Create debt |
| PUT | `/api/debts/:id` | Update debt |
| DELETE | `/api/debts/:id` | Delete debt |

### Payments

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/payments` | List payments |
| POST | `/api/payments` | Create payment |
| PUT | `/api/payments/:id` | Update payment |
| DELETE | `/api/payments/:id` | Delete payment |

---

## Security Features

1. **CSRF Protection**: State parameter validated during OAuth flow
2. **HTTP-Only Cookies**: Session tokens stored in secure cookies
3. **Secure Cookies**: `secure=true`, `samesite=none`
4. **Session Expiration**: Sessions expire after 7 days
5. **CORS Configuration**: Restricted to allowed origins

---

## Troubleshooting

### "redirect_uri_mismatch" error
- Ensure the redirect URI in Google Cloud Console exactly matches your frontend URL
- Include `/auth/callback` path

### "invalid_grant" error
- Authorization codes are single-use and expire quickly
- Don't refresh the callback page

### CORS errors
- Add your frontend URL to `CORS_ORIGINS` in backend
- Ensure `credentials: 'include'` in frontend fetch calls

### Cookies not being set
- Check that frontend and backend are on HTTPS (required for secure cookies)
- Verify `samesite=none` and `secure=true` for cross-origin cookies

---

## Local Development

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn server:app --reload --port 8001
```

### Frontend
```bash
cd frontend
yarn install
yarn start
```

### Environment for local development
```env
# Backend .env
MONGO_URL=mongodb://localhost:27017
DB_NAME=debtmate_dev
GOOGLE_CLIENT_ID=xxx
GOOGLE_CLIENT_SECRET=xxx
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/callback
CORS_ORIGINS=http://localhost:3000

# Frontend .env
REACT_APP_BACKEND_URL=http://localhost:8001
REACT_APP_GOOGLE_CLIENT_ID=xxx
```
