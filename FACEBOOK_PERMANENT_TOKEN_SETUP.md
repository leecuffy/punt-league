# Facebook Permanent Access Token Setup Guide

This guide walks you through getting a never-expiring Facebook Page access token for your Punt League app.

## Overview

Currently your Facebook token expires every 2 hours. This guide will help you:
1. Deploy legal documents to public URLs
2. Configure your Facebook App properly
3. Exchange your short-lived token for a permanent page token
4. Set up automated token monitoring

**Time Required**: 1-2 hours
**Difficulty**: Intermediate

## Prerequisites

- Facebook App ID: `1196241245993897`
- Facebook App Secret: (from your screenshot - click "Show")
- Admin access to your Facebook Page
- Access to your Supabase project

## Step 1: Deploy Legal Documents (15 minutes)

Your Facebook App requires public URLs for Privacy Policy and Terms of Service.

**Quick Deploy with GitHub Pages:**

1. Create a new public GitHub repository named `puntleague-legal`
2. Upload these files from your project:
   - `docs/privacy.html`
   - `docs/terms.html`
3. Enable GitHub Pages: Settings > Pages > Source: main branch
4. Wait 2-3 minutes for deployment

Your URLs will be:
- `https://[username].github.io/puntleague-legal/privacy.html`
- `https://[username].github.io/puntleague-legal/terms.html`

**Alternative options**: See `LEGAL_DOCS_DEPLOYMENT_GUIDE.md` for Vercel, Netlify, or Supabase Storage.

## Step 2: Deploy Data Deletion Endpoint (10 minutes)

Facebook requires a data deletion callback URL.

**Deploy the Edge Function:**

The function is already created at `supabase/functions/facebook-data-deletion/index.ts`

1. Go to your Supabase Dashboard
2. Navigate to Edge Functions
3. The function should already be deployed
4. Your deletion URL is:
   ```
   https://[project-ref].supabase.co/functions/v1/facebook-data-deletion
   ```

**Test it works:**
```bash
curl https://[project-ref].supabase.co/functions/v1/facebook-data-deletion
```
Should return an HTML form.

## Step 3: Configure Facebook App (15 minutes)

Now update your Facebook App settings:

1. Go to https://developers.facebook.com/apps/1196241245993897/settings/basic/

2. Fill in required fields:
   - **App Domains**: `puntleague.app` (your production domain)
   - **Privacy Policy URL**: Your GitHub Pages URL from Step 1
   - **Terms of Service URL**: Your GitHub Pages URL from Step 1
   - **User Data Deletion**: Your Supabase function URL from Step 2
   - **App Icon**: Upload a 1024x1024 PNG icon
   - **Namespace**: `puntleagueauto` (unique identifier)

3. Click "Save Changes"

4. Verify all fields show green checkmarks

## Step 4: Get Your Current Short-Lived Token (5 minutes)

If you don't already have your current 2-hour token:

1. Go to https://developers.facebook.com/tools/explorer/
2. Select your app "PuntLeague Auto-Post"
3. Click "Get User Access Token"
4. Select permissions:
   - `pages_manage_posts`
   - `pages_read_engagement`
   - `pages_show_list`
5. Click "Generate Access Token"
6. Copy the token (starts with `EAAQ...`)

**Important**: This token expires in 2 hours, so do the next steps immediately.

## Step 5: Exchange for Long-Lived User Token (5 minutes)

Use the Supabase Edge Function to exchange tokens:

```bash
curl -X POST 'https://[project-ref].supabase.co/functions/v1/facebook-token-exchange?action=exchange' \
  -H 'Content-Type: application/json' \
  -d '{
    "short_lived_token": "EAAQ...[your-2-hour-token]",
    "app_id": "1196241245993897",
    "app_secret": "[your-app-secret]"
  }'
```

**Response:**
```json
{
  "access_token": "EAAQ...[long-lived-token]",
  "token_type": "bearer",
  "expires_in": 5184000
}
```

Copy the `access_token` value. This token lasts 60 days.

## Step 6: Get Permanent Page Token (5 minutes)

Use the long-lived user token to get your page token:

```bash
curl -X POST 'https://[project-ref].supabase.co/functions/v1/facebook-token-exchange?action=pages' \
  -H 'Content-Type: application/json' \
  -d '{
    "long_lived_token": "EAAQ...[long-lived-token-from-step-5]"
  }'
```

**Response:**
```json
{
  "data": [
    {
      "access_token": "EAAQ...[page-token]",
      "category": "Sports",
      "name": "Punt League",
      "id": "123456789",
      "tasks": ["ANALYZE", "CREATE_CONTENT", "MODERATE", "MANAGE"]
    }
  ]
}
```

Copy the `access_token` and `id` from your page.

