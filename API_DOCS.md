# 安全登录系统开放平台 API 文档 (v1.0)

本文档提供了安全登录系统的完整 API 参考，适用于：
1. **前端开发者**：对接本站的基础登录、注册及个人中心功能。
2. **第三方开发者**：希望通过 OAuth 2.0 协议接入本站账号体系的应用开发者。

---

## 1. 概览 (Overview)

### 1.1 基础信息
- **服务根地址**: `https://localhost:3000`
- **通信协议**: 强制 HTTPS
- **数据格式**: `application/json` (请求与响应)
- **字符编码**: UTF-8

### 1.2 接口模块划分
| 模块 | 基础路径 | 描述 | 鉴权方式 |
| :--- | :--- | :--- | :--- |
| **基础认证** | `/api/auth` | 注册、登录、注销、个人信息 | Cookie (JWT) + CSRF |
| **开发者平台** | `/api/developer` | OAuth 应用管理 (Client ID/Secret) | Cookie (JWT) + CSRF |
| **OAuth 2.0** | `/api/oauth` | 开放授权接口 (Authorize/Token) | OAuth 2.0 标准流程 |

### 1.3 通用响应格式
所有 API 接口（OAuth 标准接口除外）通常包含 `success` 和 `message` 字段。具体业务数据（如 `user`、`client`）通常直接位于根对象或 `data` 对象中，具体结构请参考各接口定义。

**成功响应 (HTTP 200/201)**
```json
{
  "success": true,
  "message": "操作成功",
  "user": { ... }, // 示例：具体业务字段
  "token": "..."   // 示例
}
```

**失败响应 (HTTP 4xx/5xx)**
```json
{
  "success": false,
  "message": "错误描述信息",
  "error_code": "OPTIONAL_CODE", // 可选，错误代码
  "feedback": { ... } // 可选，如密码强度建议
}
```

---

## 2. 安全机制与鉴权

### 2.1 CSRF 防护
本系统对所有 **非 GET 请求** (POST, PUT, DELETE) 开启了 CSRF 防护。
- **获取 Token**: 调用 `GET /api/auth/csrf-token`
- **使用 Token**: 在请求头中添加 `CSRF-Token: <token_value>`

### 2.2 频率限制 (Rate Limiting)
为了防止滥用，API 设有访问频率限制：
- **登录接口**: 单 IP 100 次 / 15 分钟
- **全局接口**: 单 IP 1000 次 / 15 分钟
- **触发限制**: 返回 HTTP 429 Too Many Requests

### 2.3 Cloudflare Turnstile
注册和登录接口集成了 Cloudflare Turnstile 人机验证。前端需引入 Turnstile SDK，获取 `token` 后提交给后端。

---

## 3. 基础认证 API (`/api/auth`)

用于构建网站的前端页面（登录、注册、个人中心）。

### 3.1 获取 CSRF Token
在应用初始化时调用，用于后续的写操作。

- **Endpoint**: `GET /csrf-token`
- **Response**:
  ```json
  { "csrfToken": "J8s9...x7z" }
  ```

### 3.2 用户注册
- **Endpoint**: `POST /register`
- **Headers**: `CSRF-Token`
- **Body**:
  | 字段 | 类型 | 必填 | 描述 |
  | :--- | :--- | :--- | :--- |
  | `username` | string | 是 | 用户名 (唯一) |
  | `email` | string | 是 | 邮箱地址 (唯一) |
  | `password` | string | 是 | 密码 (需通过强度检测) |
- **Response**:
  - `201 Created`: 注册成功，自动登录。
  - `400 Bad Request`: 参数错误或密码太弱（返回 `feedback` 对象包含改进建议）。

### 3.3 用户登录
- **Endpoint**: `POST /login`
- **Headers**: `CSRF-Token`
- **Body**:
  | 字段 | 类型 | 必填 | 描述 |
  | :--- | :--- | :--- | :--- |
  | `username` | string | 是 | 用户名 |
  | `password` | string | 是 | 密码 |
  | `cf-turnstile-response` | string | 是 | 前端 Turnstile 组件生成的 Token |
  | `redirectUrl` | string | 否 | 登录成功后期望跳转的地址 |
