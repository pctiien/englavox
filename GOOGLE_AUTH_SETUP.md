# GOOGLE_AUTH_SETUP.md — Setting up Google OAuth 2.0 for the Backend

The backend verifies a **Google ID token** sent by the client. It does not run the
OAuth redirect flow itself — the frontend (or Postman) obtains the ID token and
posts it to `POST /api/v1/auth/google`.

```
[Frontend] Google Sign-In SDK --> id_token
     └── POST /api/v1/auth/google { idToken, deviceFingerprint }
           └── backend verifies id_token, creates user, returns access_token
               + HttpOnly refresh_token cookie (path /api/v1/auth)
```

---

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and create (or select) a project.
2. Go to **APIs & Services → OAuth consent screen** and configure it:
   - User type: **External**
   - App name, support email, developer email
   - Add the scope `openid`, `email`, `profile`
   - Add your test accounts under **Test users** while the app is in Testing mode.

## 2. Create an OAuth client ID

1. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Choose the application type depending on your client:
   - **Web app**: add **Authorized JavaScript origins** e.g. `http://localhost:5173`
     and **Authorized redirect URIs** if you use the redirect flow.
   - **iOS / Android**: create the platform-specific client.
3. Copy the **Client ID** (looks like
   `1234567890-abcdefg.apps.googleusercontent.com`). You do **not** need the client
   secret for ID-token verification.

## 3. Configure the backend

Set the client ID in `.env`:

```dotenv
GOOGLE_CLIENT_ID=1234567890-abcdefg.apps.googleusercontent.com
```

The backend reads it via `app.google.client-id` (`application.yml`). On every login it
calls Google's `https://oauth2.googleapis.com/tokeninfo?id_token=...` and:

- rejects the token if `aud` does not equal `GOOGLE_CLIENT_ID` (when configured),
- requires `email_verified = true`,
- stores `sub` as `users.google_sub_id` and `email` as `users.email`.

> If you leave `GOOGLE_CLIENT_ID` empty, the audience check is skipped. That is fine
> for local Postman testing but must be set in production.

Restart the backend after changing `.env`.

## 4. Get an ID token for testing

### Option A — From the frontend (real flow)

Use Google Identity Services (GSI) in the browser to get an `id_token`, then post it:

```html
<script src="https://accounts.google.com/gsi/client" async defer></script>
<script>
  google.accounts.id.initialize({
    client_id: "1234567890-abcdefg.apps.googleusercontent.com",
    callback: async (response) => {
      await fetch("http://localhost:8080/api/v1/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          idToken: response.credential,
          deviceFingerprint: "my-device-fingerprint"
        })
      });
    }
  });
</script>
```

### Option B — From Postman / curl (manual)

You can get a test ID token from the OAuth 2.0 Playground:

1. Open <https://developers.google.com/oauthplayground/>
2. Gear icon → **Use your own OAuth credentials** → paste your Client ID/secret.
3. Scope: `openid`, `email`, `profile` → **Authorize APIs** → sign in →
   **Exchange authorization code for tokens**.
4. Copy the `id_token`.

Then:

```bash
curl -X POST http://localhost:8080/api/v1/auth/google \
  -H "Content-Type: application/json" \
  -d '{
    "idToken": "<ID_TOKEN>",
    "deviceFingerprint": "test-device"
  }'
```

Response contains `access_token` (valid 15 minutes) and sets an HttpOnly
`refresh_token` cookie scoped to `/api/v1/auth`.

## 5. Using the token

- Protected endpoints: `Authorization: Bearer <access_token>`.
- Renew before expiry: `POST /api/v1/auth/refresh` (sends the cookie, `credentials: include`;
  returns a new access token and rotates the cookie).
- Log out: `POST /api/v1/auth/logout`.

## 6. Anti-abuse behavior

- On first login the backend records `device_fingerprint` (from the request body) and
  `signup_ip` (from `X-Forwarded-For` or the socket address).
- If more than **2** existing accounts share the same fingerprint or IP, the new user gets
  `trial_ends_at = now()` (no 3-day trial). Otherwise they get a 3-day trial.

## 7. Common errors

| Response | Meaning |
| :--- | :--- |
| `400 Missing Google ID token` | Empty `idToken`. |
| `401 Google ID token audience mismatch` | The token was issued for a different `GOOGLE_CLIENT_ID` (or `.env` not reloaded). |
| `401 Invalid Google ID token` | The token is expired/malformed, or tokeninfo returned an error. |
| `401 Google email is not verified` | Google account has no verified email. |
| `403 This account has been suspended` | The user is banned (`is_banned = true`). |

## 8. Production notes

- Set `JWT_COOKIE_SECURE=true` when serving over HTTPS so the refresh cookie is
  `Secure`.
- Restrict `CORS_ALLOWED_ORIGINS` to your real frontend origin(s).
- Keep `GOOGLE_CLIENT_ID` set so the audience check is always enforced.
