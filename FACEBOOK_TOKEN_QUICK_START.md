# Facebook Permanent Token - Quick Start

Get your never-expiring token in 10 minutes.

## Prerequisites
- App ID: `1196247245993897`
- App Secret: (from Facebook dashboard)
- Current 2-hour token

## Fast Track (5 Commands)

Replace placeholders with your actual values:
- `[PROJECT_REF]` = Your Supabase project reference
- `[SHORT_TOKEN]` = Your current 2-hour token
- `[APP_SECRET]` = Your Facebook app secret

### 1. Exchange for 60-day token
```bash
curl -X POST 'https://[PROJECT_REF].supabase.co/functions/v1/facebook-token-exchange?action=exchange' \
  -H 'Content-Type: application/json' \
  -d '{"short_lived_token":"[SHORT_TOKEN]","app_id":"1196247245993897","app_secret":"[APP_SECRET]"}'
```
Copy the `access_token` from response.

### 2. Get page token
```bash
curl -X POST 'https://[PROJECT_REF].supabase.co/functions/v1/facebook-token-exchange?action=pages' \
  -H 'Content-Type: application/json' \
  -d '{"long_lived_token":"[LONG_LIVED_TOKEN]"}'
```
Copy the page `access_token` and `id`.

### 3. Save to database
```bash
curl -X POST 'https://[PROJECT_REF].supabase.co/functions/v1/facebook-token-exchange?action=update' \
  -H 'Content-Type: application/json' \
  -d '{"platform":"facebook","access_token":"[PAGE_TOKEN]","page_id":"[PAGE_ID]","page_name":"Punt League","expires_at":null}'
```

### 4. Switch app to LIVE mode
Go to: https://developers.facebook.com/apps/1196247245993897/
Toggle from "Development" to "LIVE" (top of page)

### 5. Test it
```bash
curl -X POST 'https://[PROJECT_REF].supabase.co/functions/v1/post-to-facebook' \
  -H 'Content-Type: application/json' \
  -d '{"insight_id":"[ANY_NEWS_ID]","custom_message":"Token test!"}'
```

## Critical Steps

1. **Deploy legal docs first** (if not done):
   - Upload `docs/privacy.html` and `docs/terms.html` to GitHub Pages
   - Add URLs to Facebook App settings

2. **Switch to LIVE mode** (Step 4 above):
   - This is REQUIRED for permanent tokens
   - Without this, token still expires

3. **Verify in database**:
```sql
SELECT platform, page_name, token_type, token_last_validated
FROM social_media_credentials
WHERE platform = 'facebook';
```

## Done!

Your token now lasts forever (as long as app stays in Live mode and you remain page admin).

## Full Guide

For detailed explanations, see: `FACEBOOK_PERMANENT_TOKEN_SETUP.md`