- **Response**:
  - `200 OK`: 登录成功，Cookie 中写入 `token`。响应体包含：
    ```json
    {
      "success": true,
      "message": "登录成功",
      "token": "eyJhbG...",
      "user": { "id": 1, "username": "admin" },
      "redirectUrl": "/profile.html" // 如果请求中提供了 redirectUrl
    }
    ```
  - `429 Too Many Requests`: 尝试次数过多。

### 3.4 获取当前用户信息
- **Endpoint**: `GET /me`
- **Headers**: 需携带登录 Cookie
- **Response**:
  ```json
  {
    "success": true,
    "user": {
      "id": 1,
      "username": "admin",
      "email": "admin@example.com",
      "createdAt": "2023-01-01T00:00:00Z",
      "lastLogin": "2023-01-02T12:00:00Z"
    }
  }
  ```

### 3.5 账户安全操作
所有敏感操作均需验证当前密码。

#### 修改邮箱
- **Endpoint**: `PUT /email`
- **Body**: `{ "newEmail": "new@test.com", "password": "current_password" }`

#### 修改密码
- **Endpoint**: `PUT /password`
- **Body**: `{ "currentPassword": "old_pass", "newPassword": "new_strong_pass" }`

#### 注销账户
- **Endpoint**: `DELETE /account`
- **Body**: `{ "password": "current_password" }`

### 3.6 API 专属登录 (独立会话)
用于 API 授权流程的独立登录接口，与后台管理系统会话隔离。

- **Endpoint**: `POST /api-login`
- **Headers**: `CSRF-Token`
- **Body**:
  | 字段 | 类型 | 必填 | 描述 |
  | :--- | :--- | :--- | :--- |
  | `username` | string | 是 | 用户名 |
  | `password` | string | 是 | 密码 |
  | `cf-turnstile-response` | string | 是 | 前端 Turnstile 组件生成的 Token |
- **Response**:
  - `200 OK`: 登录成功，Cookie 中写入 `api_token` (与普通 `token` 隔离)。
    ```json
    {
      "success": true,
      "message": "API 登录成功",
      "token": "eyJhbG...", // JWT Token
      "user": { "id": 1, "username": "admin" }
    }
    ```
  - `401 Unauthorized`: 认证失败。

---

## 4. 开发者 API (`/api/developer`)

用于管理 OAuth 2.0 应用 (Client)。需先通过基础认证登录。

### 4.1 获取应用列表
- **Endpoint**: `GET /clients`
- **Response**:
  ```json
  {
    "success": true,
    "clients": [
      {
        "id": "uuid...",
        "name": "My Blog App",
        "clientId": "7f8a...",
        "redirectUris": ["https://blog.com/callback"]
      }
    ]
  }
  ```

### 4.2 创建应用
- **Endpoint**: `POST /clients`
- **Headers**: `CSRF-Token`
- **Body**:
  | 字段 | 类型 | 必填 | 描述 |
  | :--- | :--- | :--- | :--- |
  | `name` | string | 是 | 应用名称 |
  | `redirectUris` | array | 是 | 回调地址列表 |
  | `activationCode` | string | 否 | 激活码 (创建第 2 个及以上应用时必填) |
- **Response**:
  包含 `clientSecret`。**注意：Secret 仅在创建时返回一次，请立即保存。**

### 4.3 重置 Client Secret
- **Endpoint**: `POST /clients/secret`
- **Body**: `{ "clientId": "..." }`
- **Response**: 返回新的 `clientSecret`，旧密钥立即失效。

### 4.4 删除应用
- **Endpoint**: `DELETE /clients`
- **Headers**: `CSRF-Token`
- **Body**: `{ "clientId": "..." }`
- **Response**:
  ```json
  {
    "success": true,
    "message": "应用已删除"
  }
  ```

---

## 5. OAuth 2.0 接入指南 (`/api/oauth`)

本系统实现了 OAuth 2.0 **授权码模式 (Authorization Code Grant)**，这是最安全的授权方式，适用于服务器端应用。

