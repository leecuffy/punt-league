# How to Host Your Legal Documents

You need to make your Privacy Policy and Terms of Service accessible via public URLs. Here are 3 easy options:

---

## OPTION 1: GitHub Pages (FREE - RECOMMENDED) ⭐

**Time:** 10 minutes | **Cost:** Free | **Difficulty:** Easy

### Steps:

1. **Create a GitHub account** (if you don't have one)
   - Go to https://github.com
   - Sign up for free

2. **Create a new repository**
   - Click "+" in top right → "New repository"
   - Name: `puntleague-legal` (or any name)
   - Set to "Public"
   - Check "Add a README file"
   - Click "Create repository"

3. **Upload the HTML files**
   - In your new repository, click "Add file" → "Upload files"
   - Drag and drop these files from the `docs/` folder:
     - `privacy.html`
     - `terms.html`
   - Click "Commit changes"

4. **Enable GitHub Pages**
   - Go to repository Settings
   - Scroll to "Pages" section (left sidebar)
   - Under "Source", select "Deploy from a branch"
   - Select branch: "main" and folder: "/ (root)"
   - Click "Save"
   - Wait 1-2 minutes for deployment

5. **Get your URLs**
   Your documents will be available at:
   ```
   https://YOUR-USERNAME.github.io/puntleague-legal/privacy.html
   https://YOUR-USERNAME.github.io/puntleague-legal/terms.html
   ```

6. **Update app.json**
   Replace the placeholder URLs with your actual GitHub Pages URLs.

---

## OPTION 2: Netlify Drop (FREE)

**Time:** 5 minutes | **Cost:** Free | **Difficulty:** Very Easy

### Steps:

1. **Go to Netlify Drop**
   - Visit https://app.netlify.com/drop

2. **Drag and drop the docs folder**
   - Drag the entire `docs/` folder onto the page
   - Netlify will automatically deploy

3. **Get your URLs**
   Netlify will give you a URL like:
   ```
   https://random-name-123456.netlify.app/privacy.html
   https://random-name-123456.netlify.app/terms.html
   ```

4. **Optional: Custom domain**
   - You can change the random name in Netlify settings
   - Or connect a custom domain if you own one

5. **Update app.json**
   Replace with your Netlify URLs.

---

## OPTION 3: Vercel (FREE)

**Time:** 10 minutes | **Cost:** Free | **Difficulty:** Easy

### Steps:

1. **Create Vercel account**
   - Go to https://vercel.com
   - Sign up with GitHub (recommended)

2. **Deploy via command line**
   ```bash
   npm install -g vercel
   cd docs/
   vercel
   ```

3. **Follow prompts**
   - Login to Vercel
   - Confirm deployment
   - Get your URLs

4. **Your URLs will be:**
   ```
   https://your-project.vercel.app/privacy.html
   https://your-project.vercel.app/terms.html
   ```

5. **Update app.json**
   Replace with your Vercel URLs.

---

## OPTION 4: Your Own Domain (If you have one)

**Time:** 15 minutes | **Cost:** Domain cost (~$10-15/year) | **Difficulty:** Medium

If you own `puntleague.app` or similar:

1. **Upload to your web host**
   - Use FTP, cPanel, or your hosting provider's file manager
   - Upload `privacy.html` and `terms.html` to public directory

2. **Your URLs:**
   ```
   https://puntleague.app/privacy.html
   https://puntleague.app/terms.html
   ```

3. **Update app.json**

---

## After Hosting: Update app.json

Once you have your URLs, update `app.json`:

```json
{
  "expo": {
    "name": "Punt League",
    "slug": "punt-league",
    "version": "1.0.0",
    "privacy": "https://YOUR-USERNAME.github.io/puntleague-legal/privacy.html",
    "ios": {
      "bundleIdentifier": "com.puntleague.app",
      "infoPlist": {
        "NSPrivacyPolicyURL": "https://YOUR-USERNAME.github.io/puntleague-legal/privacy.html"
      }
    },
    "android": {
      "package": "com.puntleague.app",
      "privacyPolicy": "https://YOUR-USERNAME.github.io/puntleague-legal/privacy.html"
    }
  }
}
```

**Also add to your App Store Connect listing:**
- Privacy Policy URL: [Your URL]
- Terms of Service URL: [Your URL]

---

## Testing Your URLs

Before submitting to stores, test:

1. **Open URLs in browser** - Make sure they load
2. **Check on mobile** - Make sure they're readable
3. **Test both URLs** - Privacy and Terms
4. **Verify HTTPS** - URLs must start with `https://`

---

## Recommended: GitHub Pages

**Why we recommend GitHub Pages:**
- ✅ Completely free
- ✅ Easy to update (just edit files in GitHub)
- ✅ Reliable (99.9% uptime)
- ✅ Automatic HTTPS
- ✅ Version control (track changes)
- ✅ Professional looking URLs

---

## Quick Checklist

- [ ] Choose hosting option
- [ ] Upload `privacy.html` and `terms.html`
- [ ] Get your public URLs
- [ ] Test URLs in browser
- [ ] Update app.json with URLs
- [ ] Add URLs to App Store Connect
- [ ] Add URLs to Google Play Console

---

## Need Help?

If you get stuck:
1. GitHub Pages guide: https://pages.github.com
2. Netlify docs: https://docs.netlify.com
3. Vercel docs: https://vercel.com/docs

---

**Estimated time: 10-15 minutes total** ⏱️

Once this is done, you're ready to move to Step 2 (Creating developer accounts)!
