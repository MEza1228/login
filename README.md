# Secure Node.js Login System

This is a production-ready User Login System built with Node.js, Express, and SQLite. It features robust security measures including Cloudflare Turnstile integration, CSRF protection, Rate Limiting, and JWT authentication.

## Features

*   **Frontend**: Responsive Login/Register page with Cloudflare Turnstile.
*   **Authentication**: JWT-based auth with HttpOnly cookies.
*   **Security**:
    *   Cloudflare Turnstile (CAPTCHA replacement).
    *   CSRF Protection (Double Submit Cookie / Token).
    *   Rate Limiting (Brute-force protection).
    *   Password Hashing (Bcrypt).
    *   Password Strength Enforcement (zxcvbn).
    *   Secure Headers (Helmet).
    *   HTTPS support.
*   **Database**: SQLite (Zero-config persistence).
*   **Logging**: Winston logger.
*   **Docker**: Containerized deployment support.

## Prerequisites

*   Node.js v16+
*   NPM

## Quick Start

1.  **Install Dependencies**
    ```bash
    npm install
    ```

2.  **Environment Configuration**
    Copy `.env.example` to `.env` and update the keys (especially Turnstile keys).
    ```bash
    cp .env.example .env
    ```
    *Note: The default `.env` includes test keys for Turnstile.*

3.  **Run Development Server**
    ```bash
    npm run dev
    ```
    Access the app at `https://localhost:3000`.
    *Note: You will see a browser warning because of the self-signed certificate. Proceed unsafely for local dev.*

4.  **Run Tests**
    ```bash
    npm test
    ```

## Deployment (Docker)

1.  **Build Image**
    ```bash
    docker build -t node-login-system .
    ```

2.  **Run Container**
    ```bash
    docker run -p 3000:3000 --env-file .env node-login-system
    ```

## Project Structure

*   `src/app.js`: Express app configuration.
*   `src/server.js`: Server entry point (HTTPS).
*   `src/controllers`: Auth logic.
*   `src/models`: Database models.
*   `src/middleware`: Security middleware (Auth, CSRF, RateLimit, Turnstile).
*   `public/`: Static frontend files.
*   `tests/`: Unit and Integration tests.
