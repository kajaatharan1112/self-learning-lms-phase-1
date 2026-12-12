# Google sign-in setup (step by step)

This guide connects **Google sign-in** to our Supabase project. You only do it once.
It takes about 15–20 minutes. You need the Google account you will use as the **teacher**.

Values you will need (already filled in for our project):

| What | Value |
| --- | --- |
| Supabase project ref | `<PROJECT_REF>` |
| Supabase URL | `https://<PROJECT_REF>.supabase.co` |
| Google callback URL (copy exactly) | `https://<PROJECT_REF>.supabase.co/auth/v1/callback` |
| Local app address | `http://localhost:5173` |

> **Never** paste the Google *Client Secret* into chat, into a file in this repository, or into
> GitHub. It goes only into the Supabase dashboard (step 5).

---

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and sign in with the teacher Google account.
2. At the top, click the **project picker** (next to the "Google Cloud" logo) → **New project**.
3. Project name: `self-learning-lms`. Leave "Location" as is. Click **Create**.
4. Wait a few seconds, then make sure the new project is selected in the project picker.

## 2. Set up the OAuth consent screen ("Google Auth Platform")

This is the screen students see when they click "Sign in with Google".

1. In the left menu (☰) go to **APIs & Services → OAuth consent screen**
   (Google may call this **Google Auth Platform**). Click **Get started**.
2. **App information**
   - App name: `Self-Learning LMS`
   - User support email: your Gmail
   - Click **Next**.
3. **Audience**: choose **External** (students use their own Gmail accounts). Click **Next**.
4. **Contact information**: your Gmail. Click **Next**.
5. Tick the agreement box → **Continue** → **Create**.
6. Go to **Data access** (or "Scopes") → **Add or remove scopes**. Tick **only** these three:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`

   Click **Update**, then **Save**. Do not add any other scope — these three are "non-sensitive",
   so Google does not need to review the app.
7. Go to **Audience** → under *Publishing status* click **Publish app** → **Confirm**.
   The status must say **In production**.
   - Why: while the app is in *Testing*, only up to 100 manually added test users can sign in,
     and their sign-in expires every 7 days. In production, any Google account can sign in.
   - Because we use only the three basic scopes, publishing does not need Google verification.
     (Students may still see the app name without a logo; that is normal.)

## 3. Create the OAuth client (Client ID + Secret)

1. Go to **APIs & Services → Credentials** (or **Google Auth Platform → Clients**).
2. Click **Create credentials → OAuth client ID** (or **Create client**).
3. Application type: **Web application**. Name: `Supabase LMS`.
4. **Authorized JavaScript origins** → **Add URI**, add both:
   - `http://localhost:5173`
   - `https://<PROJECT_REF>.supabase.co`
5. **Authorized redirect URIs** → **Add URI**, add exactly:
   - `https://<PROJECT_REF>.supabase.co/auth/v1/callback`

   (This is Supabase's address, **not** our app's address. Google sends the user back to Supabase,
   and Supabase then sends them to our app's `/auth/callback` page.)
6. Click **Create**. A box shows your **Client ID** and **Client secret**.
   Keep this tab open (or click **Download JSON** and keep the file somewhere private, outside
   this project folder).

## 4. (Later) when the Vercel site exists

When the app is deployed, add its address too:

- Google → your OAuth client → **Authorized JavaScript origins**: `https://<your-app>.vercel.app`
- Supabase → **Authentication → URL Configuration → Redirect URLs**:
  `https://<your-app>.vercel.app/auth/callback**` (keep the `**` so the `?next=` return path
  survives), and set **Site URL** to the Vercel address.

## 5. Paste the keys into Supabase

1. Open <https://supabase.com/dashboard/project/<PROJECT_REF>/auth/providers>
   (Dashboard → project **self-learning-lms-phase-1** → **Authentication** → **Sign In / Providers**).
2. Click **Google**.
3. Turn on **Enable Sign in with Google**.
4. **Client IDs**: paste the Client ID (looks like `123456-abc.apps.googleusercontent.com`).
5. **Client Secret (for OAuth)**: paste the Client secret.
6. Check that the **Callback URL (for OAuth)** shown there is
   `https://<PROJECT_REF>.supabase.co/auth/v1/callback` — the same one you gave Google.
7. Click **Save**.

Already configured for you (no action needed) under **Authentication → URL Configuration**:

- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173/auth/callback**` (dev) and
  `http://localhost:4173/auth/callback**` (preview). The `**` lets `?next=/some/page` through.

## 6. Check that it works

1. Start the app locally (`npm run dev`) and open <http://localhost:5173>.
2. Click **Sign in with Google**, choose the teacher account, accept.
3. You should come back to the app signed in.
4. In Supabase → **Table Editor → profiles** you should now see one row with your email,
   name, picture and `role = teacher`.
5. Sign in with a different Gmail (e.g. a student's): their row shows `role = student`.

### If something goes wrong

| Error | Fix |
| --- | --- |
| `redirect_uri_mismatch` (Google page) | The redirect URI in step 3.5 must be exactly `https://<PROJECT_REF>.supabase.co/auth/v1/callback` — no extra `/`, `https`, not `http`. |
| "Access blocked: app has not completed verification" / only some accounts work | The app is still in *Testing*: do step 2.7 (Publish app). |
| Back on the app but not signed in, or "redirect URL not allowed" | `http://localhost:5173/auth/callback**` must be in Supabase **Redirect URLs** (with the `**`). |
| Signed in but `role` is `student` for the teacher | The teacher email in `public.teacher_emails` must match the Google account exactly. Fix it in the SQL editor: `insert into public.teacher_emails (email) values ('you@gmail.com');` — the role updates automatically. |
| "Unsupported provider: provider is not enabled" | Step 5.3 (Enable) and Save were not done. |
