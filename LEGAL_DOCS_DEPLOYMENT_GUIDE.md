# Legal Documents Deployment Guide

This guide will help you deploy your Privacy Policy and Terms of Service to a public URL, which is required for Facebook App approval.

## Quick Options

### Option 1: GitHub Pages (Recommended - Free & Fast)

**Step 1: Create a new GitHub repository**
1. Go to https://github.com/new
2. Name it `puntleague-legal` (or any name you prefer)
3. Make it Public
4. Click "Create repository"

**Step 2: Upload your files**
1. Click "uploading an existing file"
2. Drag and drop these files:
   - `docs/privacy.html`
   - `docs/terms.html`
3. Commit the files

**Step 3: Enable GitHub Pages**
1. Go to Settings > Pages
2. Under "Source", select "main" branch
3. Click "Save"
4. Wait 2-3 minutes

**Step 4: Get your URLs**
Your documents will be available at:
- `https://[your-username].github.io/puntleague-legal/privacy.html`
- `https://[your-username].github.io/puntleague-legal/terms.html`

### Option 2: Vercel (Recommended - Professional)

**Step 1: Install Vercel CLI**
```bash
npm install -g vercel
```

**Step 2: Create a deployment directory**
```bash
mkdir puntleague-legal
cd puntleague-legal
cp ../docs/privacy.html ./
cp ../docs/terms.html ./
```

**Step 3: Create vercel.json**
Create a `vercel.json` file:
```json
{
  "version": 2,
  "name": "puntleague-legal",
  "builds": [
    {
      "src": "*.html",
      "use": "@vercel/static"
    }
  ]
}
```

**Step 4: Deploy**
```bash
vercel --prod
```

**Step 5: Get your URLs**
Vercel will give you URLs like:
- `https://puntleague-legal.vercel.app/privacy.html`
- `https://puntleague-legal.vercel.app/terms.html`

### Option 3: Netlify Drop (Easiest)

**Step 1: Go to Netlify Drop**
Visit: https://app.netlify.com/drop

**Step 2: Drag and Drop**
1. Create a folder with your files:
   - `privacy.html`
   - `terms.html`
2. Drag the entire folder to the Netlify Drop page

**Step 3: Get your URLs**
Netlify will give you URLs like:
- `https://[random-name].netlify.app/privacy.html`
- `https://[random-name].netlify.app/terms.html`

### Option 4: Supabase Storage (Use Existing Infrastructure)

**Step 1: Create a public bucket**
```sql
-- Run this in Supabase SQL Editor
INSERT INTO storage.buckets (id, name, public)
VALUES ('legal-docs', 'legal-docs', true);
```

**Step 2: Upload files via Supabase Dashboard**
1. Go to Storage in your Supabase dashboard
2. Select the "legal-docs" bucket
3. Upload `privacy.html` and `terms.html`

**Step 3: Get your URLs**
Your documents will be available at:
- `https://[project-ref].supabase.co/storage/v1/object/public/legal-docs/privacy.html`
- `https://[project-ref].supabase.co/storage/v1/object/public/legal-docs/terms.html`

## Custom Domain (Optional)

If you want professional URLs like `https://legal.puntleague.app`:

1. Buy a domain (if you don't have one)
2. Add DNS records pointing to your hosting service
3. Configure custom domain in your hosting platform:
   - **GitHub Pages**: Settings > Pages > Custom domain
   - **Vercel**: Settings > Domains > Add
   - **Netlify**: Site settings > Domain management > Add custom domain

## Verification

After deployment, verify:
1. Both URLs load correctly in a browser
2. URLs use HTTPS (not HTTP)
3. No authentication is required to view them
4. Files display properly on mobile devices

## Next Steps

Once deployed, copy your URLs and proceed to the Facebook Token Setup Guide to configure your Facebook App.

Your URLs should look like:
- Privacy Policy: `https://your-domain.com/privacy.html`
- Terms of Service: `https://your-domain.com/terms.html`
