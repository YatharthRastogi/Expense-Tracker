# Google Drive Integration Setup Guide

## Steps to Enable Google Drive Backup

### 1. Create Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project:
   - Click "Select a Project" → "New Project"
   - Enter project name "Expense Tracker"
   - Click "Create"

3. Enable Google Drive API:
   - Go to "APIs & Services" → "Library"
   - Search for "Google Drive API"
   - Click "Enable"

4. Create OAuth Client ID:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - Choose "Web application"
   - Add authorized JavaScript origins: `http://localhost:*` and your deployment URL
   - Add authorized redirect URIs: same URLs
   - Click "Create"
   - Copy the **Client ID** (not the secret)

### 2. Add Client ID to the App

1. Open `script.js`
2. Find this line (around line 668):
   ```javascript
   const GOOGLE_CLIENT_ID = '471829449563-kq6f4d4d5d5d5d5d5d5d5d5d5d5d5d5d.apps.googleusercontent.com'; // Replace with your Client ID
   ```
3. Replace the placeholder with your actual Client ID from Google Console
4. Save the file

### 3. How to Use

- Click **"Settings"** button in the header
- Click **"Connect to Drive"** 
- Sign in with your Google account
- Set backup frequency (1, 3, 7, 14, or 30 days)
- Click **"Backup Now"** to create your first backup
- The app will automatically backup at your chosen interval

### 4. Features

✓ **Manual Backup**: Click "Backup Now" anytime  
✓ **Automatic Backup**: App backs up automatically every X days  
✓ **Restore**: Restore data from your latest backup  
✓ **Offline Support**: Works even when offline (syncs when online)  

### 5. Troubleshooting

- **"Google Drive integration requires a valid Client ID"**: Make sure you added your Client ID correctly in step 2
- **Backup fails**: Check your internet connection and Google account permissions
- **Credentials not saving**: Make sure localStorage is enabled in your browser

### Security Note

Your backup is stored securely in your personal Google Drive. Only you can access it with your Google account credentials.