### 接入流程图
```
用户浏览器          第三方应用服务器          本站认证服务器
    |                     |                       |
    |---1. 请求登录------>|                       |
    |                     |                       |
    |<--2. 重定向至本站---|                       |
    | (携带 client_id 等) |                       |
    |                     |                       |
    |---3. 用户同意授权-->|                       |
    |                     |                       |
    |<--4. 重定向回应用---|                       |
    | (携带 code 参数)    |                       |
    |-------------------->|                       |
    |                     |---5. 后台用 code 换 token --->|
    |                     |<--6. 返回 Access Token -------|
    |                     |                       |
    |                     |---7. 用 Token 获取用户信息--->|
    |                     |<--8. 返回 User Profile -------|
    |                     |                       |
```

### 步骤 1: 引导用户授权
将用户浏览器重定向到以下地址：

```http
GET /api/oauth/authorize?
  response_type=code
  &client_id=YOUR_CLIENT_ID
  &redirect_uri=YOUR_REGISTERED_CALLBACK_URI
  &state=RANDOM_SECURITY_STRING
```

| 参数 | 描述 |
| :--- | :--- |
| `response_type` | 固定为 `code` |
| `client_id` | 您在开发者中心申请的 Client ID |
| `redirect_uri` | 授权成功后的回调地址 (必须与后台配置一致) |
| `state` | 随机字符串，用于防止 CSRF 攻击 |

### 步骤 2: 接收授权码
用户同意后，浏览器将跳转回您的 `redirect_uri`：

```
https://your-app.com/callback?code=AUTH_CODE_XYZ&state=RANDOM_SECURITY_STRING
```

### 3. 换取 Access Token
在您的**后端服务器**发起请求（切勿在前端操作，以免泄露 Secret）。

- **Endpoint**: `POST /api/oauth/token`
- **Content-Type**: `application/json`
- **Body**:
  ```json
  {
    "grant_type": "authorization_code",
    "code": "AUTH_CODE_XYZ", // 上一步获取的 code
    "client_id": "YOUR_CLIENT_ID",
    "client_secret": "YOUR_CLIENT_SECRET",
    "redirect_uri": "YOUR_REGISTERED_CALLBACK_URI"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "access_token": "eyJhbG...", // JWT 格式的令牌
    "token_type": "Bearer",
    "expires_in": 3600 // 有效期 (秒)
  }
  ```

### 4. 获取用户信息
使用 Access Token 获取用户资料。

- **Endpoint**: `GET /api/oauth/userinfo`
- **Headers**: `Authorization: Bearer <access_token>`
- **Response**:
  ```json
  {
    "sub": 1, // 用户唯一 ID
    "name": "user123", // 用户名
    "email": "user@example.com",
    "email_verified": true
  }
  ```

---

## 6. 错误代码参考

| HTTP 状态码 | 描述 | 可能原因 |
| :--- | :--- | :--- |
| `400 Bad Request` | 请求错误 | 参数缺失、格式错误、Redirect URI 不匹配 |
| `401 Unauthorized` | 未授权 | Token 无效/过期、Client Secret 错误 |
| `403 Forbidden` | 禁止访问 | Token 权限不足、CSRF 校验失败 |
| `404 Not Found` | 未找到 | 请求的资源（用户/应用）不存在 |
| `429 Too Many Requests` | 频率限制 | 请求过于频繁，请稍后重试 |
| `500 Internal Server Error` | 服务器错误 | 系统内部异常 |

## 7. 客户端示例 (Node.js)

```javascript
const axios = require('axios');

const CLIENT_ID = '...';
const CLIENT_SECRET = '...';
const REDIRECT_URI = 'http://localhost:8080/callback';
const AUTH_SERVER = 'https://localhost:3000';

// 1. 获取 Token
async function getAccessToken(code) {
  const response = await axios.post(`${AUTH_SERVER}/api/oauth/token`, {
    grant_type: 'authorization_code',
    code,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    redirect_uri: REDIRECT_URI
  });
  return response.data.access_token;
}

// 2. 获取用户信息
async function getUserInfo(token) {
  const response = await axios.get(`${AUTH_SERVER}/api/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return response.data;
}
```
