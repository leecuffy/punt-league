# Enable Ads Command

When you're ready to enable ads, run this SQL command in your Supabase SQL Editor:

```sql
UPDATE system_settings
SET value = 'true'
WHERE key = 'mandatory_bet_ads_enabled';
```

This will re-enable the mandatory bet ads system that was previously disabled.

**Note:** Before running this command, make sure you:
1. Have exported your project from Expo Go
2. Have added the RevenueCat SDK or your preferred ad provider
3. Have configured your ad units and providers
4. Are testing on a physical device or emulator with native modules support
