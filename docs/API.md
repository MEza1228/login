# API Documentation

## Base URL
`https://localhost:3000/api/auth`

## Endpoints

### 1. Get CSRF Token
**GET** `/csrf-token`

Returns the CSRF token required for all state-changing requests (POST, PUT, DELETE).

**Response:**
```json
{
  "csrfToken": "your_csrf_token_here"
}
```

### 2. Register
**POST** `/register`

**Headers:**
*   `CSRF-Token`: `<token_from_get_endpoint>`

**Body:**
```json
{
  "username": "user123",
  "password": "StrongPassword123!"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "user": { "id": "...", "username": "user123" }
}
```

### 3. Login
**POST** `/login`

**Headers:**
*   `CSRF-Token`: `<token_from_get_endpoint>`

**Body:**
```json
{
  "username": "user123",
  "password": "StrongPassword123!",
  "cf-turnstile-response": "<token_from_widget>"
}
```

**Response (200):**
Sets an `HttpOnly` cookie named `token`.
```json
{
  "success": true,
  "message": "Logged in successfully",
  "user": { "id": "...", "username": "user123" }
}
```

### 4. Logout
**POST** `/logout`

Clears the auth cookie.

### 5. Get Current User
**GET** `/me`

**Headers:**
*   Cookie: `token=...`

**Response (200):**
```json
{
  "success": true,
  "user": { "id": "...", "username": "user123" }
}
```