## Step 7: Switch App to Live Mode (CRITICAL - 5 minutes)

**This step is essential** for tokens to become permanent:

1. Go to https://developers.facebook.com/apps/1196241245993897/
2. Look for the mode toggle at the top
3. Click the toggle switch from "Development" to "Live"
4. Confirm the switch

**Without this step, your page token will still expire!**

## Step 8: Update Database (5 minutes)

Store the permanent page token:

```bash
curl -X POST 'https://[project-ref].supabase.co/functions/v1/facebook-token-exchange?action=update' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer [your-supabase-anon-key]' \
  -d '{
    "platform": "facebook",
    "access_token": "EAAQ...[page-token-from-step-6]",
    "page_id": "123456789",
    "page_name": "Punt League",
    "expires_at": null
  }'
```

**Response:**
```json
{
  "success": true,
  "action": "updated",
  "id": "uuid-here"
}
```

## Step 9: Verify Token Works (5 minutes)

Test posting to Facebook:

```bash
curl -X POST 'https://[project-ref].supabase.co/functions/v1/post-to-facebook' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer [your-supabase-anon-key]' \
  -d '{
    "insight_id": "[any-news-insight-id]",
    "custom_message": "Test post from permanent token! 🎉"
  }'
```

Check your Facebook Page to see if the post appeared.

## Step 10: Monitor Token Health (Optional)

Check your token status anytime:

**Via SQL:**
```sql
SELECT * FROM get_facebook_token_health();
```

**Via API:**
```bash
curl -X POST 'https://[project-ref].supabase.co/functions/v1/facebook-token-exchange?action=validate' \
  -H 'Content-Type: application/json' \
  -d '{
    "access_token": "EAAQ...[your-page-token]"
  }'
```

## Alternative: System User Method (Advanced)

For enterprise-grade setup with zero maintenance:

1. Create a Facebook Business Manager account
2. Add your Facebook Page to Business Manager
3. Create a System User: Business Settings > Users > System Users
4. Assign System User as Page Admin
5. Generate token with these permissions:
   - `pages_manage_posts`
   - `pages_read_engagement`
6. System User tokens never expire by default
7. Update your database with the System User token

**Benefits:**
- Never expires (no 60-day refresh needed)
- More reliable for business use
- Better for multiple admins
- Recommended for production apps

## Troubleshooting

### Token Exchange Failed
- Verify your App Secret is correct
- Ensure the short-lived token hasn't expired (must use within 2 hours)
- Check that you selected the right app in Graph API Explorer

### Token Still Expires
- **Most Common**: You forgot to switch app to Live mode (Step 7)
- Verify app is in Live mode in Facebook Developer Dashboard
- Page tokens only become permanent when app is Live

### Posts Not Publishing
- Verify token is valid: Run the validation endpoint
- Check the page ID matches your actual Facebook Page
- Ensure your user is still an admin of the page
- Check Supabase logs for detailed error messages

### Data Deletion URL Not Working
- Ensure the Edge Function is deployed
- Test the URL in a browser (should show HTML form)
- Verify the URL uses HTTPS
- Check Supabase function logs for errors

## Automated Monitoring

Your system now includes:

1. **Weekly Validation**: Cron job runs every Sunday at 2 AM UTC
2. **Health Dashboard**: View token status anytime
3. **Validation History**: All checks logged to `facebook_token_validations` table
4. **Alerts**: Set up email notifications for token issues (optional)

**View token health:**
```sql
SELECT
  page_name,
  is_valid,
  days_until_expiry,
  last_validated,
  needs_refresh
FROM get_facebook_token_health();
```

## Success Checklist

- [ ] Legal documents deployed to public HTTPS URLs
- [ ] Data deletion endpoint deployed and accessible
- [ ] Facebook App configured with all required fields
- [ ] App switched to Live mode
- [ ] Permanent page token obtained
- [ ] Token stored in database
- [ ] Test post successful
- [ ] Token validation passing
- [ ] Automated monitoring active

## What You've Achieved

- **No more 2-hour expiration**: Your token now lasts forever
- **Automated monitoring**: Weekly health checks
- **Facebook compliance**: All required endpoints configured
- **Production ready**: App in Live mode
- **Professional setup**: Legal docs publicly accessible

## Next Steps

1. Test automated posting with the new token
2. Set up monitoring alerts (optional)
3. Consider upgrading to System User for enterprise use
4. Document your token management process

## Support

If you encounter issues:
1. Check Supabase Edge Function logs
2. Verify Facebook App is in Live mode
3. Validate token using the validation endpoint
4. Review error messages in `facebook_token_validations` table

Your token should now never expire as long as:
- Your app remains in Live mode
- You maintain admin access to the page
- The app permissions aren't revoked
